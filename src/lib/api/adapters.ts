import { ME, people } from "@/lib/data/people"
import { projects } from "@/lib/data/projects"
import { workspaceMembers } from "@/lib/data/workspace"
import type {
  ActionItem,
  AgendaItem,
  Confidence,
  Discipline,
  Meeting,
  MeetingPhase,
  MinutesStatus,
  Note,
  NoteType,
  ParticipantRole,
  Priority,
  Project,
  ProjectMember,
  ProjectRole,
  ReviewItem,
  ReviewStatus,
  SourceType,
  TaskComment,
  TaskStatus,
  TranscriptSegment,
  WorkspaceRole,
} from "@/lib/data/types"
import { hhmmss } from "@/lib/format"

/**
 * Chuyển dữ liệu core-service sang kiểu giao diện đang dùng, để component
 * không phải đổi. Người đang đăng nhập luôn mang id `ME`: các phép so
 * `createdById === ME`, `assigneeId === ME` trong giao diện giữ nguyên nghĩa.
 */

/* ---------- Kiểu trả về từ API (chỉ các trường dùng tới) ---------- */

export type ApiMember = {
  userId: string
  role: WorkspaceRole
  status: "active" | "invited" | "disabled"
  username?: string
  fullname?: string
  email?: string
}

export type ApiTask = {
  _id: string
  title: string
  description?: string | null
  projectId: string | null
  meetingId: string | null
  assigneeId: string | null
  deadline: string | null
  priority: string
  status: TaskStatus
  needsReviewReason?: string | null
  externalLinks?: { provider: "trello" | "telegram"; status: "synced" | "failed" | "skipped"; externalUrl?: string; error?: string }[] | null
}

export type ApiComment = { _id: string; authorId: string; body: string; createdAt: string }

export type ApiNote = {
  _id: string
  type: string
  visibility: "shared" | "private"
  authorId: string
  body: string
  recordingMs?: number | null
  tags?: string[] | null
}

export type ApiAgendaItem = { title: string; plannedMinutes?: number | null }
export type ApiParticipant = { userId: string | null; role: string }

export type ApiProject = {
  _id: string
  name: string
  description?: string | null
  status: string
  myRole: ProjectRole | null
  createdById?: string | null
  members?: { userId: string; role: ProjectRole; discipline?: Discipline | null }[]
}

export type ApiMeeting = {
  _id: string
  title: string
  projectId: string | null
  sourceType: string
  accessScope: string
  status: string
  scheduledStartAt?: string | null
  scheduledEndAt?: string | null
  actualStartAt?: string | null
  actualEndAt?: string | null
  createdAt?: string
  createdById: string
  /** Người duyệt biên bản và đề xuất AI được chọn cho cuộc họp. */
  approverId?: string | null
  /** Người đang xem duyệt được biên bản, đề xuất AI của cuộc họp này. */
  canApprove?: boolean
  phase: MeetingPhase
  minutesStatus?: MinutesStatus
  latestJob?: { type: string; status: string; error?: string | null }
  /** Người tham dự đã lưu của cuộc họp. */
  participants?: ApiParticipant[]
}

export type ApiSegment = {
  _id: string
  speakerLabel: string
  speakerUserId: string | null
  identityStatus: TranscriptSegment["identityStatus"]
  /** Độ giống vân giọng khi tên được gợi ý theo giọng. */
  identityScore?: number | null
  startMs: number
  text: string
  /** Lời máy nghe trước khi AI chuẩn hoá; trùng `text` nếu dòng không bị sửa. */
  rawText?: string | null
  sequence: number
  language?: string | null
  isOverlapping?: boolean | null
}

export type ApiReviewItem = {
  _id: string
  type: "action_item" | "decision" | "open_issue" | string
  status: string
  payload: {
    title?: string
    quote?: string
    priority?: string
    confidence?: number
    assigneeHint?: string
    /** Đã chọn khi sửa đề xuất (id backend). */
    assigneeId?: string | null
    approverId?: string | null
    deadline?: string
    deadlineRawText?: string
    transcriptSequence?: number
  }
}

export type ApiMinutesVersion = {
  _id: string
  versionNo: number
  summary: string | null
  openIssues: { title: string }[] | null
  status: MinutesStatus
  /** Người ghi sửa quyết định thì lưu ở đây; AI thì lấy từ đề xuất. */
  editorContent?: { decisions?: string[]; sections?: { title: string; content: string }[]; templateName?: string } | null
  rejectedReason?: string | null
  rejectedById?: string | null
  rejectedAt?: string | null
}

