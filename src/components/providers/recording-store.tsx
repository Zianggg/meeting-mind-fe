"use client"

import { createContext, use, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { useWorkspace } from "@/components/providers/workspace-store"
import * as live from "@/lib/api/live"
import type { Meeting } from "@/lib/data/types"

/**
 * Ghi âm cuộc họp trực tiếp ngay trên trình duyệt: thu micro bằng MediaRecorder,
 * kết thúc thì tải tệp lên như "Tải tệp ghi âm" (phiên âm, phân tích ở backend).
 *
 * Nằm ở cấp app-shell để chuyển trang vẫn ghi tiếp. Bản ghi giữ trong bộ nhớ
 * trình duyệt tới khi tải lên xong; tải lỗi thì giữ lại để thử lại hoặc lưu về máy.
 */

export type RecordingPhase = "idle" | "recording" | "paused" | "uploading" | "failed"

type Session = { meetingId: string; title: string }

/** Định dạng trình duyệt ghi được: Chrome/Firefox ra webm/opus, Safari ra mp4/aac. */
function pickMimeType() {
  for (const type of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"]) {
    if (MediaRecorder.isTypeSupported(type)) return type
  }
  return ""
}

const extensionOf = (mime: string) => (mime.startsWith("audio/mp4") ? "m4a" : "webm")

function useRecordingState() {
  const router = useRouter()
  const { reloadWorkspace } = useWorkspace()
  const [phase, setPhase] = useState<RecordingPhase>("idle")
  const [session, setSession] = useState<Session | null>(null)
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const fileRef = useRef<File | null>(null)
  // Thời lượng đã ghi trước lần tạm dừng gần nhất, và mốc bắt đầu đoạn đang ghi.
  const elapsedRef = useRef(0)
  const resumedAtRef = useRef(0)

  // Đồng hồ tính theo thời gian thật nên không trôi khi tab bị trình duyệt làm chậm.
  useEffect(() => {
    if (phase !== "recording") return
    const id = setInterval(() => {
      setSeconds(Math.floor((elapsedRef.current + Date.now() - resumedAtRef.current) / 1000))
    }, 500)
    return () => clearInterval(id)
  }, [phase])

  // Đóng tab khi đang ghi hoặc chưa tải lên là mất bản ghi: hỏi lại trước.
  useEffect(() => {
    if (phase === "idle") return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [phase])

  const releaseMic = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
  }

  const reset = useCallback(() => {
    releaseMic()
    recorderRef.current = null
    chunksRef.current = []
    fileRef.current = null
    elapsedRef.current = 0
    setSeconds(0)
    setError(null)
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
        toast.success("Đã tải bản ghi lên", { description: "Đang phiên âm và phân tích." })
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
      active: phase !== "idle",

      /** Bắt đầu ghi cho một cuộc họp; deviceId rỗng là micro mặc định. */
      async start(meeting: Meeting, deviceId: string) {
        if (phase !== "idle") return toast.error("Đang có một bản ghi chưa xong")
        if (!navigator.mediaDevices?.getUserMedia) return toast.error("Trình duyệt chỉ cho ghi âm trên trang HTTPS")
        let stream: MediaStream
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: deviceId ? { deviceId: { exact: deviceId } } : true })
        } catch (err) {
          toast.error("Không mở được micro", { description: err instanceof Error ? err.message : String(err) })
          return
        }
        const mimeType = pickMimeType()
        const recorder = new MediaRecorder(stream, mimeType ? { mimeType, audioBitsPerSecond: 64000 } : undefined)
        chunksRef.current = []
        recorder.ondataavailable = (e) => {
          if (e.data.size) chunksRef.current.push(e.data)
        }
        // Mỗi 5 giây lấy một khúc: trình duyệt treo giữa chừng vẫn còn phần đã ghi.
        recorder.start(5000)
        streamRef.current = stream
        recorderRef.current = recorder
        elapsedRef.current = 0
        resumedAtRef.current = Date.now()
        setSeconds(0)
        setSession({ meetingId: meeting.id, title: meeting.title })
        setPhase("recording")
      },

      togglePause() {
        const recorder = recorderRef.current
        if (!recorder) return
        if (recorder.state === "recording") {
          recorder.pause()
          elapsedRef.current += Date.now() - resumedAtRef.current
          setPhase("paused")
        } else if (recorder.state === "paused") {
          recorder.resume()
          resumedAtRef.current = Date.now()
          setPhase("recording")
        }
      },

      /** Kết thúc ghi rồi tải lên cuộc họp. */
      stop() {
        const recorder = recorderRef.current
        if (!recorder || !session || recorder.state === "inactive") return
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

      /** Bỏ bản ghi (đang ghi hoặc tải lỗi). */
      discard() {
        const recorder = recorderRef.current
        if (recorder && recorder.state !== "inactive") {
          recorder.onstop = null
          recorder.stop()
        }
        reset()
      },
    }),
    [phase, session, seconds, error, upload, reset]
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
