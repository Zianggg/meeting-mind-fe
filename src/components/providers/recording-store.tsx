"use client"

import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { useWorkspaceStore } from "@/components/providers/workspace-store"
import * as live from "@/lib/api/live"
import { ME, getPerson } from "@/lib/data/people"
import { appendLiveHistory, loadLiveHistory, type PastSession } from "@/lib/live-history"
import {
  AudioTail,
  commitWindow,
  encodeWav,
  nextWindowDelay,
  relabelLines,
  unit,
  WINDOW_STEP_MS,
  type Voice,
  type WindowSegment,
  type WindowState,
} from "@/lib/live-speaker"
import type { Meeting, NoteType } from "@/lib/data/types"
import { hhmmss } from "@/lib/format"

/**
 * Ghi âm cuộc họp trực tiếp ngay trên trình duyệt: thu micro bằng MediaRecorder,
 * kết thúc thì tải tệp lên như "Tải tệp ghi âm" (phiên âm, phân tích ở backend).
 *
 * Luồng: chọn micro (hộp thoại) → màn ghi âm ở trạng thái "sẵn sàng" → bấm nút đỏ
 * để ghi. Nằm ở cấp app-shell để chuyển trang vẫn ghi tiếp. Bản ghi giữ trong bộ
 * nhớ trình duyệt tới khi tải lên xong; tải lỗi thì giữ lại để thử lại hoặc lưu về máy.
 *
 * Vì sao vẫn là Context (không chuyển sang Zustand như workspace/ui):
 * - State gắn với đối tượng trình duyệt (MediaStream, MediaRecorder,
 *   SpeechRecognition, AudioContext, hẹn giờ) không tuần tự hoá được, giữ trong
 *   ref và dừng/giải phóng bằng effect cleanup theo vòng đời component; đưa vào
 *   store toàn cục thì chúng sống lâu hơn component, dễ quên dừng micro, hẹn giờ.
 * - Đồng hồ (0,5 s) và lời phiên âm tạm đổi liên tục nhưng chỉ ~5 component
 *   dùng (thanh ghi âm, màn ghi âm, hộp kết thúc…) và cả 5 đều hiển thị chính
 *   các giá trị đó, nên selector không bớt được lần vẽ lại đáng kể.
 * - Chỉ có nghĩa trong app-shell (một phiên ghi mỗi tab), không cần đọc từ ngoài React.
 * Phần nó cần từ workspace thì lấy qua selector Zustand (hai action cố định).
 */

export type RecordingPhase = "idle" | "ready" | "recording" | "paused" | "uploading" | "failed"

type Session = { meetingId: string; title: string; deviceId: string; micLabel: string }
export type SessionNote = { type: NoteType; body: string; at: string }
/**
 * Nhận dạng không biết ai nói: mỗi câu gắn người đang chọn, rồi (nếu bật tự
 * nhận) cả buổi được gắn lại theo vân giọng sau mỗi câu. `speakerId` là id
 * thành viên, hoặc khoá "Người nói N" (GUEST_PREFIX) — đặt tên lại được.
 * `auto`: người nói do hệ thống nhận theo giọng. `manual`: người ghi đã sửa tay
 * (giữ nguyên khi gắn lại, và cả người đó đổi theo).
 */
export type LiveLine = { id: number; text: string; at: string; speakerId: string; auto?: boolean; manual?: boolean }
export type GuestSpeaker = { key: string; name: string }
/** Cuộc họp vừa bấm kết thúc: hộp "Đang hoàn tất cuộc họp" theo dõi đến khi có biên bản. */
export type Finishing = {
  meetingId: string
  title: string
  seconds: number
  notes: number
  /** Đã bấm "Chạy nền": hộp thoại thu thành thanh nhỏ ở cuối màn hình. */
  minimized?: boolean
}

export const GUEST_PREFIX = "spk-"
const guestNo = (n: number): GuestSpeaker => ({ key: `${GUEST_PREFIX}${n}`, name: `Người nói ${n}` })
const guestNumber = (key: string) => Number(key.slice(GUEST_PREFIX.length))
/** Chưa đặt tên riêng: vẫn là "Người nói N". */
const unnamed = (g: GuestSpeaker) => g.name === guestNo(guestNumber(g.key)).name

