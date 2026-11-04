"use client"

import { createContext, use, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { notesByMeeting, seedMeetings, transcriptByMeeting } from "@/lib/data/meetings"
import { ME } from "@/lib/data/people"
import { seedReviews, seedTasks } from "@/lib/data/tasks"
import type {
  ActionItem,
  AgendaItem,
  DemoRole,
  Meeting,
  MinutesStatus,
  Note,
  ReviewItem,
  ReviewStatus,
  TaskStatus,
  TranscriptSegment,
} from "@/lib/data/types"
import { seedAudit, seedVoiceSamples, type AuditEntry, type VoiceSample } from "@/lib/data/workspace"
import { restoreDemoData, type LiveMinutes } from "@/lib/api/adapters"
import { ApiError, clearSession, getSession } from "@/lib/api/client"
import * as live from "@/lib/api/live"
import { nowTime } from "@/lib/format"
import { createAccess, type Access } from "@/lib/permissions"
import { computeRisks } from "@/lib/risks"
import { writeRoleCookie } from "@/lib/session"

type Data = {
  meetings: Meeting[]
  tasks: ActionItem[]
  reviews: ReviewItem[]
  notes: Record<string, Note[]>
  transcripts: Record<string, TranscriptSegment[]>
  voiceSamples: VoiceSample[]
  audit: AuditEntry[]
  ignoredRisks: string[]
  /** Biên bản thật theo meetingId; chỉ có khi đang dùng dữ liệu backend. */
  minutes: Record<string, LiveMinutes>
  /** Agenda thật theo meetingId; giao diện mẫu dùng agenda dựng sẵn. */
  agendas: Record<string, AgendaItem[]>
}

const initialData: Data = {
  meetings: seedMeetings,
  tasks: seedTasks,
  reviews: seedReviews,
  notes: notesByMeeting,
  transcripts: transcriptByMeeting,
  voiceSamples: seedVoiceSamples,
  audit: seedAudit,
  ignoredRisks: [],
  minutes: {},
  agendas: {},
}

/**
 * Có phiên đăng nhập thật thì thay dữ liệu mẫu bằng dữ liệu backend; không có
 * thì chạy bản demo như cũ. Phần backend chưa có (mẫu giọng, tích hợp, nhật ký
 * workspace, tri thức) vẫn dùng dữ liệu mẫu ở cả hai chế độ.
 *
 * Ở chế độ live, mỗi thao tác gọi API rồi nạp lại phần liên quan từ server,
 * thay vì tự sửa state — backend là nơi quyết định kết quả (task sinh ra khi
 * duyệt, trạng thái biên bản…).
 */
type Mode = "loading" | "demo" | "live"

function useWorkspaceState(initialRole: DemoRole) {
  const [role, setRoleState] = useState<DemoRole>(initialRole)
  const [data, setData] = useState<Data>(initialData)
  const [mode, setMode] = useState<Mode>("loading")
  // Tăng khi bảng người/dự án dùng chung được thay, để tính lại quyền.
  const [version, setVersion] = useState(0)
  const router = useRouter()
  // Đọc trong action (memo theo role) mà không phải tạo lại action khi đổi chế độ.
  const liveRef = useRef(false)

  const onApiError = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) {
        clearSession()
        writeRoleCookie(null)
        router.push("/login")
        return
      }
      toast.error("Thao tác không thành công", { description: err instanceof Error ? err.message : String(err) })
    },
    [router]
  )

  /** Nạp lại người, dự án, cuộc họp, task. Trả về danh sách cuộc họp mới. */
  const reloadWorkspace = useCallback(async (): Promise<Meeting[]> => {
    const session = getSession()
    if (!session) return []
    try {
      const { meetings, tasks, reviews } = await live.loadWorkspace(session)
      // Giữ đề xuất đã nạp kèm transcript (có mốc thời gian câu nguồn) của cuộc họp đang mở.
      setData((d) => ({
        ...d,
        meetings,
        tasks,
        reviews: reviews.map((r) => {
          const loaded = d.reviews.find((x) => x.id === r.id)
          return loaded ? { ...r, source: loaded.source } : r
        }),
      }))
      setVersion((v) => v + 1)
      return meetings
    } catch (err) {
      onApiError(err)
      return []
    }
  }, [onApiError])

  // Phiên nằm trong localStorage nên chỉ đọc được sau khi mount; cả hai nhánh
  // đổi state trong callback, server và lần render đầu đều là "loading".
  useEffect(() => {
    const session = getSession()
    let cancelled = false
    ;(session ? live.loadWorkspace(session) : Promise.resolve(null))
      .then((loaded) => {
        if (cancelled) return
        if (!loaded) {
          restoreDemoData()
          setMode("demo")
          return
        }
        const { meetings, tasks, reviews } = loaded
        liveRef.current = true
        // Mẫu giọng, nhật ký không có bảng ở backend: để trống thay vì hiện người giả.
        setData((d) => ({
          ...d,
          meetings,
          tasks,
          reviews,
          notes: {},
          transcripts: {},
          minutes: {},
          agendas: {},
          voiceSamples: [],
          audit: [],
        }))
        setVersion((v) => v + 1)
        setMode("live")
      })
      .catch((err) => {
        if (cancelled) return
        onApiError(err)
        restoreDemoData()
        setMode("demo")
      })
    return () => {
      cancelled = true
    }
  }, [onApiError])

  /** Nạp transcript, đề xuất AI, biên bản, ghi chú, agenda của một cuộc họp. */
  const loadMeeting = useCallback(
    async (meeting: Meeting) => {
      if (!meeting.serverChecked) return
      try {
        const detail = await live.loadMeetingDetail(meeting)
        setData((d) => ({
          ...d,
          meetings: d.meetings.map((m) =>
            m.id === meeting.id && detail.participants.length ? { ...m, participants: detail.participants } : m
          ),
          transcripts: { ...d.transcripts, [meeting.id]: detail.transcript },
          reviews: [...d.reviews.filter((r) => r.meetingId !== meeting.id), ...detail.reviews],
          minutes: detail.minutes ? { ...d.minutes, [meeting.id]: detail.minutes } : d.minutes,
          notes: { ...d.notes, [meeting.id]: detail.notes },
          agendas: { ...d.agendas, [meeting.id]: detail.agenda },
        }))
      } catch (err) {
        onApiError(err)
      }
    },
    [onApiError]
  )

  /** Lấy bản cuộc họp mới nhất (phase, minutesStatus) rồi nạp lại chi tiết. */
  const reloadMeeting = useCallback(
    async (meetingId: string) => {
      const meeting = (await reloadWorkspace()).find((m) => m.id === meetingId)
      if (meeting) await loadMeeting(meeting)
    },
    [reloadWorkspace, loadMeeting]
  )

  /** Bình luận của task nạp khi mở drawer. */
  const loadTask = useCallback(
    async (taskId: string) => {
      if (!liveRef.current) return
      try {
        const comments = await live.loadTaskComments(taskId)
        setData((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === taskId ? { ...t, comments } : t)) }))
      } catch (err) {
        onApiError(err)
      }
    },
    [onApiError]
  )

  // eslint-disable-next-line react-hooks/exhaustive-deps -- version báo bảng dự án dùng chung đã đổi
  const access = useMemo(() => createAccess(role), [role, version])
  const risks = useMemo(() => computeRisks(data.tasks, new Set(data.ignoredRisks)), [data.tasks, data.ignoredRisks])

  const actions = useMemo(() => {
    const logAudit = (d: Data, action: string, target: string): AuditEntry[] => [
      { at: `08/10 ${nowTime()}`, actorId: role === "admin" ? "admin" : ME, action, target },
      ...d.audit,
    ]
    const localPatchTask = (id: string, patch: Partial<ActionItem>) =>
      setData((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }))
    const patchMeeting = (id: string, patch: Partial<Meeting>) =>
      setData((d) => ({ ...d, meetings: d.meetings.map((m) => (m.id === id ? { ...m, ...patch } : m)) }))

    /** Gọi API ở chế độ live; lỗi thì báo và nạp lại để giao diện khớp server. */
    const remote = (call: () => Promise<unknown>, after: () => Promise<unknown> | void) => {
      call()
        .then(() => after())
        .catch((err) => {
          onApiError(err)
          void after()
        })
    }

    return {
      setRole(next: DemoRole) {
        setRoleState(next)
        writeRoleCookie(next)
      },

      /* ---------- Task ---------- */
      patchTask(id: string, patch: Partial<ActionItem>) {
        localPatchTask(id, patch)
        if (!liveRef.current) return
        // needsReviewReason… chỉ là cờ giao diện; chỉ gửi các trường backend nhận.
        const { title, assigneeId, deadline, priority, status, blockedReason } = patch
        const body = { title, assigneeId, deadline, priority, status, blockedReason }
        if (Object.values(body).every((v) => v === undefined)) return
        remote(() => live.updateTask(id, body), reloadWorkspace)
      },
      moveTask(id: string, status: TaskStatus, blockedReason?: string) {
        localPatchTask(id, { status, blockedReason: status === "blocked" ? blockedReason : undefined })
        if (liveRef.current) remote(() => live.updateTask(id, { status, blockedReason }), reloadWorkspace)
      },
      addComment(id: string, body: string) {
        setData((d) => ({
          ...d,
          tasks: d.tasks.map((t) =>
            t.id === id ? { ...t, comments: [...t.comments, { authorId: ME, body, at: `08/10 ${nowTime()}` }] } : t
          ),
        }))
        if (liveRef.current) remote(() => live.addTaskComment(id, body), () => loadTask(id))
      },

      /* ---------- Duyệt đề xuất AI (§6.9) ---------- */
      setReviewStatus(id: string, status: ReviewStatus) {
        if (liveRef.current) {
          const review = data.reviews.find((r) => r.id === id)
          if (!review) return
          if (status !== "approved" && status !== "rejected") {
            toast.info("Backend chưa hỗ trợ trạng thái này", { description: "Hiện chỉ duyệt hoặc loại được đề xuất." })
            return
          }
          // Lạc quan: cập nhật ngay, nạp lại sau khi server sinh task.
          setData((d) => ({ ...d, reviews: d.reviews.map((r) => (r.id === id ? { ...r, status } : r)) }))
          remote(
            () =>
              status === "approved"
                ? live.approveReview(id, {
                    title: review.title,
                    assigneeId: review.assigneeId,
                    deadline: review.deadline,
                    priority: review.priority,
                  })
                : live.rejectReview(id),
            () => reloadMeeting(review.meetingId)
          )
          return
        }
        setData((d) => {
          const review = d.reviews.find((r) => r.id === id)
          if (!review || review.status === status) return d
          const meeting = d.meetings.find((m) => m.id === review.meetingId)
          const reviews = d.reviews.map((r) => (r.id === id ? { ...r, status } : r))
          // Chỉ đề xuất đã duyệt mới sinh task chính thức; mỗi đề xuất sinh tối đa một task.
          if (status !== "approved" || !meeting?.projectId || d.tasks.some((t) => t.id === `t-${id}`)) {
            return { ...d, reviews }
          }
          const created: ActionItem = {
            id: `t-${id}`,
            title: review.title,
            projectId: meeting.projectId,
            meetingId: meeting.id,
            assigneeId: review.assigneeId,
            deadline: review.deadline,
            status: "todo",
            priority: review.priority,
            citation: { quote: review.source.quote, at: review.source.at },
            comments: [],
            files: [],
          }
          return { ...d, reviews, tasks: [created, ...d.tasks], audit: logAudit(d, "Duyệt task", review.title) }
        })
      },
      patchReview(id: string, patch: Partial<ReviewItem>) {
        setData((d) => ({ ...d, reviews: d.reviews.map((r) => (r.id === id ? { ...r, ...patch } : r)) }))
        if (liveRef.current) {
          const { title, assigneeId, deadline, priority } = patch
          remote(() => live.editReview(id, { title, assigneeId, deadline, priority }), () => {})
        }
      },

      /* ---------- Cuộc họp ---------- */
      patchMeeting,
      addMeeting(meeting: Meeting) {
        setData((d) => ({ ...d, meetings: [meeting, ...d.meetings] }))
      },
      setMinutesStatus(id: string, status: MinutesStatus) {
        if (liveRef.current) {
          const from = data.meetings.find((m) => m.id === id)?.minutesStatus
          if (!from) return
          remote(() => live.changeMinutesStatus(id, from, status), () => reloadMeeting(id))
          return
        }
        setData((d) => {
          const meeting = d.meetings.find((m) => m.id === id)
          return {
            ...d,
            meetings: d.meetings.map((m) =>
              m.id === id
                ? { ...m, minutesStatus: status, phase: status === "approved" ? "completed" : "pending_review" }
                : m
            ),
            audit: meeting ? logAudit(d, "Sửa biên bản", `${meeting.title} · ${status}`) : d.audit,
          }
        })
      },
      /**
       * Gắn tên cho một nhãn người nói. Không âm thầm đổi người được giao trong task
       * đã duyệt: chỉ đánh dấu task trích đoạn của nhãn đó là cần rà soát (§6.5).
       */
      /** Phân tích lại để biên bản và đề xuất dùng tên người nói vừa gán. */
      reanalyze(meetingId: string) {
        if (!liveRef.current) return false
        remote(() => live.reanalyze(meetingId), () => reloadMeeting(meetingId))
        return true
      },
      assignSpeaker(meetingId: string, label: string, userId: string | null) {
        if (liveRef.current) {
          const raw = data.transcripts[meetingId]?.find((s) => s.speaker === label)?.rawLabel ?? label
          remote(() => live.assignSpeaker(meetingId, raw, userId), () => reloadMeeting(meetingId))
          return
        }
        setData((d) => {
          const stamps = new Set((d.transcripts[meetingId] ?? []).filter((s) => s.speaker === label).map((s) => s.at))
          return {
            ...d,
            tasks: d.tasks.map((t) =>
              t.meetingId === meetingId && t.citation && stamps.has(t.citation.at)
                ? { ...t, needsReviewReason: "speaker_changed" as const }
                : t
            ),
            transcripts: {
              ...d.transcripts,
              [meetingId]: (d.transcripts[meetingId] ?? []).map((s) =>
                s.speaker === label
                  ? { ...s, speaker: userId ?? label, identityStatus: userId ? "confirmed" : "unknown" }
                  : s
              ),
            },
            audit: logAudit(d, "Gắn người nói", `${label} → ${userId ?? "Chưa xác định"}`),
          }
        })
      },
      toggleNoteInMinutes(meetingId: string, noteId: string) {
        setData((d) => ({
          ...d,
          notes: {
            ...d.notes,
            [meetingId]: (d.notes[meetingId] ?? []).map((n) =>
              n.id === noteId ? { ...n, allowInMinutes: !n.allowInMinutes } : n
            ),
          },
        }))
        if (liveRef.current) remote(() => live.toggleNoteInMinutes(noteId), () => {})
      },
      addNotes(meetingId: string, notes: Note[]) {
        setData((d) => ({ ...d, notes: { ...d.notes, [meetingId]: [...(d.notes[meetingId] ?? []), ...notes] } }))
        if (liveRef.current) {
          remote(
            () => Promise.all(notes.map((n) => live.addNote(meetingId, n))),
            () => reloadMeeting(meetingId)
          )
        }
      },

      /* ---------- Cảnh báo ---------- */
      ignoreRisk(key: string) {
        setData((d) => ({ ...d, ignoredRisks: [...d.ignoredRisks, key] }))
      },

      /* ---------- Quản trị ---------- */
      setVoiceStatus(id: string, status: VoiceSample["status"] | "deleted") {
        setData((d) => {
          const sample = d.voiceSamples.find((v) => v.id === id)
          if (!sample) return d
          if (status === "deleted") return { ...d, voiceSamples: d.voiceSamples.filter((v) => v.id !== id) }
          return {
            ...d,
            voiceSamples: d.voiceSamples.map((v) => (v.id === id ? { ...v, status } : v)),
            audit: logAudit(d, "Xác nhận mẫu giọng", `${sample.userId} · ${status}`),
          }
        })
      },
    }
  }, [role, data.reviews, data.meetings, data.transcripts, onApiError, reloadWorkspace, reloadMeeting, loadTask])

  return {
    role,
    access,
    risks,
    mode,
    isLive: mode === "live",
    loadMeeting,
    loadTask,
    reloadWorkspace,
    ...data,
    ...actions,
  }
}

type WorkspaceStore = ReturnType<typeof useWorkspaceState> & { access: Access }

const WorkspaceContext = createContext<WorkspaceStore | null>(null)

export function WorkspaceProvider({
  initialRole,
  children,
}: {
  initialRole: DemoRole
  children: React.ReactNode
}) {
  const store = useWorkspaceState(initialRole)
  return (
    <WorkspaceContext value={store}>
      {store.mode === "loading" ? (
        <div className="grid min-h-svh place-items-center text-sm text-muted-foreground">Đang tải dữ liệu…</div>
      ) : (
        children
      )}
    </WorkspaceContext>
  )
}

export function useWorkspace() {
  const store = use(WorkspaceContext)
  if (!store) throw new Error("useWorkspace phải nằm trong WorkspaceProvider")
  return store
}
