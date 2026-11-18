"use client"

import { createContext, use, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { ME } from "@/lib/data/people"
import type {
  ActionItem,
  AgendaItem,
  UiRole,
  Meeting,
  MinutesStatus,
  Note,
  ReviewItem,
  ReviewStatus,
  TaskStatus,
  TranscriptSegment,
} from "@/lib/data/types"
import { Button } from "@/components/ui/button"
import type { LiveMinutes } from "@/lib/api/adapters"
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
  ignoredRisks: string[]
  /** Biên bản của bản ghi đang mở, theo meetingId. */
  minutes: Record<string, LiveMinutes>
  /** Bản ghi mình xem được và thao tác được phép trên bản đang mở, theo meetingId. */
  records: Record<string, live.MeetingRecords>
  /** Agenda theo meetingId. */
  agendas: Record<string, AgendaItem[]>
  /** Yêu cầu làm rõ đề xuất: mình được hỏi, mình hỏi, hoặc của đề xuất mình duyệt. */
  clarifications: live.Clarification[]
}

const emptyData: Data = {
  meetings: [],
  tasks: [],
  reviews: [],
  notes: {},
  transcripts: {},
  ignoredRisks: [],
  minutes: {},
  records: {},
  agendas: {},
  clarifications: [],
}

/**
 * Dữ liệu của workspace đang đăng nhập, nạp từ backend. Chưa đăng nhập (hoặc
 * phiên hết hạn) thì chuyển về trang đăng nhập.
 *
 * Mỗi thao tác gọi API rồi nạp lại phần liên quan từ server, thay vì tự sửa
 * state — backend là nơi quyết định kết quả (task sinh ra khi duyệt, trạng thái
 * biên bản…).
 */
