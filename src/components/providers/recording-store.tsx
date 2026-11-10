"use client"

import { createContext, use, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { useWorkspace } from "@/components/providers/workspace-store"
import * as live from "@/lib/api/live"
import { ME } from "@/lib/data/people"
import { AudioTail, encodeWav, pickSpeaker } from "@/lib/live-speaker"
import type { Meeting, NoteType } from "@/lib/data/types"
import { hhmmss } from "@/lib/format"

/**
 * Ghi âm cuộc họp trực tiếp ngay trên trình duyệt: thu micro bằng MediaRecorder,
 * kết thúc thì tải tệp lên như "Tải tệp ghi âm" (phiên âm, phân tích ở backend).
 *
 * Luồng: chọn micro (hộp thoại) → màn ghi âm ở trạng thái "sẵn sàng" → bấm nút đỏ
 * để ghi. Nằm ở cấp app-shell để chuyển trang vẫn ghi tiếp. Bản ghi giữ trong bộ
 * nhớ trình duyệt tới khi tải lên xong; tải lỗi thì giữ lại để thử lại hoặc lưu về máy.
 */

export type RecordingPhase = "idle" | "ready" | "recording" | "paused" | "uploading" | "failed"

type Session = { meetingId: string; title: string; deviceId: string; micLabel: string }
export type SessionNote = { type: NoteType; body: string; at: string }
/**
 * Nhận dạng của trình duyệt không biết ai nói: mỗi câu gắn người đang chọn,
 * rồi (nếu bật tự nhận) đổi theo vân giọng của câu. `speakerId` là id thành
 * viên, hoặc khoá "Người nói N" (GUEST_PREFIX) — đặt tên lại được.
 * `auto`: người nói do hệ thống nhận theo giọng, chưa ai sửa.
 */
export type LiveLine = { id: number; text: string; at: string; speakerId: string; auto?: boolean }
export type GuestSpeaker = { key: string; name: string }
/** Cuộc họp vừa bấm kết thúc: hộp "Đang hoàn tất cuộc họp" theo dõi đến khi có biên bản. */
export type Finishing = { meetingId: string; title: string; seconds: number; notes: number }

export const GUEST_PREFIX = "spk-"
const guestNo = (n: number): GuestSpeaker => ({ key: `${GUEST_PREFIX}${n}`, name: `Người nói ${n}` })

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

function useRecordingState() {
  const router = useRouter()
  const { reloadWorkspace, addNotes } = useWorkspace()
  const [phase, setPhase] = useState<RecordingPhase>("idle")
  const [session, setSession] = useState<Session | null>(null)
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [notes, setNotes] = useState<SessionNote[]>([])
  const [liveTranscript, setLiveTranscript] = useState(false)
  const [lines, setLines] = useState<LiveLine[]>([])
  const [interim, setInterim] = useState("")
  const [guests, setGuests] = useState<GuestSpeaker[]>([guestNo(1)])
  const [finishing, setFinishing] = useState<Finishing | null>(null)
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
  // Số câu đang chờ máy chủ chép lời.
  const [pendingLines, setPendingLines] = useState(0)
  const autoRef = useRef(true)
  const tailRef = useRef<AudioTail | null>(null)
  const linesRef = useRef<LiveLine[]>([])
  const guestsRef = useRef<GuestSpeaker[]>([guestNo(1)])
  const vectorsRef = useRef(new Map<number, number[]>())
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

  /** Thêm "Người nói N" mới, trả về khoá. */
  const newGuest = useCallback(() => {
    const next = guestNo(guestsRef.current.length + 1)
    guestsRef.current = [...guestsRef.current, next]
    setGuests(guestsRef.current)
    return next.key
  }, [])

  /**
   * Nhận người nói của một câu theo vân giọng (xem lib/live-speaker.ts). Lỗi
   * mạng hay câu quá ngắn thì giữ người đang chọn, không báo lỗi giữa cuộc họp.
   */
  const identify = useCallback(
    (lineId: number, pcm: Float32Array) => {
      const meetingId = sessionRef.current?.meetingId
      // Dưới ~0,8 giây âm thanh thì không đủ để nhận giọng.
      if (!meetingId || pcm.length < 12800) return
      const wav = encodeWav(pcm)
      queueRef.current = queueRef.current.then(async () => {
        try {
          const { embedding, matchedUser } = await live.identifyLiveSpeaker(meetingId, wav)
          if (!embedding || sessionRef.current?.meetingId !== meetingId) return
          const known = linesRef.current
            .filter((l) => l.id !== lineId && vectorsRef.current.has(l.id))
            .map((l) => ({ speakerId: l.speakerId, vector: vectorsRef.current.get(l.id)! }))
          vectorsRef.current.set(lineId, embedding)
          const pick = pickSpeaker(embedding, known, matchedUser)
          const speakerId = pick.newSpeaker ? newGuest() : pick.speakerId
          if (!speakerId) return
          linesRef.current = linesRef.current.map((l) => (l.id === lineId ? { ...l, speakerId, auto: true } : l))
          setLines((l) => l.map((x) => (x.id === lineId ? { ...x, speakerId, auto: true } : x)))
          // Câu ngắn kế tiếp (không nhận được giọng) theo người vừa nói.
          speakerRef.current = speakerId
          setSpeakerState(speakerId)
        } catch {
          // Bỏ qua: vẫn gắn người đang chọn, người ghi sửa tay được.
        }
      })
    },
    [newGuest]
  )

  // Phiên âm trực tiếp: chỉ chạy khi đang ghi. Trình duyệt tự dừng nhận dạng sau
  // một lúc im lặng nên cần khởi động lại; bản chính thức vẫn do Whisper làm sau.
  /**
   * Phiên âm bằng máy chủ: trình duyệt tự cắt câu theo khoảng lặng (AudioTail),
   * gửi từng câu; máy chủ trả chữ và vân giọng, câu hiện kèm người nói.
   */
  const serverUtterance = useCallback(
    (from: number, to: number) => {
      const tail = tailRef.current
      const meetingId = sessionRef.current?.meetingId
      if (!tail || !meetingId) return
      const pcm = tail.slice(from, to)
      if (pcm.length < 8000) return
      const at = hhmmss(Math.max(0, elapsedSeconds() - Math.round(tail.now() - from)))
      const wav = encodeWav(pcm)
      setPendingLines((n) => n + 1)
      queueRef.current = queueRef.current.then(async () => {
        try {
          const { text, embedding, matchedUser } = await live.transcribeLiveUtterance(meetingId, wav)
          if (!text || sessionRef.current?.meetingId !== meetingId) return
          const id = ++lineSeqRef.current
          let speakerId = speakerRef.current
          let auto = false
          if (embedding && autoRef.current) {
            const known = linesRef.current
              .filter((l) => vectorsRef.current.has(l.id))
              .map((l) => ({ speakerId: l.speakerId, vector: vectorsRef.current.get(l.id)! }))
            const pick = pickSpeaker(embedding, known, matchedUser)
            const picked = pick.newSpeaker ? newGuest() : pick.speakerId
            if (picked) {
              speakerId = picked
              auto = true
              speakerRef.current = picked
              setSpeakerState(picked)
            }
          }
          if (embedding) vectorsRef.current.set(id, embedding)
          const line = { id, text, at, speakerId, auto }
          linesRef.current = [...linesRef.current, line]
          setLines((l) => [...l, line])
        } catch {
          // Mất một câu xem nhanh không sao: bản chính thức phiên âm lại cả bản ghi.
        } finally {
          setPendingLines((n) => Math.max(0, n - 1))
        }
      })
    },
    [elapsedSeconds, newGuest]
  )

  useEffect(() => {
    const tail = tailRef.current
    if (!liveTranscript || phase !== "recording" || liveSource !== "server" || !tail) return
    tail.onUtterance = serverUtterance
    tail.onSpeech = (active) => setInterim(active ? "đang nói…" : "")
    return () => {
      tail.onUtterance = null
      tail.onSpeech = null
      setInterim("")
    }
  }, [liveTranscript, phase, liveSource, serverUtterance])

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
          const line = { id: ++lineSeqRef.current, text, at: hhmmss(elapsedSeconds()), speakerId: speakerRef.current }
          setLines((l) => [...l, line])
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
        setLiveTranscript(false)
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

  const reset = useCallback(() => {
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
    vectorsRef.current.clear()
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
        router.push(`/meetings/${target.meetingId}?tab=transcript`)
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
      lines,
      interim,
      speaker,
      guests,
      finishing,
      /** Đóng hộp tiến trình (chạy nền); việc xử lý trên server vẫn tiếp tục. */
      closeFinishing: () => setFinishing(null),
      /** Đã chọn cuộc họp (sẵn sàng, đang ghi hoặc chưa tải lên xong). */
      active: phase !== "idle",
      /** Đang thu hoặc có bản ghi chưa tải lên: không được đổi cuộc họp. */
      busy: phase !== "idle" && phase !== "ready",

      /** Chọn cuộc họp và micro, vào trạng thái sẵn sàng (chưa ghi). */
      prepare(meeting: Meeting, deviceId: string, micLabel: string) {
        if (phase !== "idle" && phase !== "ready") return toast.error("Đang có một bản ghi chưa xong")
        setSession({ meetingId: meeting.id, title: meeting.title, deviceId, micLabel })
        setNotes([])
        setLines([])
        guestsRef.current = [guestNo(1)]
        setGuests(guestsRef.current)
        vectorsRef.current.clear()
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
          media = await navigator.mediaDevices.getUserMedia({
            audio: session.deviceId ? { deviceId: { exact: session.deviceId } } : true,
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
      pendingLines,
      autoSpeaker,

      /** Bật/tắt tự nhận người nói theo giọng. */
      setAutoSpeaker(on: boolean) {
        autoRef.current = on
        setAutoSpeakerState(on)
      },

      /** Người đang nói: các câu phiên âm trực tiếp sau đó gắn người này. */
      setSpeaker(id: string) {
        speakerRef.current = id
        setSpeakerState(id)
      },

      /** Sửa người nói của một câu đã phiên âm. */
      setLineSpeaker(index: number, id: string) {
        // Sửa tay cũng dạy lại: vân giọng câu này tính cho người vừa chọn.
        linesRef.current = linesRef.current.map((line, i) => (i === index ? { ...line, speakerId: id, auto: false } : line))
        setLines((l) => l.map((line, i) => (i === index ? { ...line, speakerId: id, auto: false } : line)))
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
      liveSource,
      pendingLines,
      autoSpeaker,
      lines,
      interim,
      speaker,
      guests,
      finishing,
      upload,
      reset,
      addNotes,
      newGuest,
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