/** Biên bản lấy từ backend. */
export type LiveMinutes = {
  id: string
  status: MinutesStatus
  versionNo: number
  summary: string
  openIssues: string[]
  decisions: string[]
  /** Biên bản viết theo mẫu của dự án: nội dung từng mục. */
  sections: { title: string; content: string }[]
  templateName: string | null
  /** Lần không duyệt gần nhất, chỉ khi biên bản đang là nháp. */
  rejected?: { reason: string; by: string | null; at: string }
}

/* ---------- Người và dự án ---------- */

let currentUserId = ""

const tones = [
  "bg-[#D8F2E7] text-[#1D7D59]",
  "bg-[#FDE1E4] text-[#B3363F]",
  "bg-[#ECE6FF] text-[#5A3FC2]",
  "bg-[#FFE9D3] text-[#A0560A]",
  "bg-[#DFF3F8] text-[#16708A]",
]
const projectColors = ["#5B8DEF", "#22B07D", "#F2994A", "#9B6BF2", "#E5596B", "#2BB5C9"]

/** id backend → id giao diện. */
export const toUiUser = (id: string | null | undefined) => (id && id === currentUserId ? ME : (id ?? null))

/** id giao diện → id backend. */
export const toApiUser = (id: string | null | undefined) => (id === ME ? currentUserId : (id ?? null))

/**
 * Ghi thành viên workspace vào bảng `people` để avatar, tên hiển thị đúng
 * người thật. Bảng này là dữ liệu dùng chung của mọi component.
 */
export function registerPeople(userId: string, members: ApiMember[]) {
  currentUserId = userId
  members.forEach((m, i) => {
    const id = toUiUser(m.userId)!
    const fullName = m.fullname || m.username || m.userId
    // Hiện đủ họ tên, bỏ phần ghi chú trong ngoặc ("Nguyễn Lan (thử)" → "Nguyễn Lan");
    // tên gọi (chữ cuối) chỉ dùng cho lời chào và chữ cái trên avatar.
    const name = fullName.replace(/\s*\([^)]*\)/g, "").trim() || fullName
    people[id] = {
      id,
      name,
      shortName: name.split(/\s+/).at(-1) || name,
      fullName,
      email: m.email,
      tone: tones[i % tones.length],
    }
  })
  workspaceMembers.splice(
    0,
    workspaceMembers.length,
    ...members.map((m) => ({ userId: toUiUser(m.userId)!, role: m.role, status: m.status }))
  )
}

const projectKey = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 3)
    .toUpperCase() || "—"

/**
 * Thay nội dung mảng `projects` dùng chung. Thành viên chỉ ghi chính mình kèm
 * vai trò backend trả về — đủ để phân quyền giao diện, backend vẫn là nơi
 * quyết định.
 */
/** Thành viên thật của dự án; Owner/Admin không có dòng thành viên vẫn mang vai trò PM của mình. */
function membersOf(p: ApiProject): ProjectMember[] {
  const members: ProjectMember[] = (p.members ?? []).map((m) => ({
    userId: toUiUser(m.userId)!,
    role: m.role,
    discipline: m.discipline ?? undefined,
  }))
  if (p.myRole && !members.some((m) => m.userId === ME)) members.unshift({ userId: ME, role: p.myRole })
  return members
}

export function replaceProjects(list: ApiProject[]) {
  const mapped: Project[] = list.map((p, i) => ({
    id: p._id,
    name: p.name,
    key: projectKey(p.name),
    description: p.description ?? undefined,
    status: p.status === "archived" ? "archived" : "active",
    color: projectColors[i % projectColors.length],
    members: membersOf(p),
    createdById: toUiUser(p.createdById ?? undefined) ?? undefined,
    minutesTemplate: "Họp tiến độ",
  }))
  projects.splice(0, projects.length, ...mapped)
}

/* ---------- Cuộc họp ---------- */

