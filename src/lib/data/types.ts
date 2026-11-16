/**
 * Kiểu dữ liệu phía giao diện. Tên trạng thái và vai trò bám theo DATABASE_DESIGN.md
 * để khi nối API chỉ cần đổi nguồn dữ liệu, không phải đổi component.
 */

/* ---------- Vai trò (PROJECT_OVERVIEW §13.1) ---------- */

export type WorkspaceRole = "OWNER" | "ADMIN" | "MEMBER" | "VIEWER"
export type ProjectRole = "PM" | "MEMBER" | "VIEWER"
export type Discipline = "BACKEND" | "FRONTEND" | "QA" | "BA" | "DESIGN" | "CLIENT"

/**
 * Vai trò giao diện, tính lúc đăng nhập từ quyền workspace và quyền từng project
 * (live.ts). Đây không phải một cột trong DB; chỉ dùng để dựng menu.
 */
export type UiRole = "admin" | "pm" | "member"

/* ---------- Con người ---------- */

export type Person = {
  id: string
  /** Họ tên hiển thị (bỏ ghi chú trong ngoặc). */
  name: string
  /** Tên gọi (chữ cuối của họ tên): lời chào, chữ cái avatar. */
  shortName?: string
  fullName: string
  email?: string
  /** Lớp màu nền + chữ của avatar chữ cái. */
  tone: string
}

/* ---------- Dự án ---------- */

export type ProjectStatus = "active" | "archived"

export type ProjectMember = {
  userId: string
  role: ProjectRole
  discipline?: Discipline
}

export type Project = {
  id: string
  name: string
  key: string
  description?: string
  status: ProjectStatus
  color: string
  members: ProjectMember[]
  /** Người tạo dự án: người duy nhất (cùng Owner/Admin) sửa, xoá thành viên. */
  createdById?: string
  jiraKey?: string
  minutesTemplate: string
}

/* ---------- Cuộc họp ---------- */

/** `live_caption`: extension đọc phụ đề Google Meet, chỉ có ở dữ liệu backend. */
export type SourceType = "in_person" | "meeting_link" | "upload" | "live_caption"
export type Visibility = "project" | "participants" | "private"
export type ParticipantRole = "host" | "secretary" | "presenter" | "approver" | "participant"

/**
 * Giai đoạn hiển thị của cuộc họp, gộp từ `meetings.status`, `processing_jobs`
 * và trạng thái biên bản:
 * - scheduled      → status=scheduled
 * - bot_scheduled  → status=scheduled, có bot_session queued
 * - processing     → status=ended, processing_jobs đang chạy
 * - failed         → processing_jobs failed
 * - draft          → biên bản nháp của thư ký, chưa gửi duyệt
 * - awaiting_minutes → người khác đã ghi âm; mình chưa có biên bản nào xem được
 * - pending_review → biên bản đã gửi, chờ duyệt
 * - completed      → biên bản đã duyệt
 */
export type MeetingPhase =
  | "scheduled"
  | "bot_scheduled"
  | "processing"
  | "failed"
  | "draft"
  | "awaiting_minutes"
  | "pending_review"
  | "completed"

export type MinutesStatus = "draft" | "pending_approval" | "approved"

export type Participant = { userId: string; role: ParticipantRole }

export type Meeting = {
  id: string
  title: string
  /** null = ghi âm cá nhân, không thuộc dự án. */
  projectId: string | null
  date: string
  time: string
  durationMin: number
  sourceType: SourceType
  visibility: Visibility
  phase: MeetingPhase
  participants: Participant[]
  createdById: string
  /** Người duyệt biên bản và đề xuất AI được chọn cho cuộc họp (trống: PM dự án). */
  approverId?: string
  /** Backend cho biết người đang xem duyệt được biên bản, đề xuất AI của cuộc họp. */
  canApprove?: boolean
  minutesStatus?: MinutesStatus
  error?: string
  /** `label` thay cho "bước · %" khi không có tiến trình thật, ví dụ cuộc họp đang diễn ra. */
  processing?: { step: 0 | 1 | 2; pct: number; source: string; label?: string }
  /** Lấy từ backend: danh sách đã được lọc theo quyền ở server. */
  serverChecked?: boolean
}

