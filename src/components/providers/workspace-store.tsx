"use client"

/**
 * State toàn cục của workspace (cuộc họp, transcript, biên bản, đề xuất, task…)
 * dùng Zustand thay cho React Context:
 * - Component subscribe theo selector (`useWorkspaceStore((s) => s.tasks)`) nên
 *   chỉ component dùng phần state đó vẽ lại; với Context, mọi component gọi
 *   `useWorkspace()` đều vẽ lại mỗi lần bất kỳ trường nào đổi (cứ 10 giây khi
 *   đang xử lý bản ghi).
 * - Không cần Provider bọc để chia sẻ state; `WorkspaceProvider` bên dưới chỉ lo
 *   tác vụ phụ (nạp lần đầu, hỏi lại định kỳ, chuyển về đăng nhập) và màn chờ.
 * - Gọi được ngoài React (`useWorkspaceStore.getState()`) như trong callback API,
 *   hẹn giờ; các action luôn đọc state mới nhất qua `get()` và giữ nguyên tham chiếu.
 */

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { create } from "zustand"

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
import { useUiStore } from "@/components/providers/ui-store"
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

type Status = {
  role: UiRole
  /** Tính lại mỗi lần nạp workspace (bảng người/dự án dùng chung có thể đã đổi). */
  access: Access
  /** Suy ra từ tasks và ignoredRisks, tính lại khi một trong hai đổi. */
  risks: ReturnType<typeof computeRisks>
  ready: boolean
  /** Lỗi khi nạp lần đầu: hiện ngay trên màn tải (khung thông báo chưa dựng lúc này). */
  loadError: string | null
  /** Tăng khi bấm "Thử lại" để WorkspaceProvider nạp lần đầu lại. */
  attempt: number
}

type Actions = {
  retryLoad: () => void
  /** Nạp lại người, dự án, cuộc họp, task. Trả về danh sách cuộc họp mới. */
  reloadWorkspace: () => Promise<Meeting[]>
  /** Nạp transcript, đề xuất AI, biên bản (của bản ghi đang mở), ghi chú, agenda của một cuộc họp. */
  loadMeeting: (meeting: Meeting) => Promise<void>
  /** Lấy bản cuộc họp mới nhất (phase, minutesStatus) rồi nạp lại chi tiết. */
  reloadMeeting: (meetingId: string) => Promise<void>
  /** Bình luận của task nạp khi mở drawer. */
  loadTask: (taskId: string) => Promise<void>

  patchTask: (id: string, patch: Partial<ActionItem>) => void
  moveTask: (id: string, status: TaskStatus, blockedReason?: string) => void
  addComment: (id: string, body: string) => void

  setReviewStatus: (id: string, status: ReviewStatus) => void
  requestClarification: (reviewId: string, recipientId: string, question: string) => void
  answerClarification: (id: string, a: live.ClarificationAnswer) => void
  patchReview: (id: string, patch: Partial<ReviewItem>) => void

  patchMeeting: (id: string, patch: Partial<Meeting>) => void
  addMeeting: (meeting: Meeting) => void
  setMinutesStatus: (id: string, status: MinutesStatus) => void
  rejectMinutes: (id: string, reason: string) => void
  updateMinutes: (id: string, edit: live.MinutesEdit) => Promise<boolean>
  selectRecord: (meetingId: string, recordId: string) => void
  retryProcessing: (meetingId: string) => void
  setRecorder: (meetingId: string, userId: string | null) => void
  setApprover: (meetingId: string, userId: string | null) => void
  reanalyze: (meetingId: string) => void
  assignSpeaker: (meetingId: string, label: string, userId: string | null, guestName?: string) => void
  toggleNoteInMinutes: (meetingId: string, noteId: string) => void
  addNotes: (meetingId: string, notes: Note[]) => void

  ignoreRisk: (key: string) => void
}

export type WorkspaceState = Data & Status & Actions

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

const DEFAULT_ROLE: UiRole = "member"

const initialState = (): Data & Status => ({
  ...emptyData,
  role: DEFAULT_ROLE,
  access: createAccess(DEFAULT_ROLE),
  risks: computeRisks([], new Set()),
  ready: false,
  loadError: null,
  attempt: 0,
})

/* ---------- Phần không phải state hiển thị: giữ ngoài store ---------- */

/** Router của Next, WorkspaceProvider gắn vào để action chuyển về trang đăng nhập khi hết phiên. */
let navigate: ((href: string) => void) | null = null
/** Bản ghi đang mở của từng cuộc họp: giữ qua các lần nạp lại sau thao tác. */
let selectedRecord: Record<string, string> = {}
/**
 * Tăng khi rời app (đăng xuất…) để kết quả của request cũ về muộn không ghi đè
 * dữ liệu phiên mới. Context cũ tự có điều này vì state mất theo Provider.
 */