const pad = (n: number) => String(n).padStart(2, "0")
const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const localTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`

const sourceTypes: Record<string, SourceType> = {
  in_person: "in_person",
  meeting_link: "meeting_link",
  upload: "upload",
  live_caption: "live_caption",
}

export function toMeeting(m: ApiMeeting): Meeting {
  const start = new Date(m.actualStartAt ?? m.scheduledStartAt ?? m.createdAt ?? Date.now())
  const endIso = m.actualEndAt ?? m.scheduledEndAt
  const durationMin = endIso ? Math.max(0, Math.round((new Date(endIso).getTime() - start.getTime()) / 60000)) : 0
  return {
    id: m._id,
    title: m.title,
    projectId: m.projectId,
    date: localDate(start),
    time: localTime(start),
    durationMin,
    sourceType: sourceTypes[m.sourceType] ?? "meeting_link",
    visibility: m.accessScope === "restricted" ? "participants" : "project",
    phase: m.phase,
    participants: m.participants?.some((p) => p.userId)
      ? toParticipants(m.participants)
      : [{ userId: toUiUser(m.createdById)!, role: "host" }],
    createdById: toUiUser(m.createdById)!,
    approverId: toUiUser(m.approverId ?? undefined) ?? undefined,
    canApprove: m.canApprove,
    minutesStatus: m.minutesStatus,
    error: m.phase === "failed" ? (m.latestJob?.error ?? "Xử lý thất bại") : undefined,
    processing:
      m.phase !== "processing"
        ? undefined
        : m.status === "in_progress"
          ? { step: 0, pct: 0, source: "Đang họp", label: "Đang họp" }
          : // Job mới nhất cho biết đang ở bước nào: phiên âm (kèm tách người nói) rồi mới phân tích.
          m.latestJob?.type === "summarize"
          ? { step: 2, pct: 0, source: "Đang phân tích", label: "Đang phân tích" }
          : { step: 1, pct: 0, source: "Đang chuyển giọng nói", label: "Đang chuyển giọng nói" },
    serverChecked: true,
  }
}

/* ---------- Transcript ---------- */

/**
 * Extension đọc phụ đề Meet ghi người nói là chính mình bằng "You"/"Bạn". Người
 * cài extension là người tạo phiên, nên gán nhãn đó cho người tạo.
 */
const SELF_LABELS = new Set(["You", "Bạn"])

export function toTranscript(
  segments: ApiSegment[],
  meeting: Meeting,
  aliases: { speakerLabel: string; displayName: string; userId: string | null }[] = []
): TranscriptSegment[] {
  // Tên tự nhập cho người ngoài dự án (nhãn không gắn tài khoản nào).
  const guestName = new Map(
    aliases.filter((a) => !a.userId && a.displayName && a.displayName !== a.speakerLabel).map((a) => [a.speakerLabel, a.displayName])
  )
  return [...segments]
    .sort((a, b) => a.sequence - b.sequence)
    .map((s) => ({
      speaker:
        toUiUser(s.speakerUserId) ??
        guestName.get(s.speakerLabel) ??
        (SELF_LABELS.has(s.speakerLabel) ? meeting.createdById : s.speakerLabel),
      // Tên gợi ý theo giọng giữ trạng thái "suggested" cho tới khi có người xác nhận.
      identityStatus: s.identityStatus === "suggested" ? "suggested" : s.speakerUserId ? "confirmed" : s.identityStatus,
      identityScore: s.identityScore ?? undefined,
      at: hhmmss(Math.floor(s.startMs / 1000)),
      text: s.text,
      // Chỉ giữ khi AI đã sửa dòng này, để giao diện cho xem lời máy nghe ban đầu.
      machineText: s.rawText && s.rawText.trim() !== s.text.trim() ? s.rawText : undefined,
      rawLabel: s.speakerLabel,
      language: s.language ?? undefined,
      overlapping: !!s.isOverlapping,
    }))
}

/* ---------- Đề xuất AI và biên bản ---------- */

const reviewStatuses: ReviewStatus[] = ["pending", "needs_clarification", "approved", "rejected", "merged"]
const priorities: Priority[] = ["high", "medium", "low"]

const toConfidence = (c: number | undefined): Confidence =>
  c === undefined ? "medium" : c >= 0.8 ? "high" : c >= 0.5 ? "medium" : "low"

export function toReviews(items: ApiReviewItem[], meeting: Meeting, transcript: TranscriptSegment[]): ReviewItem[] {
  return items
    .filter((i) => i.type === "action_item")
    .map((i) => {
      const p = i.payload
      const source = p.transcriptSequence ? transcript[p.transcriptSequence - 1] : undefined
      return {
        id: i._id,
        meetingId: meeting.id,
        status: reviewStatuses.includes(i.status as ReviewStatus) ? (i.status as ReviewStatus) : "pending",
        title: p.title ?? "(chưa có tiêu đề)",
        proposerId: meeting.createdById,
        // AI chỉ gợi tên; khớp sang tài khoản là việc của người duyệt (§6.9).
        // Người duyệt đã chọn khi sửa đề xuất thì lấy lại từ payload.
        assigneeId: toUiUser(p.assigneeId) ?? null,
        approverId: toUiUser(p.approverId) ?? null,
        deadline: p.deadline ?? null,
        deadlineRawText: p.deadlineRawText,
        priority: priorities.includes(p.priority as Priority) ? (p.priority as Priority) : "medium",
        confidence: toConfidence(p.confidence),
        // Chỉ báo thiếu khi thật sự còn thiếu: hệ thống đã khớp tên AI gợi ý với
        // tài khoản và đổi cụm chỉ hạn thành ngày thì không báo nữa.
        missing: !p.assigneeId
          ? p.assigneeHint
            ? `Người thực hiện: AI gợi ý "${p.assigneeHint}", chưa khớp tài khoản`
            : "Chưa rõ người thực hiện"
          : !p.deadline
            ? p.deadlineRawText
              ? `Deadline "${p.deadlineRawText}" cần chốt ngày`
              : "Thiếu deadline"
            : undefined,
        source: { speaker: source?.speaker ?? meeting.createdById, at: source?.at ?? "00:00:00", quote: p.quote ?? "" },
      }
    })
}

export function toMinutes(version: ApiMinutesVersion, items: ApiReviewItem[]): LiveMinutes {
  const titles = (type: string) => items.filter((i) => i.type === type).map((i) => i.payload.title ?? "").filter(Boolean)
  const openIssues = version.openIssues?.map((o) => o.title) ?? titles("open_issue")
  return {
    id: version._id,
    status: version.status,
    versionNo: version.versionNo,
    summary: version.summary ?? "",
    openIssues,
    decisions: version.editorContent?.decisions ?? titles("decision"),
    sections: version.editorContent?.sections ?? [],
    templateName: version.editorContent?.templateName ?? null,
    rejected:
      version.status === "draft" && version.rejectedAt
        ? { reason: version.rejectedReason ?? "", by: toUiUser(version.rejectedById), at: version.rejectedAt }
        : undefined,
  }
}

/* ---------- Task, bình luận ---------- */

const isoDate = (iso: string | null) => (iso ? localDate(new Date(iso)) : null)

export function toTask(t: ApiTask): ActionItem {
  return {
    id: t._id,
    title: t.title,
    // Task của cuộc họp không thuộc dự án: giao diện cần chuỗi, để trống.
    projectId: t.projectId ?? "",
    meetingId: t.meetingId ?? "",
    assigneeId: toUiUser(t.assigneeId),
    deadline: isoDate(t.deadline),
    status: t.status,
    priority: t.priority === "urgent" ? "high" : priorities.includes(t.priority as Priority) ? (t.priority as Priority) : "medium",
    blockedReason: t.status === "blocked" ? (t.description ?? undefined) : undefined,
    needsReviewReason: t.needsReviewReason === "speaker_changed" ? "speaker_changed" : undefined,
    externalLinks: (t.externalLinks ?? [])
      .filter((l) => l.status !== "skipped")
      .map((l) => ({ provider: l.provider, status: l.status, url: l.externalUrl, error: l.error })),
    comments: [],
    files: [],
    serverChecked: true,
  }
}

const shortStamp = (iso: string) => {
  const d = new Date(iso)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${localTime(d)}`
}

