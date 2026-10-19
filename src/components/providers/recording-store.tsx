"use client"

import { createContext, use, useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import { useWorkspace } from "@/components/providers/workspace-store"
import { DEMO_TODAY } from "@/lib/data/meetings"
import { ME } from "@/lib/data/people"
import type { Meeting, NoteType, RecordingState, RecordingTarget } from "@/lib/data/types"
import { hhmmss, nowTime } from "@/lib/format"

/** Câu thoại giả lập cho phiên âm trực tiếp (tính năng nâng cao — ARCHITECTURE §8). */
const LIVE_LINES: [string, string][] = [
  ["my", "Mọi người vào đủ rồi, mình bắt đầu nhé."],
  ["nam", "API đăng nhập em đang làm phần OAuth."],
  ["lan", "Em sẽ viết test case trong hôm nay."],
  ["phuc", "Giao diện màn đăng nhập xong rồi ạ."],
  ["my", "Vậy thứ Sáu Nam gửi bản đầu cho Lan kiểm thử."],
  ["ha", "Em cập nhật lại icon đăng nhập Google."],
  ["guest", "Thông tin OAuth bên tôi sẽ gửi sau."],
  ["my", "Ok, chốt dùng OAuth cho đăng nhập."],
]

export const FINISH_STEPS = [
  "Lưu đoạn ghi cuối",
  "Chuyển giọng nói thành văn bản",
  "Tách người nói",
  "Tạo biên bản nháp",
  "Trích xuất task đề xuất",
]

export const MICROPHONES = ["Micro laptop", "Micro phòng họp", "Tai nghe Bluetooth"]

export type LiveNote = { type: NoteType; body: string; at: string }
export type LiveLine = { speaker: string; text: string; at: string }

type Finishing = {
  meetingId: string
  title: string
  minutes: number
  noteCount: number
  projectId: string | null
  step: number
  pct: number
  background: boolean
}

function useRecordingState() {
  const workspace = useWorkspace()
  const [state, setState] = useState<RecordingState>("idle")
  const [seconds, setSeconds] = useState(0)
  const [target, setTarget] = useState<RecordingTarget>({ kind: "personal" })
  const [mic, setMic] = useState(MICROPHONES[0])
  const [liveTranscript, setLiveTranscript] = useState(false)
  const [lines, setLines] = useState<LiveLine[]>([])
  const [notes, setNotes] = useState<LiveNote[]>([])
  const [startedAt, setStartedAt] = useState<string | null>(null)
  const [finishing, setFinishing] = useState<Finishing | null>(null)

  // Đồng hồ ghi âm và câu thoại giả lập mỗi 3 giây.
  const secondsRef = useRef(0)
  useEffect(() => {
    secondsRef.current = seconds
  }, [seconds])
  useEffect(() => {
    if (state !== "recording") return
    const id = setInterval(() => {
      const next = secondsRef.current + 1
      secondsRef.current = next
      setSeconds(next)
      if (next % 3 === 0) {
        const [speaker, text] = LIVE_LINES[(next / 3 - 1) % LIVE_LINES.length]
        setLines((l) => [...l, { speaker, text, at: hhmmss(next) }])
      }
    }, 1000)
    return () => clearInterval(id)
  }, [state])

  // Tiến trình xử lý sau khi kết thúc ghi: tải lên → phiên âm → phân tích (§6.4).
  const { patchMeeting } = workspace
  useEffect(() => {
    if (!finishing || finishing.step >= FINISH_STEPS.length) return
    const id = setTimeout(() => {
      let { step, pct } = finishing
      pct += step === 0 ? 50 : 28 + Math.round(Math.random() * 14)
      if (pct >= 100) {
        step += 1
        pct = 0
      }
      if (step >= FINISH_STEPS.length) {
        patchMeeting(finishing.meetingId, { phase: "pending_review", minutesStatus: "draft", processing: undefined })
        if (finishing.background) {
          toast.success(`Đã xử lý xong "${finishing.title}"`, { description: "Biên bản nháp sẵn sàng" })
        }
      } else {
        patchMeeting(finishing.meetingId, {
          processing: { step: Math.min(step, 2) as 0 | 1 | 2, pct, source: "Ghi trực tiếp" },
        })
      }
      setFinishing({ ...finishing, step, pct })
    }, 420)
    return () => clearTimeout(id)
  }, [finishing, patchMeeting])

  return {
    state,
    seconds,
    target,
    mic,
    liveTranscript,
    lines,
    notes,
    finishing,
    active: state !== "idle",

    configure(next: RecordingTarget, nextMic: string) {
      setTarget(next)
      setMic(nextMic)
      setSeconds(0)
      setLines([])
      setNotes([])
    },
    start() {
      if (state === "idle") {
        setStartedAt(nowTime())
        setLines([])
        toast("Bắt đầu ghi âm")
      }
      setState("recording")
    },
    togglePause() {
      setState((s) => (s === "recording" ? "paused" : "recording"))
    },
    setLiveTranscript,
    addNote(type: NoteType, body: string) {
      setNotes((n) => [...n, { type, body, at: hhmmss(seconds) }])
    },

    /** Kết thúc ghi: gắn bản ghi vào cuộc họp rồi chạy các bước xử lý. */
    stop() {
      const minutes = Math.max(1, Math.round(seconds / 60))
      const time = startedAt ?? nowTime()
      let meeting = target.kind === "meeting" ? workspace.meetings.find((m) => m.id === target.meetingId) : undefined

      if (meeting) {
        workspace.patchMeeting(meeting.id, {
          date: DEMO_TODAY,
          time,
          durationMin: minutes,
          phase: "processing",
          processing: { step: 0, pct: 0, source: "Ghi trực tiếp" },
        })
      } else {
        const projectId = target.kind === "quick" ? target.projectId : null
        meeting = {
          id: `m-rec-${Date.now()}`,
          title: projectId ? "Họp nhanh" : "Ghi âm cá nhân",
          projectId,
          date: DEMO_TODAY,
          time,
          durationMin: minutes,
          sourceType: "in_person",
          visibility: projectId ? "project" : "private",
          phase: "processing",
          processing: { step: 0, pct: 0, source: "Ghi trực tiếp" },
          participants: [{ userId: ME, role: "host" }],
          createdById: ME,
        } satisfies Meeting
        workspace.addMeeting(meeting)
      }

      workspace.addNotes(
        meeting.id,
        notes.map((n, i) => ({
          id: `n-live-${Date.now()}-${i}`,
          type: n.type,
          at: n.at,
          authorId: ME,
          visibility: "private",
          body: n.body,
          allowInMinutes: false,
        }))
      )

      setFinishing({
        meetingId: meeting.id,
        title: meeting.title,
        minutes,
        noteCount: notes.length,
        projectId: meeting.projectId,
        step: 0,
        pct: 0,
        background: false,
      })
      setState("idle")
      setSeconds(0)
      setLines([])
      setNotes([])
      setStartedAt(null)
    },
    sendFinishingToBackground() {
      setFinishing((f) => (f ? { ...f, background: true } : f))
    },
    clearFinishing() {
      setFinishing(null)
    },
  }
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