export type AgendaItem = { title: string; plannedMinutes: number }

/* ---------- Transcript, ghi chú ---------- */

export type IdentityStatus = "unknown" | "suggested" | "confirmed"

export type TranscriptSegment = {
  /** userId nếu đã xác nhận, ngược lại là nhãn "Người nói 6". */
  speaker: string
  identityStatus: IdentityStatus
  /** Độ giống vân giọng (0–1) khi tên được gợi ý theo giọng đã đăng ký. */
  identityScore?: number
  at: string
  text: string
  /** Lời máy nghe ban đầu, chỉ có ở dòng AI đã sửa lỗi nghe. */
  machineText?: string
  tag?: "idea" | "task" | "decision" | "unclear"
  /** Nhãn người nói gốc ở backend, dùng khi gắn tên. */
  rawLabel?: string
  /** Ngôn ngữ STT nhận diện cho đoạn (ISO 639-1), chỉ có ở dữ liệu backend. */
  language?: string
  /** Có dấu hiệu nói chồng: lời người kia có thể bị thiếu, nên nghe lại. */
  overlapping?: boolean
}

export type NoteType = "info" | "decision" | "action" | "question" | "idea" | "clarify" | "mark"

export type Note = {
  id: string
  type: NoteType
  at: string
  authorId: string
  visibility: "shared" | "private"
  body: string
  /** Chủ sở hữu cho phép đưa ghi chú cá nhân vào biên bản chung (§6.7). */
  allowInMinutes?: boolean
}

/* ---------- Công việc ---------- */

export type TaskStatus = "todo" | "in_progress" | "blocked" | "done"
export type Priority = "high" | "medium" | "low"

export type TaskComment = { authorId: string; body: string; at: string }

export type ExternalLink = {
  provider: "trello" | "telegram"
  status: "synced" | "failed" | "skipped"
  url?: string
  error?: string
}

export type ActionItem = {
  id: string
  title: string
  projectId: string
  meetingId: string
  assigneeId: string | null
  deadline: string | null
  status: TaskStatus
  priority: Priority
  blockedReason?: string
  /** Task phải xong trước (task_dependencies). */
  dependsOnId?: string
  citation?: { quote: string; at: string }
  /** Đặt khi dữ liệu nguồn đổi sau lúc duyệt, ví dụ người nói bị gắn lại (§6.5). */
  needsReviewReason?: "speaker_changed"
  externalKey?: string
  /** Kết quả đẩy ra công cụ ngoài sau khi duyệt (Trello, Telegram). */
  externalLinks?: ExternalLink[]
  comments: TaskComment[]
  files: string[]
  /** Lấy từ backend: đã được lọc theo quyền ở server. */
  serverChecked?: boolean
}

export type ReviewStatus = "pending" | "needs_clarification" | "approved" | "rejected" | "merged"
export type Confidence = "high" | "medium" | "low"

export type ReviewItem = {
  id: string
  meetingId: string
  status: ReviewStatus
  title: string
  proposerId: string
  assigneeId: string | null
  /** Người duyệt task sinh ra từ đề xuất; trống thì là người bấm Duyệt. */
  approverId?: string | null
  deadline: string | null
  /** Câu gốc của deadline, giữ nguyên để đối chiếu (§6.9). */
  deadlineRawText?: string
  priority: Priority
  confidence: Confidence
  /** Trường còn thiếu hoặc mơ hồ, hiển thị để PM bổ sung. */
  missing?: string
  /** Gợi ý trùng với một đề xuất khác; hệ thống không tự gộp. */
  possibleDuplicate?: boolean
  source: { speaker: string; at: string; quote: string }
}

/* ---------- Cảnh báo (risk_flags) ---------- */

export type RiskType =
  | "overdue"
  | "blocked"
  | "unassigned"
  | "blocked_dependency"
  | "deadline_conflict"

export type RiskFlag = {
  key: string
  type: RiskType
  title: string
  projectId?: string
  userId?: string | null
  taskId?: string
  deadline?: string | null
  reason?: string
}