export const toComment = (c: ApiComment): TaskComment => ({
  authorId: toUiUser(c.authorId)!,
  body: c.body,
  at: shortStamp(c.createdAt),
})

/* ---------- Ghi chú, agenda, người tham dự ---------- */

/** Ghi chú cá nhân được chủ sở hữu cho đưa vào biên bản; trùng hằng số backend. */
export const NOTE_TAG_IN_MINUTES = "use_in_minutes"

const noteTypes: NoteType[] = ["info", "decision", "action", "question", "idea", "clarify", "mark"]

export const toNote = (n: ApiNote): Note => ({
  id: n._id,
  type: noteTypes.includes(n.type as NoteType) ? (n.type as NoteType) : "info",
  at: hhmmss(Math.floor((n.recordingMs ?? 0) / 1000)),
  authorId: toUiUser(n.authorId)!,
  visibility: n.visibility,
  body: n.body,
  allowInMinutes: (n.tags ?? []).includes(NOTE_TAG_IN_MINUTES),
})

/** Backend chưa có loại "mark" (đánh dấu nhanh lúc ghi âm): ghi thành ghi chú thường. */
export const toApiNoteType = (type: NoteType) => (type === "mark" ? "info" : type)

export const toAgenda = (items: ApiAgendaItem[]): AgendaItem[] =>
  items.map((a) => ({ title: a.title, plannedMinutes: a.plannedMinutes ?? 0 }))

const participantRoles: ParticipantRole[] = ["host", "secretary", "presenter", "approver", "participant"]

export const toParticipants = (list: ApiParticipant[]) =>
  list
    .filter((p) => p.userId)
    .map((p) => ({
      userId: toUiUser(p.userId)!,
      role: participantRoles.includes(p.role as ParticipantRole) ? (p.role as ParticipantRole) : ("participant" as const),
    }))

/** Ngày giờ địa phương "YYYY-MM-DDTHH:mm" của input datetime-local → ISO. */
export const localInputToIso = (value: string) => new Date(value).toISOString()

/** Ngày "YYYY-MM-DD" của input date → ISO cuối ngày theo giờ địa phương. */
export const dateToIso = (value: string | null) => (value ? new Date(`${value}T23:59:00`).toISOString() : null)

export const todayIso = () => localDate(new Date())