let epoch = 0

function onApiError(err: unknown) {
  if (err instanceof ApiError && err.status === 401) {
    clearSession()
    writeRoleCookie(null)
    navigate?.("/login")
    return
  }
  toast.error("Thao tác không thành công", { description: err instanceof Error ? err.message : String(err) })
}

/**
 * Dữ liệu của workspace đang đăng nhập, nạp từ backend.
 *
 * Mỗi thao tác gọi API rồi nạp lại phần liên quan từ server, thay vì tự sửa
 * state — backend là nơi quyết định kết quả (task sinh ra khi duyệt, trạng thái
 * biên bản…). Thao tác cần phản hồi ngay (kéo thẻ Kanban, duyệt đề xuất…) thì
 * cập nhật lạc quan trước, server trả lỗi thì báo và nạp lại cho khớp.
 */
export const useWorkspaceStore = create<WorkspaceState>()((set, get) => {
  /** Sửa dữ liệu; risks tính lại khi tasks hoặc ignoredRisks đổi. */
  const setData = (fn: (s: WorkspaceState) => Partial<Data>) =>
    set((s) => {
      const patch = fn(s)
      if (!patch.tasks && !patch.ignoredRisks) return patch
      return {
        ...patch,
        risks: computeRisks(patch.tasks ?? s.tasks, new Set(patch.ignoredRisks ?? s.ignoredRisks)),
      }
    })

  const localPatchTask = (id: string, patch: Partial<ActionItem>) =>
    setData((d) => ({ tasks: d.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }))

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
    ...initialState(),

    retryLoad: () => set((s) => ({ loadError: null, attempt: s.attempt + 1 })),

    async reloadWorkspace() {
      const session = getSession()
      if (!session) return []
      const at = epoch
      try {
        const { meetings, tasks, reviews, clarifications } = await live.loadWorkspace(session)
        if (at !== epoch) return []
        // Giữ đề xuất đã nạp kèm transcript (có mốc thời gian câu nguồn) của cuộc họp đang mở.
        setData((d) => ({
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
        set({ access: createAccess(get().role) })
        return meetings
      } catch (err) {
        onApiError(err)
        return []
      }
    },

    async loadMeeting(meeting) {
      if (!meeting.serverChecked) return
      const at = epoch
      try {
        const detail = await live.loadMeetingDetail(meeting, selectedRecord[meeting.id])
        if (at !== epoch) return
        if (detail.records.selectedId) selectedRecord[meeting.id] = detail.records.selectedId
        setData((d) => {
          const minutes = { ...d.minutes }
          if (detail.minutes) minutes[meeting.id] = detail.minutes
          else delete minutes[meeting.id]
          return {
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

    async reloadMeeting(meetingId) {
      const meeting = (await get().reloadWorkspace()).find((m) => m.id === meetingId)
      if (meeting) await get().loadMeeting(meeting)
    },

    async loadTask(taskId) {
      const at = epoch
      try {
        const comments = await live.loadTaskComments(taskId)
        if (at !== epoch) return
        setData((d) => ({ tasks: d.tasks.map((t) => (t.id === taskId ? { ...t, comments } : t)) }))
      } catch (err) {
        onApiError(err)
      }
    },

    /* ---------- Task ---------- */
    patchTask(id, patch) {
      localPatchTask(id, patch)
      // needsReviewReason… chỉ là cờ giao diện; chỉ gửi các trường backend nhận.
      const { title, assigneeId, deadline, priority, status, blockedReason } = patch
      const body = { title, assigneeId, deadline, priority, status, blockedReason }
      if (Object.values(body).every((v) => v === undefined)) return
      remote(() => live.updateTask(id, body), get().reloadWorkspace)
    },
    /** Kéo thẻ Kanban: đổi cột ngay, rồi nạp lại từ server (lỗi thì thẻ về chỗ cũ). */
    moveTask(id, status, blockedReason) {
      localPatchTask(id, { status, blockedReason: status === "blocked" ? blockedReason : undefined })
      remote(() => live.updateTask(id, { status, blockedReason }), get().reloadWorkspace)
    },
    addComment(id, body) {
      setData((d) => ({
        tasks: d.tasks.map((t) =>
          t.id === id ? { ...t, comments: [...t.comments, { authorId: ME, body, at: nowTime() }] } : t
        ),
      }))
      remote(() => live.addTaskComment(id, body), () => get().loadTask(id))
    },

    /* ---------- Duyệt đề xuất AI (§6.9) ---------- */
    setReviewStatus(id, status) {
      const review = get().reviews.find((r) => r.id === id)
      if (!review) return
      if (status !== "approved" && status !== "rejected") {
        toast.info("Backend chưa hỗ trợ trạng thái này", { description: "Hiện chỉ duyệt hoặc loại được đề xuất." })
        return
      }
      // Lạc quan: cập nhật ngay, nạp lại sau khi server sinh task.
      setData((d) => ({ reviews: d.reviews.map((r) => (r.id === id ? { ...r, status } : r)) }))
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
        () => get().reloadMeeting(review.meetingId)
      )
    },
    /** Hỏi lại người đề xuất/người được giao về một đề xuất trước khi duyệt. */
    requestClarification(reviewId, recipientId, question) {
      remote(() => live.requestClarification(reviewId, recipientId, question), get().reloadWorkspace)
    },
    /** Trả lời yêu cầu làm rõ mình được hỏi. */
    answerClarification(id, a) {
      setData((d) => ({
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
      remote(() => live.answerClarification(id, a), get().reloadWorkspace)
    },
    patchReview(id, patch) {
      setData((d) => ({ reviews: d.reviews.map((r) => (r.id === id ? { ...r, ...patch } : r)) }))
      const { title, assigneeId, deadline, priority, approverId } = patch
      remote(() => live.editReview(id, { title, assigneeId, deadline, priority, approverId }), () => {})
    },

    /* ---------- Cuộc họp ---------- */
    patchMeeting(id, patch) {
      setData((d) => ({ meetings: d.meetings.map((m) => (m.id === id ? { ...m, ...patch } : m)) }))
    },
    addMeeting(meeting) {
      setData((d) => ({ meetings: [meeting, ...d.meetings] }))
    },
    /** Đổi trạng thái biên bản của bản ghi đang mở (gửi duyệt, duyệt). */
    setMinutesStatus(id, status) {
      const current = get().minutes[id]
      if (!current) return
      remote(() => live.changeMinutesStatus(id, current.status, status, current.id), () => get().reloadMeeting(id))
    },
    /** Không duyệt biên bản của bản ghi đang mở, kèm lý do. */
    rejectMinutes(id, reason) {
      remote(() => live.rejectMinutes(id, reason, get().minutes[id]?.id), () => get().reloadMeeting(id))
    },
    /** Người ghi sửa biên bản nháp của mình. Trả về promise để màn sửa biết khi nào lưu xong. */
    async updateMinutes(id, edit) {
      const current = get().minutes[id]
      if (!current) return false
      try {
        await live.updateMinutes(id, current.id, edit)
        await get().reloadMeeting(id)
        return true
      } catch (err) {
        onApiError(err)
        return false
      }
    },
    /** Mở bản ghi khác của cuộc họp (của mình, của thư ký, bản đã duyệt…). */
    selectRecord(meetingId, recordId) {
      selectedRecord[meetingId] = recordId
      const meeting = get().meetings.find((m) => m.id === meetingId)
      if (meeting) void get().loadMeeting(meeting)
    },
    /** Chạy lại bước xử lý bị lỗi của bản ghi, dùng tệp đã lưu. */
    retryProcessing(meetingId) {
      remote(() => live.retryProcessing(meetingId), () => get().reloadMeeting(meetingId))
    },
    /** Chỉ định người ghi âm chính (thư ký) của cuộc họp. */
    setRecorder(meetingId, userId) {
      remote(() => live.setMeetingRecorder(meetingId, userId), () => get().reloadMeeting(meetingId))
    },
    /** Chỉ định người duyệt biên bản và đề xuất AI của cuộc họp. */
    setApprover(meetingId, userId) {
      remote(() => live.setMeetingApprover(meetingId, userId), () => get().reloadWorkspace())
    },
    /** Phân tích lại bản ghi đang mở để biên bản và đề xuất dùng tên người nói vừa gán. */
    reanalyze(meetingId) {
      remote(
        () => live.reanalyze(meetingId, get().records[meetingId]?.selectedId ?? undefined),
        () => get().reloadMeeting(meetingId)
      )
    },
    /**
     * Gắn tên cho một nhãn người nói. Không âm thầm đổi người được giao trong task
     * đã duyệt: backend đánh dấu task trích đoạn của nhãn đó là cần rà soát (§6.5).
     */
    assignSpeaker(meetingId, label, userId, guestName) {
      const { transcripts, records } = get()
      const raw = transcripts[meetingId]?.find((s) => s.speaker === label)?.rawLabel ?? label
      const recordId = records[meetingId]?.selectedId ?? undefined
      remote(
        () =>
          live.assignSpeaker(meetingId, raw, userId, recordId, guestName).then((res) => {
            // Người được gắn có hồ sơ giọng: hệ thống học thêm giọng thu trong cuộc họp này.
            if (res?.voiceLearned) {
              toast.success("Đã học thêm giọng từ cuộc họp này", {
                description: "Lần sau MeetingMind nhận ra người này tốt hơn, kể cả qua Google Meet.",
              })
            }
          }),
        () => get().reloadMeeting(meetingId)
      )
    },
    toggleNoteInMinutes(meetingId, noteId) {
      setData((d) => ({
        notes: {
          ...d.notes,
          [meetingId]: (d.notes[meetingId] ?? []).map((n) =>
            n.id === noteId ? { ...n, allowInMinutes: !n.allowInMinutes } : n
          ),
        },
      }))
      remote(() => live.toggleNoteInMinutes(noteId), () => {})
    },
    addNotes(meetingId, notes) {
      setData((d) => ({ notes: { ...d.notes, [meetingId]: [...(d.notes[meetingId] ?? []), ...notes] } }))
      remote(
        () => Promise.all(notes.map((n) => live.addNote(meetingId, n))),
        () => get().reloadMeeting(meetingId)
      )
    },

    /* ---------- Cảnh báo ---------- */
    ignoreRisk(key) {
      setData((d) => ({ ignoredRisks: [...d.ignoredRisks, key] }))
    },
  }
})

/** Về trạng thái ban đầu khi rời app (đăng xuất, hết phiên): phiên sau không thấy dữ liệu cũ. */
function resetWorkspace() {
  epoch += 1
  selectedRecord = {}
  useWorkspaceStore.setState(initialState())
  // Trước đây UiProvider nằm trong WorkspaceProvider nên mất theo; giờ đóng tay.
  useUiStore.getState().resetUi()
}

/**
 * Điều khiển store: chưa đăng nhập (hoặc phiên hết hạn) thì chuyển về trang
 * đăng nhập; nạp dữ liệu lần đầu; bản ghi đang xử lý thì hỏi lại server định kỳ.
 * Chỉ subscribe ready/loadError/attempt/processing nên không vẽ lại khi dữ liệu đổi.
 */
export function WorkspaceProvider({
  initialRole,
  children,
}: {
  initialRole: UiRole
  children: React.ReactNode
}) {
  const router = useRouter()
  const ready = useWorkspaceStore((s) => s.ready)
  const loadError = useWorkspaceStore((s) => s.loadError)
  const attempt = useWorkspaceStore((s) => s.attempt)
  const retryLoad = useWorkspaceStore((s) => s.retryLoad)
  const processing = useWorkspaceStore((s) => s.meetings.some((m) => m.phase === "processing"))

  useEffect(() => {
    navigate = (href) => router.push(href)
    return () => {
      navigate = null
    }
  }, [router])

  // Như useState(initialRole) trước đây: chỉ lấy giá trị lúc mount, không reset khi prop đổi.
  const [firstRole] = useState(initialRole)
  useEffect(() => {
    useWorkspaceStore.setState({ role: firstRole, access: createAccess(firstRole) })
    return resetWorkspace
  }, [firstRole])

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
        useWorkspaceStore.setState({
          meetings,
          tasks,
          reviews,
          clarifications,
          risks: computeRisks(tasks, new Set(useWorkspaceStore.getState().ignoredRisks)),
          // Vai trò có thể đổi kể từ lần đăng nhập (được giao làm PM, bị hạ quyền…).
          role: current,
          access: createAccess(current),
          ready: true,
        })
        writeRoleCookie(current)
      })
      .catch((err) => {
        if (cancelled) return
        onApiError(err)
        useWorkspaceStore.setState({ loadError: err instanceof Error ? err.message : String(err) })
      })
    return () => {
      cancelled = true
    }
  }, [router, attempt])

  // Bản ghi đang phiên âm, phân tích: hỏi lại server định kỳ để thấy kết quả
  // ngay khi xong, không phải tải lại trang.
  useEffect(() => {
    if (!processing) return
    const id = setInterval(() => {
      if (!document.hidden) void useWorkspaceStore.getState().reloadWorkspace()
    }, 10_000)
    return () => clearInterval(id)
  }, [processing])

  if (loadError) {
    return (
      <div className="grid min-h-svh place-content-center justify-items-center gap-3 text-sm text-muted-foreground">
        <p>Không tải được dữ liệu: {loadError}</p>
        <Button variant="soft" onClick={retryLoad}>
          Thử lại
        </Button>
      </div>
    )
  }
  if (!ready) return <div className="grid min-h-svh place-items-center text-sm text-muted-foreground">Đang tải dữ liệu…</div>
  return children
}

/**
 * Toàn bộ state + action, giữ nguyên dạng trả về của bản Context cũ để các màn
 * hình hiện có dùng tiếp. Component mới nên chọn phần cần qua
 * `useWorkspaceStore(selector)` (hoặc `useShallow` khi lấy nhiều trường).
 */
export function useWorkspace(): WorkspaceState {
  return useWorkspaceStore()
}
