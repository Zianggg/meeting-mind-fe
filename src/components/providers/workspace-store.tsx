"use client"

import { createContext, use, useMemo, useState } from "react"

import { notesByMeeting, seedMeetings, transcriptByMeeting } from "@/lib/data/meetings"
import { ME } from "@/lib/data/people"
import { seedReviews, seedTasks } from "@/lib/data/tasks"
import type {
  ActionItem,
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
}

function useWorkspaceState(initialRole: DemoRole) {
  const [role, setRoleState] = useState<DemoRole>(initialRole)
  const [data, setData] = useState<Data>(initialData)

  const access = useMemo(() => createAccess(role), [role])
  const risks = useMemo(() => computeRisks(data.tasks, new Set(data.ignoredRisks)), [data.tasks, data.ignoredRisks])

  const actions = useMemo(() => {
    const logAudit = (d: Data, action: string, target: string): AuditEntry[] => [
      { at: `08/10 ${nowTime()}`, actorId: role === "admin" ? "admin" : ME, action, target },
      ...d.audit,
    ]
    const patchTask = (id: string, patch: Partial<ActionItem>) =>
      setData((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }))
    const patchMeeting = (id: string, patch: Partial<Meeting>) =>
      setData((d) => ({ ...d, meetings: d.meetings.map((m) => (m.id === id ? { ...m, ...patch } : m)) }))

    return {
      setRole(next: DemoRole) {
        setRoleState(next)
        writeRoleCookie(next)
      },

      /* ---------- Task ---------- */
      patchTask,
      moveTask(id: string, status: TaskStatus, blockedReason?: string) {
        patchTask(id, { status, blockedReason: status === "blocked" ? blockedReason : undefined })
      },
      addComment(id: string, body: string) {
        setData((d) => ({
          ...d,
          tasks: d.tasks.map((t) =>
            t.id === id ? { ...t, comments: [...t.comments, { authorId: ME, body, at: `08/10 ${nowTime()}` }] } : t
          ),
        }))
      },

      /* ---------- Duyệt đề xuất AI (§6.9) ---------- */
      setReviewStatus(id: string, status: ReviewStatus) {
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
      },

      /* ---------- Cuộc họp ---------- */
      patchMeeting,
      addMeeting(meeting: Meeting) {
        setData((d) => ({ ...d, meetings: [meeting, ...d.meetings] }))
      },
      setMinutesStatus(id: string, status: MinutesStatus) {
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
      assignSpeaker(meetingId: string, label: string, userId: string | null) {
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
      },
      addNotes(meetingId: string, notes: Note[]) {
        setData((d) => ({ ...d, notes: { ...d.notes, [meetingId]: [...(d.notes[meetingId] ?? []), ...notes] } }))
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
  }, [role])

  return { role, access, risks, ...data, ...actions }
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
  return <WorkspaceContext value={store}>{children}</WorkspaceContext>
}

export function useWorkspace() {
  const store = use(WorkspaceContext)
  if (!store) throw new Error("useWorkspace phải nằm trong WorkspaceProvider")
  return store
}