/**
 * Phiên âm bằng máy chủ: gửi phần âm thanh chưa chốt (dài tối đa WINDOW_SECONDS),
 * chữ hiện sau lời nói chừng WINDOW_STEP_MS. Máy chủ có GPU trả trong ~0,3 giây;
 * khi nó chậm thì nghỉ gấp đôi thời gian vừa chờ (xem nextWindowDelay).
 */
const WINDOW_SECONDS = 28

/** Định dạng trình duyệt ghi được: Chrome/Firefox ra webm/opus, Safari ra mp4/aac. */
function pickMimeType() {
  for (const type of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"]) {
    if (MediaRecorder.isTypeSupported(type)) return type
  }
  return ""
}

const extensionOf = (mime: string) => (mime.startsWith("audio/mp4") ? "m4a" : "webm")

/* ---------- Nhận dạng giọng nói của trình duyệt (phiên âm trực tiếp) ---------- */

type SpeechResult = { isFinal: boolean; 0: { transcript: string } }
type SpeechRecognitionLike = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((e: { resultIndex: number; results: ArrayLike<SpeechResult> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  abort(): void
}

/** Chrome, Edge, Safari có; Firefox chưa có. */
export function speechRecognitionCtor(): (new () => SpeechRecognitionLike) | undefined {
  if (typeof window === "undefined") return undefined
  const w = window as unknown as Record<string, unknown>
  return (w.SpeechRecognition ?? w.webkitSpeechRecognition) as (new () => SpeechRecognitionLike) | undefined
}

const LIVE_PREF_KEY = "mm.live.enabled"
// Lựa chọn trong phiên này (dùng cả khi trình duyệt không cho ghi localStorage).
let livePreference: boolean | null = null
const livePreferenceListeners = new Set<() => void>()

function readLivePreference() {
  if (livePreference !== null) return livePreference
  try {
    return window.localStorage.getItem(LIVE_PREF_KEY) !== "0"
  } catch {
    return true
  }
}

function writeLivePreference(on: boolean) {
  livePreference = on
  try {
    window.localStorage.setItem(LIVE_PREF_KEY, on ? "1" : "0")
  } catch {
    // Không lưu được (chế độ riêng tư): chỉ áp dụng cho phiên này.
  }
  livePreferenceListeners.forEach((notify) => notify())
}

function subscribeLivePreference(notify: () => void) {
  livePreferenceListeners.add(notify)
  return () => {
    livePreferenceListeners.delete(notify)
  }
}

/** Mấy lần gửi liền lỗi thì báo người ghi (một lần lỗi lẻ là chuyện mạng, lượt sau gửi lại). */
const LIVE_FAILURES_BEFORE_WARNING = 2

function useRecordingState() {
  const router = useRouter()
  // Chỉ lấy hai action (tham chiếu cố định): ghi âm không vẽ lại mỗi khi dữ liệu workspace đổi.
  const reloadWorkspace = useWorkspaceStore((s) => s.reloadWorkspace)
  const addNotes = useWorkspaceStore((s) => s.addNotes)
  const [phase, setPhase] = useState<RecordingPhase>("idle")
  const [session, setSession] = useState<Session | null>(null)
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [notes, setNotes] = useState<SessionNote[]>([])
  // Mặc định bật; nhớ lựa chọn của người dùng trên trình duyệt này.
  const liveTranscript = useSyncExternalStore(subscribeLivePreference, readLivePreference, () => true)
  const setLiveTranscript = writeLivePreference
  // Lỗi phiên âm trực tiếp từ máy chủ, hiện cho người ghi thay vì im lặng.
  const [liveError, setLiveError] = useState<string | null>(null)
  const [lines, setLines] = useState<LiveLine[]>([])
  // Lời phiên âm trực tiếp của các lần ghi trước trong cuộc họp này.
  const [past, setPast] = useState<PastSession[]>([])
  const startedAtRef = useRef("")
  const [interim, setInterim] = useState("")
  const [guests, setGuests] = useState<GuestSpeaker[]>([guestNo(1)])
  const [finishing, setFinishing] = useState<Finishing | null>(null)
  // `upload` chạy xong sau nhiều giây: cần biết lúc đó người dùng đã bấm "Chạy nền" chưa.
  const minimizedRef = useRef(false)
  useEffect(() => {
    minimizedRef.current = !!finishing?.minimized
  }, [finishing])
  const [speaker, setSpeakerState] = useState(guestNo(1).key)
  // Câu mới gắn người đang nói lúc câu đó xong, đọc trong onresult nên cần ref.
  const speakerRef = useRef(guestNo(1).key)
  // Tự nhận người nói theo giọng (mặc định bật).
  const [autoSpeaker, setAutoSpeakerState] = useState(true)
  /**
   * Nguồn phiên âm trực tiếp: máy chủ (Whisper, chạy mọi trình duyệt, âm thanh
   * không ra ngoài) hoặc nhận dạng của trình duyệt (Chrome/Edge, chữ hiện ngay).
   */
  const [liveSource, setLiveSource] = useState<"server" | "browser">("server")
  const autoRef = useRef(true)
  const tailRef = useRef<AudioTail | null>(null)
  const linesRef = useRef<LiveLine[]>([])
  const guestsRef = useRef<GuestSpeaker[]>([guestNo(1)])
  // Vân giọng từng câu (theo id câu).
  const voicesRef = useRef(new Map<number, Voice>())
  const lineSeqRef = useRef(0)
  const utteranceStartRef = useRef<number | null>(null)
  // Nhận người nói lần lượt theo thứ tự câu: câu sau so với các câu trước.
  const queueRef = useRef<Promise<void>>(Promise.resolve())
  const sessionRef = useRef<Session | null>(null)
  useEffect(() => {
    linesRef.current = lines
  }, [lines])
  useEffect(() => {
    sessionRef.current = session
  }, [session])

  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const fileRef = useRef<File | null>(null)
  // Thời lượng đã ghi trước lần tạm dừng gần nhất, và mốc bắt đầu đoạn đang ghi.
  const elapsedRef = useRef(0)
  const resumedAtRef = useRef(0)

  const elapsedSeconds = useCallback(
    () =>
      Math.floor((elapsedRef.current + (recorderRef.current?.state === "recording" ? Date.now() - resumedAtRef.current : 0)) / 1000),
    []
  )

  // Đồng hồ tính theo thời gian thật nên không trôi khi tab bị trình duyệt làm chậm.
  useEffect(() => {
    if (phase !== "recording") return
    const id = setInterval(() => setSeconds(elapsedSeconds()), 500)
    return () => clearInterval(id)
  }, [phase, elapsedSeconds])

  // Đóng tab khi đang ghi hoặc chưa tải lên là mất bản ghi: hỏi lại trước.
  useEffect(() => {
    if (phase === "idle" || phase === "ready") return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [phase])

  /** Thêm "Người nói N" mới (số nhỏ nhất còn trống), trả về khoá. */
  const newGuest = useCallback(() => {
    const keys = new Set(guestsRef.current.map((g) => g.key))
    let n = 1
    while (keys.has(guestNo(n).key)) n++
    guestsRef.current = [...guestsRef.current, guestNo(n)].sort((a, b) => guestNumber(a.key) - guestNumber(b.key))
    setGuests(guestsRef.current)
    return guestNo(n).key
  }, [])

  /**
   * Gắn lại người nói cả buổi theo vân giọng (lib/live-speaker.ts): câu đầu
   * buổi nhận nhầm được sửa dần khi nghe thêm; câu sửa tay giữ nguyên. Người nói
   * mới lấy lại "Người nói N" chưa đặt tên đang trống trước khi thêm số mới.
   */
  const relabel = useCallback(() => {
    if (!autoRef.current) return
    const takeGuest = (taken: Set<string>) =>
      guestsRef.current.find(
        (g) => unnamed(g) && !taken.has(g.key) && !linesRef.current.some((l) => l.speakerId === g.key)
      )?.key ?? newGuest()
    const next = relabelLines(linesRef.current, voicesRef.current, takeGuest)
    if (next.some((l, i) => l !== linesRef.current[i])) {
      linesRef.current = next
      setLines(next)
    }
    // Câu ngắn kế tiếp (không nhận được giọng) theo người vừa nói.
    const current = next.at(-1)?.speakerId ?? speakerRef.current
    speakerRef.current = current
    setSpeakerState(current)
    // "Người nói N" chưa đặt tên mà không còn câu nào (đã gộp vào người khác) thì bỏ.
    const used = new Set(next.map((l) => l.speakerId).concat(current))
    const kept = guestsRef.current.filter((g) => used.has(g.key) || !unnamed(g))
    if (kept.length !== guestsRef.current.length) {
      guestsRef.current = kept
      setGuests(kept)
    }
  }, [newGuest])

  // Lần ghép giọng gần nhất đã gửi những cụm nào (khoá:số câu), để không gửi lại y hệt.
  const matchedSignatureRef = useRef("")

  /**
   * Nhận tên người đã đăng ký giọng cho từng "Người nói N": gửi tâm giọng của
   * cả cụm câu lên máy chủ so với mẫu giọng người tham dự. Từng câu lẻ thường
   * không đủ giống mẫu, nhưng cả cụm thì đủ — như cách bản chính thức nhận người.
   */
  const matchClusters = useCallback(async () => {
    const meetingId = sessionRef.current?.meetingId
    if (!meetingId || !autoRef.current) return
    const clusters = new Map<string, { sum: number[]; seconds: number; ids: number[] }>()
    for (const l of linesRef.current) {
      const v = voicesRef.current.get(l.id)
      if (!v || l.manual || v.matchedUser || !l.speakerId.startsWith(GUEST_PREFIX)) continue
      const c = clusters.get(l.speakerId)
      if (c) {
        c.sum = c.sum.map((x, i) => x + v.vector[i])
        c.seconds += v.seconds
        c.ids.push(l.id)
      } else clusters.set(l.speakerId, { sum: v.vector, seconds: v.seconds, ids: [l.id] })
    }
    // Dưới ~3 giây giọng nói thì tâm giọng chưa đủ tin để gắn tên người.
    const ready = [...clusters].filter(([, c]) => c.seconds >= 3)
    const signature = ready.map(([key, c]) => `${key}:${c.ids.length}`).join(",")
    if (!ready.length || signature === matchedSignatureRef.current) return
    matchedSignatureRef.current = signature
    try {
      const matches = await live.matchLiveVoices(
        meetingId,
        Object.fromEntries(ready.map(([key, c]) => [key, c.sum.map((x) => Math.round(x * 1e4) / 1e4)]))
      )
      if (sessionRef.current?.meetingId !== meetingId) return
      let changed = false
      for (const [key, c] of ready) {
        const userId = matches[key]
        if (!userId) continue
        for (const id of c.ids) {
          const v = voicesRef.current.get(id)
          if (v) voicesRef.current.set(id, { ...v, matchedUser: userId })
        }
        changed = true
      }
      if (changed) relabel()
    } catch {
      // Không ghép được thì vẫn là "Người nói N"; bản chính thức ghép lại sau.
    }
  }, [relabel])

  /**
   * Vân giọng của một câu (nhận dạng của trình duyệt) rồi gắn lại người nói.
   * Lỗi mạng hay câu quá ngắn thì giữ người đang chọn, không báo lỗi giữa cuộc họp.
   */
  const identify = useCallback(
    (lineId: number, pcm: Float32Array) => {
      const meetingId = sessionRef.current?.meetingId
      // Dưới ~0,8 giây âm thanh thì không đủ để nhận giọng.
      if (!meetingId || pcm.length < 12800) return
      const wav = encodeWav(pcm)
      queueRef.current = queueRef.current.then(async () => {
        try {
          const { embedding, seconds, matchedUser } = await live.identifyLiveSpeaker(meetingId, wav)
          if (!embedding || sessionRef.current?.meetingId !== meetingId) return
          voicesRef.current.set(lineId, { vector: unit(embedding), seconds, matchedUser })
          relabel()
          await matchClusters()
        } catch {
          // Bỏ qua: vẫn gắn người đang chọn, người ghi sửa tay được.
        }
      })
    },
    [relabel, matchClusters]
  )

  // Phiên âm trực tiếp: chỉ chạy khi đang ghi. Trình duyệt tự dừng nhận dạng sau
  // một lúc im lặng nên cần khởi động lại; bản chính thức vẫn do Whisper làm sau.
  /**
   * Phiên âm bằng máy chủ kiểu cửa sổ trượt: vài giây một lần gửi phần âm thanh
   * chưa chốt (tối đa WINDOW_SECONDS), máy chủ chép lời như bản chính thức và
   * trả các câu kèm mốc. Câu đã nói xong thì chốt thành dòng (rồi nhận người nói
   * theo giọng), câu đang nói hiện dần. Trước đây trình duyệt tự cắt câu theo
   * năng lượng rồi gửi từng câu: có tiếng ồn nền là cắt ngang chữ, mất hơn nửa lời.
   */
  useEffect(() => {
    const tail = tailRef.current
    if (!liveTranscript || phase !== "recording" || liveSource !== "server" || !tail) return
    let state: WindowState = { committed: tail.now(), pending: [] }
    let busy = false
    let stopped = false
    let failures = 0
    const emit = (segments: WindowSegment[]) => {
      for (const seg of segments) {
        const at = hhmmss(Math.max(0, elapsedSeconds() - Math.round(tail.now() - seg.start)))
        const line: LiveLine = { id: ++lineSeqRef.current, text: seg.text, at, speakerId: speakerRef.current }
        linesRef.current = [...linesRef.current, line]
        if (autoRef.current) identify(line.id, tail.slice(seg.start - 0.1, seg.end + 0.1))
      }
      if (segments.length) setLines(linesRef.current)
    }
    const tick = () => {
      const meetingId = sessionRef.current?.meetingId
      if (busy || !meetingId) return
      const now = tail.now()
      const from = Math.max(state.committed, now - WINDOW_SECONDS)
      if (now - from < 1) return
      // Từ lúc chốt tới giờ hoàn toàn im lặng: khỏi gửi.
      if (!state.pending.length && tail.lastSoundAt < from) {
        state = { ...state, committed: Math.max(state.committed, now - 1) }
        return
      }
      busy = true
      const sentAt = performance.now()
      live
        .transcribeLiveWindow(meetingId, encodeWav(tail.slice(from, now)))
        .then((segments) => {
          if (stopped) return
          failures = 0
          setLiveError(null)
          const next = commitWindow(
            state,
            segments.map((x) => ({ start: from + x.start, end: from + x.end, text: x.text })),
            from,
            now
          )
          state = next.state
          emit(next.lines)
          setInterim(state.pending.map((x) => x.text).join(" "))
        })
        .catch(() => {
          // Mất một lượt không sao: lượt sau gửi lại phần chưa chốt. Lỗi liên tiếp
          // thì báo, để người ghi biết lời sẽ chỉ có sau khi kết thúc.
          failures += 1
          if (!stopped && failures >= LIVE_FAILURES_BEFORE_WARNING) {
            setLiveError(
              "Máy chủ phiên âm trực tiếp đang không phản hồi. Bản ghi vẫn được lưu và phiên âm đầy đủ sau khi kết thúc; lời trực tiếp tự hiện lại khi máy chủ hoạt động."
            )
          }
        })
        .finally(() => {
          busy = false
          schedule(nextWindowDelay(performance.now() - sentAt))
        })
    }
    let timer: ReturnType<typeof setTimeout> | undefined
    const schedule = (ms: number) => {
      if (stopped) return
      clearTimeout(timer)
      timer = setTimeout(() => {
        tick()
        // Lượt này không gửi gì (đang im lặng…): xem lại ở nhịp sau.
        if (!busy) schedule(WINDOW_STEP_MS)
      }, ms)
    }
    schedule(WINDOW_STEP_MS)
    tail.onSpeech = (active) => {
      if (active && !state.pending.length) setInterim("đang nói…")
    }
    return () => {
      stopped = true
      setLiveError(null)
      clearTimeout(timer)
      // Tạm dừng / kết thúc: câu đang nói dở giữ bản chép gần nhất.
      emit(state.pending)
      tail.onSpeech = null
      setInterim("")
    }
  }, [liveTranscript, phase, liveSource, identify, elapsedSeconds])

  useEffect(() => {
    const Ctor = speechRecognitionCtor()
    if (!liveTranscript || phase !== "recording" || liveSource !== "browser" || !Ctor) return
    let running = true
    const recognition = new Ctor()
    recognition.lang = "vi-VN"
    recognition.continuous = true
    recognition.interimResults = true
    recognition.onresult = (e) => {
      let pending = ""
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]
        const text = r[0].transcript.trim()
        if (!text) continue
        if (r.isFinal) {
          const line: LiveLine = { id: ++lineSeqRef.current, text, at: hhmmss(elapsedSeconds()), speakerId: speakerRef.current }
          linesRef.current = [...linesRef.current, line]
          setLines(linesRef.current)
          const tail = tailRef.current
          if (autoRef.current && tail) identify(line.id, tail.utterance(utteranceStartRef.current))
          utteranceStartRef.current = null
        } else {
          // Câu mới bắt đầu: ghi mốc để lát cắt đúng đoạn âm thanh của câu.
          if (utteranceStartRef.current === null) utteranceStartRef.current = tailRef.current?.now() ?? null
          pending += `${text} `
        }
      }
      setInterim(pending.trim())
    }
    recognition.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        running = false
        writeLivePreference(false)
        toast.error("Trình duyệt không cho phiên âm trực tiếp", { description: "Bản ghi vẫn được phiên âm sau khi kết thúc." })
      }
    }
    recognition.onend = () => {
      if (running) recognition.start()
    }
    recognition.start()
    return () => {
      running = false
      recognition.abort()
      setInterim("")
    }
  }, [liveTranscript, phase, liveSource, identify, elapsedSeconds])

  const releaseMic = () => {
    tailRef.current?.close()
    tailRef.current = null
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    setStream(null)
  }

  /** Cất lời phiên âm trực tiếp của lần ghi vừa xong vào lịch sử cuộc họp. */
  const archiveLines = () => {
    const meetingId = sessionRef.current?.meetingId
    if (!meetingId || !linesRef.current.length) return
    const nameOf = (id: string) =>
      id.startsWith(GUEST_PREFIX) ? (guestsRef.current.find((g) => g.key === id)?.name ?? "Người nói") : getPerson(id).name
    setPast(
      appendLiveHistory(
        meetingId,
        startedAtRef.current || new Date().toISOString(),
        linesRef.current.map((l) => ({ text: l.text, at: l.at, speaker: nameOf(l.speakerId) }))
      )
    )
  }

  const reset = useCallback(() => {
    archiveLines()
    linesRef.current = []
    releaseMic()
    recorderRef.current = null
    chunksRef.current = []
    fileRef.current = null
    elapsedRef.current = 0
    setSeconds(0)
    setError(null)
    setNotes([])
    setLines([])
    setInterim("")
    speakerRef.current = guestNo(1).key
    setSpeakerState(guestNo(1).key)
    guestsRef.current = [guestNo(1)]
    setGuests(guestsRef.current)
    voicesRef.current.clear()
    matchedSignatureRef.current = ""
    utteranceStartRef.current = null
    setSession(null)
    setPhase("idle")
  }, [])

  const upload = useCallback(
    async (target: Session, file: File) => {
      setPhase("uploading")
      setError(null)
      try {
        await live.uploadRecording(file, target.meetingId)
        await reloadWorkspace()
        reset()
        // Đang chạy nền thì người dùng ở lại trang họ đang xem.
        if (!minimizedRef.current) router.push(`/meetings/${target.meetingId}?tab=transcript`)
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err))
        setPhase("failed")
      }
    },
    [reloadWorkspace, reset, router]
  )

  return useMemo(
    () => ({
      phase,
      session,
      seconds,
      error,
      stream,
      notes,
      liveTranscript,
      liveError,
      lines,
      past,
      interim,
      speaker,
      guests,
      finishing,
      /** Bỏ hẳn hộp tiến trình; việc xử lý trên server không phụ thuộc vào nó. */
      closeFinishing: () => setFinishing(null),
      /** "Chạy nền": thu hộp tiến trình thành thanh nhỏ, hoặc mở lại. */
      minimizeFinishing: (minimized: boolean) => setFinishing((f) => (f ? { ...f, minimized } : f)),
      /** Đã chọn cuộc họp (sẵn sàng, đang ghi hoặc chưa tải lên xong). */
      active: phase !== "idle",
      /** Đang thu hoặc có bản ghi chưa tải lên: không được đổi cuộc họp. */
      busy: phase !== "idle" && phase !== "ready",

      /** Chọn cuộc họp và micro, vào trạng thái sẵn sàng (chưa ghi). */
      prepare(meeting: Meeting, deviceId: string, micLabel: string) {
        if (phase !== "idle" && phase !== "ready") return toast.error("Đang có một bản ghi chưa xong")
        setSession({ meetingId: meeting.id, title: meeting.title, deviceId, micLabel })
        setPast(loadLiveHistory(meeting.id))
        setNotes([])
        linesRef.current = []
        setLines([])
        guestsRef.current = [guestNo(1)]
        setGuests(guestsRef.current)
        voicesRef.current.clear()
        speakerRef.current = guestNo(1).key
        setSpeakerState(guestNo(1).key)
        setSeconds(0)
        setPhase("ready")
      },

      /** Bắt đầu ghi (từ trạng thái sẵn sàng). */
      async start() {
        if (phase !== "ready" || !session) return
        if (!navigator.mediaDevices?.getUserMedia) return toast.error("Trình duyệt chỉ cho ghi âm trên trang HTTPS")
        let media: MediaStream
        try {
          // Ghi cuộc họp cần thu mọi tiếng trong phòng, kể cả tiếng phát từ loa
          // (người họp từ xa): khử vọng của trình duyệt xoá tiếng loa, khử ồn làm
          // mất giọng người ngồi xa micro. Chỉ giữ tự chỉnh âm lượng.
          media = await navigator.mediaDevices.getUserMedia({
            audio: {
              ...(session.deviceId ? { deviceId: { exact: session.deviceId } } : {}),
              echoCancellation: false,
              noiseSuppression: false,
              autoGainControl: true,
            },
          })
        } catch (err) {
          toast.error("Không mở được micro", { description: err instanceof Error ? err.message : String(err) })
          return
        }
        const mimeType = pickMimeType()
        const recorder = new MediaRecorder(media, mimeType ? { mimeType, audioBitsPerSecond: 64000 } : undefined)
        chunksRef.current = []
        recorder.ondataavailable = (e) => {
          if (e.data.size) chunksRef.current.push(e.data)
        }
        // Mỗi 5 giây lấy một khúc: trình duyệt treo giữa chừng vẫn còn phần đã ghi.
        recorder.start(5000)
        try {
          tailRef.current = new AudioTail(media)
        } catch {
          // Không mở được AudioContext: vẫn ghi âm bình thường, chỉ không tự nhận người nói.
          tailRef.current = null
        }
        streamRef.current = media
        recorderRef.current = recorder
        elapsedRef.current = 0
        resumedAtRef.current = Date.now()
        startedAtRef.current = new Date().toISOString()
        setStream(media)
        setSeconds(0)
        setPhase("recording")
        toast("Bắt đầu ghi âm")
      },

      togglePause() {
        const recorder = recorderRef.current
        if (!recorder) return
        if (recorder.state === "recording") {
          elapsedRef.current += Date.now() - resumedAtRef.current
          recorder.pause()
          if (tailRef.current) tailRef.current.paused = true
          setSeconds(Math.floor(elapsedRef.current / 1000))
          setPhase("paused")
        } else if (recorder.state === "paused") {
          recorder.resume()
          if (tailRef.current) tailRef.current.paused = false
          resumedAtRef.current = Date.now()
          setPhase("recording")
        }
      },

      setLiveTranscript,
      liveSource,
      setLiveSource,
      autoSpeaker,

      /** Bật/tắt tự nhận người nói theo giọng. */
      setAutoSpeaker(on: boolean) {
        autoRef.current = on
        setAutoSpeakerState(on)
        relabel()
      },

      /** Người đang nói: các câu phiên âm trực tiếp sau đó gắn người này. */
      setSpeaker(id: string) {
        speakerRef.current = id
        setSpeakerState(id)
      },

      /** Sửa người nói của một câu đã phiên âm. */
      setLineSpeaker(index: number, id: string) {
        linesRef.current = linesRef.current.map((line, i) => (i === index ? { ...line, speakerId: id, auto: false, manual: true } : line))
        setLines(linesRef.current)
        // Sửa tay cũng dạy lại: các câu cùng giọng với câu này đổi theo người vừa chọn.
        relabel()
      },

      /** Thêm "Người nói N" khi có người chưa xác định; trả về khoá để gắn ngay. */
      addGuest() {
        return newGuest()
      },

      /** Đặt tên cho "Người nói N": mọi câu của người đó đổi theo. */
      renameGuest(key: string, name: string) {
        const trimmed = name.trim()
        if (!trimmed) return
        guestsRef.current = guestsRef.current.map((x) => (x.key === key ? { ...x, name: trimmed } : x))
        setGuests(guestsRef.current)
      },

      /** Ghi chú cá nhân tại mốc đang ghi, lưu ngay vào cuộc họp (không chờ tải bản ghi). */
      addNote(type: NoteType, body: string) {
        if (!session) return
        const at = hhmmss(elapsedSeconds())
        setNotes((n) => [...n, { type, body, at }])
        addNotes(session.meetingId, [
          { id: `rec-${Date.now()}`, type, at, authorId: ME, visibility: "private", body, allowInMinutes: false },
        ])
      },

      /** Kết thúc ghi rồi tải lên cuộc họp. */
      stop() {
        const recorder = recorderRef.current
        if (!recorder || !session || recorder.state === "inactive") return
        // Bấm ghi rồi dừng ngay: không có gì để phiên âm, đừng tải lên làm bản ghi mới.
        if (elapsedSeconds() < 2) {
          recorder.onstop = null
          recorder.stop()
          reset()
          toast.error("Bản ghi quá ngắn (dưới 2 giây) nên không tải lên")
          return
        }
        setFinishing({ meetingId: session.meetingId, title: session.title, seconds: elapsedSeconds(), notes: notes.length })
        recorder.onstop = () => {
          releaseMic()
          const type = recorder.mimeType || "audio/webm"
          // Giờ máy người ghi, ví dụ ghi-am-20261110-0915.webm.
          const d = new Date()
          const pad = (n: number) => String(n).padStart(2, "0")
          const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`
          const file = new File(chunksRef.current, `ghi-am-${stamp}.${extensionOf(type)}`, { type })
          fileRef.current = file
          void upload(session, file)
        }
        if (recorder.state === "recording") elapsedRef.current += Date.now() - resumedAtRef.current
        recorder.stop()
      },

      retryUpload() {
        if (session && fileRef.current) void upload(session, fileRef.current)
      },

      /** Lưu bản ghi về máy khi không tải lên được. */
      download() {
        const file = fileRef.current
        if (!file) return
        const url = URL.createObjectURL(file)
        const a = document.createElement("a")
        a.href = url
        a.download = file.name
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      },

      /** Bỏ bản ghi (sẵn sàng, đang ghi hoặc tải lỗi). */
      discard() {
        const recorder = recorderRef.current
        if (recorder && recorder.state !== "inactive") {
          recorder.onstop = null
          recorder.stop()
        }
        setFinishing(null)
        reset()
      },
    }),
    [
      phase,
      session,
      seconds,
      error,
      stream,
      notes,
      liveTranscript,
      liveError,
      setLiveTranscript,
      liveSource,
      autoSpeaker,
      lines,
      past,
      interim,
      speaker,
      guests,
      finishing,
      upload,
      reset,
      addNotes,
      newGuest,
      relabel,
      elapsedSeconds,
    ]
  )
}

type RecordingStore = ReturnType<typeof useRecordingState>

const RecordingContext = createContext<RecordingStore | null>(null)

export function RecordingProvider({ children }: { children: React.ReactNode }) {
  const store = useRecordingState()
  return <RecordingContext value={store}>{children}</RecordingContext>
}

export function useRecording() {
  const store = use(RecordingContext)
  if (!store) throw new Error("useRecording phải nằm trong RecordingProvider")
  return store
}
