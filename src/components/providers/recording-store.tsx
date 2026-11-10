"use client"

import { createContext, use, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { useWorkspace } from "@/components/providers/workspace-store"
import * as live from "@/lib/api/live"
import { ME } from "@/lib/data/people"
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
 * Nhận dạng của trình duyệt không biết ai nói: người ghi chọn người đang nói.
 * `speakerId` là id thành viên, hoặc khoá "Người nói N" (GUEST_PREFIX) khi
 * chưa xác định được — đặt tên lại được.
 */
export type LiveLine = { text: string; at: string; speakerId: string }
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

  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const fileRef = useRef<File | null>(null)
  // Thời lượng đã ghi trước lần tạm dừng gần nhất, và mốc bắt đầu đoạn đang ghi.
  const elapsedRef = useRef(0)
  const resumedAtRef = useRef(0)

  const elapsedSeconds = () =>
    Math.floor((elapsedRef.current + (recorderRef.current?.state === "recording" ? Date.now() - resumedAtRef.current : 0)) / 1000)

  // Đồng hồ tính theo thời gian thật nên không trôi khi tab bị trình duyệt làm chậm.
  useEffect(() => {
    if (phase !== "recording") return
    const id = setInterval(() => setSeconds(elapsedSeconds()), 500)
    return () => clearInterval(id)
  }, [phase])

  // Đóng tab khi đang ghi hoặc chưa tải lên là mất bản ghi: hỏi lại trước.
  useEffect(() => {
    if (phase === "idle" || phase === "ready") return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [phase])

  // Phiên âm trực tiếp: chỉ chạy khi đang ghi. Trình duyệt tự dừng nhận dạng sau
  // một lúc im lặng nên cần khởi động lại; bản chính thức vẫn do Whisper làm sau.
  useEffect(() => {
    const Ctor = speechRecognitionCtor()
    if (!liveTranscript || phase !== "recording" || !Ctor) return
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
        if (r.isFinal) setLines((l) => [...l, { text, at: hhmmss(elapsedSeconds()), speakerId: speakerRef.current }])
        else pending += `${text} `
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
  }, [liveTranscript, phase])

  const releaseMic = () => {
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
    setGuests([guestNo(1)])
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
        setGuests([guestNo(1)])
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
          setSeconds(Math.floor(elapsedRef.current / 1000))
          setPhase("paused")
        } else if (recorder.state === "paused") {
          recorder.resume()
          resumedAtRef.current = Date.now()
          setPhase("recording")
        }
      },

      setLiveTranscript,

      /** Người đang nói: các câu phiên âm trực tiếp sau đó gắn người này. */
      setSpeaker(id: string) {
        speakerRef.current = id
        setSpeakerState(id)
      },

      /** Sửa người nói của một câu đã phiên âm. */
      setLineSpeaker(index: number, id: string) {
        setLines((l) => l.map((line, i) => (i === index ? { ...line, speakerId: id } : line)))
      },

      /** Thêm "Người nói N" khi có người chưa xác định; trả về khoá để gắn ngay. */
      addGuest() {
        const next = guestNo(guests.length + 1)
        setGuests((g) => [...g, next])
        return next.key
      },

      /** Đặt tên cho "Người nói N": mọi câu của người đó đổi theo. */
      renameGuest(key: string, name: string) {
        const trimmed = name.trim()
        if (!trimmed) return
        setGuests((g) => g.map((x) => (x.key === key ? { ...x, name: trimmed } : x)))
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
    [phase, session, seconds, error, stream, notes, liveTranscript, lines, interim, speaker, guests, finishing, upload, reset, addNotes]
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