function useWorkspaceState(initialRole: UiRole) {
  const [role, setRole] = useState<UiRole>(initialRole)
  const [data, setData] = useState<Data>(emptyData)
  const [ready, setReady] = useState(false)
  // Lỗi khi nạp lần đầu: hiện ngay trên màn tải (khung thông báo chưa dựng lúc này).
  const [loadError, setLoadError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  // Tăng khi bảng người/dự án dùng chung được thay, để tính lại quyền.
  const [version, setVersion] = useState(0)
  const router = useRouter()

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
      const { meetings, tasks, reviews, clarifications } = await live.loadWorkspace(session)
      // Giữ đề xuất đã nạp kèm transcript (có mốc thời gian câu nguồn) của cuộc họp đang mở.
      setData((d) => ({
        ...d,
        // Danh sách chỉ biết người tạo; giữ người tham dự đã nạp kèm chi tiết,
        // không thì mỗi lần nạp lại định kỳ danh sách tham dự bị rút về một người.
        meetings: meetings.map((m) => {
          const prev = d.meetings.find((x) => x.id === m.id)
          return prev && prev.participants.length > m.participants.length ? { ...m, participants: prev.participants } : m
        }),
        tasks,
        reviews: reviews.map((r) => {
          const loaded = d.reviews.find((x) => x.id === r.id)
          return loaded ? { ...r, source: loaded.source } : r
        }),
        clarifications,
      }))
      setVersion((v) => v + 1)
      return meetings
    } catch (err) {
      onApiError(err)
      return []
    }
  }, [onApiError])

  // Bản ghi đang phiên âm, phân tích: hỏi lại server định kỳ để thấy kết quả
  // ngay khi xong, không phải tải lại trang.
  const processing = data.meetings.some((m) => m.phase === "processing")
  useEffect(() => {
    if (!processing) return
    const id = setInterval(() => {
      if (!document.hidden) void reloadWorkspace()
    }, 10_000)
    return () => clearInterval(id)
  }, [processing, reloadWorkspace])

  // Phiên nằm trong localStorage nên chỉ đọc được sau khi mount; server và lần
  // render đầu đều hiện "Đang tải".
  useEffect(() => {
    const session = getSession()
    if (!session) {
      writeRoleCookie(null)
      router.replace("/login")
      return
    }
    let cancelled = false
    live
      .loadWorkspace(session)
      .then(({ meetings, tasks, reviews, clarifications, role: current }) => {
        if (cancelled) return
        setData((d) => ({ ...d, meetings, tasks, reviews, clarifications }))
        // Vai trò có thể đổi kể từ lần đăng nhập (được giao làm PM, bị hạ quyền…).
        setRole(current)
        writeRoleCookie(current)
        setVersion((v) => v + 1)
        setReady(true)
      })
      .catch((err) => {
        if (cancelled) return
        onApiError(err)
        setLoadError(err instanceof Error ? err.message : String(err))
      })
    return () => {
      cancelled = true
    }
  }, [onApiError, router, attempt])

  // Bản ghi đang mở của từng cuộc họp: giữ qua các lần nạp lại sau thao tác.
  const selectedRecord = useRef<Record<string, string>>({})

  /** Nạp transcript, đề xuất AI, biên bản (của bản ghi đang mở), ghi chú, agenda của một cuộc họp. */
  const loadMeeting = useCallback(
    async (meeting: Meeting) => {
      if (!meeting.serverChecked) return
      try {
        const detail = await live.loadMeetingDetail(meeting, selectedRecord.current[meeting.id])
        if (detail.records.selectedId) selectedRecord.current[meeting.id] = detail.records.selectedId
        setData((d) => {
          const minutes = { ...d.minutes }
          if (detail.minutes) minutes[meeting.id] = detail.minutes
          else delete minutes[meeting.id]
          return {
            ...d,
            meetings: d.meetings.map((m) =>
              m.id === meeting.id && detail.participants.length ? { ...m, participants: detail.participants } : m
            ),
            transcripts: { ...d.transcripts, [meeting.id]: detail.transcript },
            reviews: [...d.reviews.filter((r) => r.meetingId !== meeting.id), ...detail.reviews],
            minutes,
            records: { ...d.records, [meeting.id]: detail.records },
            notes: { ...d.notes, [meeting.id]: detail.notes },
            agendas: { ...d.agendas, [meeting.id]: detail.agenda },
          }
        })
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
    const localPatchTask = (id: string, patch: Partial<ActionItem>) =>
      setData((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }))
    const patchMeeting = (id: string, patch: Partial<Meeting>) =>
      setData((d) => ({ ...d, meetings: d.meetings.map((m) => (m.id === id ? { ...m, ...patch } : m)) }))

    /** Gọi API; lỗi thì báo và nạp lại để giao diện khớp server. */
    const remote = (call: () => Promise<unknown>, after: () => Promise<unknown> | void) => {
      call()
        .then(() => after())
        .catch((err) => {
          onApiError(err)
          void after()
        })
    }

    return {
      /* ---------- Task ---------- */
      patchTask(id: string, patch: Partial<ActionItem>) {
        localPatchTask(id, patch)
        // needsReviewReason… chỉ là cờ giao diện; chỉ gửi các trường backend nhận.
        const { title, assigneeId, deadline, priority, status, blockedReason } = patch
        const body = { title, assigneeId, deadline, priority, status, blockedReason }
        if (Object.values(body).every((v) => v === undefined)) return
        remote(() => live.updateTask(id, body), reloadWorkspace)
      },
      moveTask(id: string, status: TaskStatus, blockedReason?: string) {
        localPatchTask(id, { status, blockedReason: status === "blocked" ? blockedReason : undefined })
        remote(() => live.updateTask(id, { status, blockedReason }), reloadWorkspace)
      },
      addComment(id: string, body: string) {
        setData((d) => ({
          ...d,
          tasks: d.tasks.map((t) =>
            t.id === id ? { ...t, comments: [...t.comments, { authorId: ME, body, at: nowTime() }] } : t
          ),
        }))
        remote(() => live.addTaskComment(id, body), () => loadTask(id))
      },

      /* ---------- Duyệt đề xuất AI (§6.9) ---------- */
      setReviewStatus(id: string, status: ReviewStatus) {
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
                  approverId: review.approverId,
                })
              : live.rejectReview(id),
          () => reloadMeeting(review.meetingId)
        )
      },
      /** Hỏi lại người đề xuất/người được giao về một đề xuất trước khi duyệt. */
      requestClarification(reviewId: string, recipientId: string, question: string) {
        remote(() => live.requestClarification(reviewId, recipientId, question), reloadWorkspace)
      },
      /** Trả lời yêu cầu làm rõ mình được hỏi. */
      answerClarification(id: string, a: live.ClarificationAnswer) {
        setData((d) => ({
          ...d,
          clarifications: d.clarifications.map((c) =>
            c.id === id
              ? {
                  ...c,
                  status: "answered",
                  answer: a.answer,
                  answerAssigneeId: a.assigneeId ?? null,
                  answerDeadline: a.deadline ?? null,
                  answeredAt: new Date().toISOString(),
                }
              : c
          ),
        }))
        remote(() => live.answerClarification(id, a), reloadWorkspace)
      },
      patchReview(id: string, patch: Partial<ReviewItem>) {
        setData((d) => ({ ...d, reviews: d.reviews.map((r) => (r.id === id ? { ...r, ...patch } : r)) }))
        const { title, assigneeId, deadline, priority, approverId } = patch
        remote(() => live.editReview(id, { title, assigneeId, deadline, priority, approverId }), () => {})
      },

      /* ---------- Cuộc họp ---------- */
      patchMeeting,
      addMeeting(meeting: Meeting) {
        setData((d) => ({ ...d, meetings: [meeting, ...d.meetings] }))
      },
      /** Đổi trạng thái biên bản của bản ghi đang mở (gửi duyệt, duyệt). */
      setMinutesStatus(id: string, status: MinutesStatus) {
        const current = data.minutes[id]
        if (!current) return
        remote(() => live.changeMinutesStatus(id, current.status, status, current.id), () => reloadMeeting(id))
      },
      /** Không duyệt biên bản của bản ghi đang mở, kèm lý do. */
      rejectMinutes(id: string, reason: string) {
        remote(() => live.rejectMinutes(id, reason, data.minutes[id]?.id), () => reloadMeeting(id))
      },
      /** Người ghi sửa biên bản nháp của mình. Trả về promise để màn sửa biết khi nào lưu xong. */
      async updateMinutes(id: string, edit: live.MinutesEdit) {
        const current = data.minutes[id]
        if (!current) return false
        try {
          await live.updateMinutes(id, current.id, edit)
          await reloadMeeting(id)
          return true
        } catch (err) {
          onApiError(err)
          return false
        }
      },
      /** Mở bản ghi khác của cuộc họp (của mình, của thư ký, bản đã duyệt…). */
      selectRecord(meetingId: string, recordId: string) {
        selectedRecord.current[meetingId] = recordId
        const meeting = data.meetings.find((m) => m.id === meetingId)
        if (meeting) void loadMeeting(meeting)
      },
      /** Chạy lại bước xử lý bị lỗi của bản ghi, dùng tệp đã lưu. */
      retryProcessing(meetingId: string) {
        remote(() => live.retryProcessing(meetingId), () => reloadMeeting(meetingId))
      },
      /** Chỉ định người ghi âm chính (thư ký) của cuộc họp. */
      setRecorder(meetingId: string, userId: string | null) {
        remote(() => live.setMeetingRecorder(meetingId, userId), () => reloadMeeting(meetingId))
      },
      /** Chỉ định người duyệt biên bản và đề xuất AI của cuộc họp. */
      setApprover(meetingId: string, userId: string | null) {
        remote(() => live.setMeetingApprover(meetingId, userId), () => reloadWorkspace())
      },
      /** Phân tích lại bản ghi đang mở để biên bản và đề xuất dùng tên người nói vừa gán. */
      reanalyze(meetingId: string) {
        remote(
          () => live.reanalyze(meetingId, data.records[meetingId]?.selectedId ?? undefined),
          () => reloadMeeting(meetingId)
        )
      },
      /**
       * Gắn tên cho một nhãn người nói. Không âm thầm đổi người được giao trong task
       * đã duyệt: backend đánh dấu task trích đoạn của nhãn đó là cần rà soát (§6.5).
       */
      assignSpeaker(meetingId: string, label: string, userId: string | null, guestName?: string) {
        const raw = data.transcripts[meetingId]?.find((s) => s.speaker === label)?.rawLabel ?? label
        remote(
          () => live.assignSpeaker(meetingId, raw, userId, data.records[meetingId]?.selectedId ?? undefined, guestName),
          () => reloadMeeting(meetingId)
        )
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
        remote(() => live.toggleNoteInMinutes(noteId), () => {})
      },
      addNotes(meetingId: string, notes: Note[]) {
        setData((d) => ({ ...d, notes: { ...d.notes, [meetingId]: [...(d.notes[meetingId] ?? []), ...notes] } }))
        remote(
          () => Promise.all(notes.map((n) => live.addNote(meetingId, n))),
          () => reloadMeeting(meetingId)
        )
      },

      /* ---------- Cảnh báo ---------- */
      ignoreRisk(key: string) {
        setData((d) => ({ ...d, ignoredRisks: [...d.ignoredRisks, key] }))
      },
    }
  }, [data.reviews, data.meetings, data.transcripts, data.minutes, data.records, onApiError, reloadWorkspace, reloadMeeting, loadMeeting, loadTask])

  return {
    role,
    access,
    risks,
    ready,
    loadError,
    retryLoad: () => {
      setLoadError(null)
      setAttempt((n) => n + 1)
    },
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
  initialRole: UiRole
  children: React.ReactNode
}) {
  const store = useWorkspaceState(initialRole)
  return (
    <WorkspaceContext value={store}>
      {store.loadError ? (
        <div className="grid min-h-svh place-content-center justify-items-center gap-3 text-sm text-muted-foreground">
          <p>Không tải được dữ liệu: {store.loadError}</p>
          <Button variant="soft" onClick={store.retryLoad}>
            Thử lại
          </Button>
        </div>
      ) : !store.ready ? (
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
