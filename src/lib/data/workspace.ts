import type { WorkspaceRole } from "@/lib/data/types"

/** Thành viên workspace (workspace_members). PM là vai trò trong project, không ở đây. */
export type WorkspaceMember = {
  userId: string
  role: WorkspaceRole | "GUEST"
  status: "active" | "invited" | "disabled"
}

export const workspaceMembers: WorkspaceMember[] = [
  { userId: "admin", role: "OWNER", status: "active" },
  { userId: "my", role: "MEMBER", status: "active" },
  { userId: "hung", role: "MEMBER", status: "active" },
  { userId: "thao", role: "MEMBER", status: "active" },
  { userId: "nam", role: "MEMBER", status: "active" },
  { userId: "lan", role: "MEMBER", status: "active" },
  { userId: "tuan", role: "MEMBER", status: "active" },
  { userId: "phuc", role: "MEMBER", status: "invited" },
  { userId: "ha", role: "MEMBER", status: "active" },
  { userId: "guest", role: "GUEST", status: "active" },
]

export const workspaceRoleMeta: Record<WorkspaceMember["role"], { label: string; tone: "ai" | "info" | "default" | "warn" }> = {
  OWNER: { label: "Owner", tone: "ai" },
  ADMIN: { label: "Admin", tone: "ai" },
  MEMBER: { label: "Member", tone: "info" },
  VIEWER: { label: "Viewer", tone: "default" },
  GUEST: { label: "Khách mời", tone: "warn" },
}

export type VoiceSampleStatus = "pending" | "confirmed" | "rejected"

export type VoiceSample = {
  id: string
  userId: string
  recordedAt: string
  length: string
  consent: boolean
  quality: "Tốt" | "Nhiễu" | "Quá ngắn"
  status: VoiceSampleStatus
}

export const seedVoiceSamples: VoiceSample[] = [
  { id: "v-1", userId: "nam", recordedAt: "2026-10-07", length: "0:42", consent: true, quality: "Tốt", status: "pending" },
  { id: "v-2", userId: "lan", recordedAt: "2026-10-07", length: "0:38", consent: true, quality: "Tốt", status: "pending" },
  { id: "v-3", userId: "phuc", recordedAt: "2026-10-06", length: "0:21", consent: true, quality: "Nhiễu", status: "pending" },
  { id: "v-4", userId: "my", recordedAt: "2026-10-02", length: "0:45", consent: true, quality: "Tốt", status: "confirmed" },
  { id: "v-5", userId: "tuan", recordedAt: "2026-10-01", length: "0:12", consent: true, quality: "Quá ngắn", status: "rejected" },
]

export const voiceStatusMeta: Record<VoiceSampleStatus, { label: string; tone: "warn" | "ok" | "bad" }> = {
  pending: { label: "Chờ xác nhận", tone: "warn" },
  confirmed: { label: "Đã xác nhận", tone: "ok" },
  rejected: { label: "Từ chối", tone: "bad" },
}

export type AuditEntry = { at: string; actorId: string; action: string; target: string }

export const auditActions = [
  "Cấp quyền",
  "Gắn người nói",
  "Sửa biên bản",
  "Duyệt task",
  "Đổi phân công",
  "Kết nối tích hợp",
  "Đồng bộ lỗi",
  "Đổi thời hạn lưu",
  "Xác nhận mẫu giọng",
]

export const seedAudit: AuditEntry[] = [
  { at: "08/10 10:41", actorId: "my", action: "Sửa biên bản", target: "Sprint review 05/10 · v3" },
  { at: "08/10 09:12", actorId: "admin", action: "Cấp quyền", target: "Phúc → Member · Web bán hàng" },
  { at: "07/10 16:30", actorId: "my", action: "Gắn người nói", target: "Người nói 5 → Khách mời" },
  { at: "06/10 15:20", actorId: "admin", action: "Kết nối tích hợp", target: "Google Meet" },
  { at: "06/10 10:02", actorId: "system", action: "Đồng bộ lỗi", target: "Chuẩn hóa schema sự kiện → Jira" },
  { at: "04/10 09:00", actorId: "admin", action: "Đổi thời hạn lưu", target: "Audio: 180 ngày" },
]

export const minutesTemplateSections: { name: string; sections: string[]; usedBy: number }[] = [
  {
    name: "Họp tiến độ",
    sections: ["Mục tiêu", "Người tham dự", "Nội dung theo agenda", "Quyết định", "Task", "Vấn đề còn mở", "Bước tiếp theo"],
    usedBy: 3,
  },
  {
    name: "Lập kế hoạch",
    sections: ["Mục tiêu sprint", "Phạm vi", "Ước lượng & phân công", "Rủi ro", "Quyết định", "Task"],
    usedBy: 1,
  },
  {
    name: "Họp khách hàng",
    sections: ["Thông tin khách", "Yêu cầu", "Cam kết", "Quyết định", "Task", "Câu hỏi chờ phản hồi"],
    usedBy: 0,
  },
  {
    name: "Tổng kết",
    sections: ["Kết quả đạt được", "Điều làm tốt", "Điều cần cải thiện", "Bài học", "Task cải tiến"],
    usedBy: 1,
  },
]

export type Integration = {
  id: string
  name: string
  letter: string
  color: string
  status: "connected" | "error" | "disconnected"
  statusLabel: string
  /** Giai đoạn triển khai theo ARCHITECTURE.md §8. */
  phase: "Tiếp theo" | "Nâng cao"
}

export const integrations: Integration[] = [
  { id: "google_calendar", name: "Google Calendar", letter: "G", color: "#4285F4", status: "connected", statusLabel: "Đã kết nối", phase: "Tiếp theo" },
  { id: "google_meet", name: "Google Meet", letter: "M", color: "#00897B", status: "connected", statusLabel: "Đã kết nối", phase: "Tiếp theo" },
  { id: "jira", name: "Jira", letter: "J", color: "#2684FF", status: "error", statusLabel: "1 lỗi mapping", phase: "Tiếp theo" },
  { id: "slack", name: "Slack", letter: "S", color: "#611F69", status: "disconnected", statusLabel: "Chưa kết nối", phase: "Nâng cao" },
  { id: "telegram", name: "Telegram", letter: "T", color: "#29A9EB", status: "disconnected", statusLabel: "Chưa kết nối", phase: "Nâng cao" },
  { id: "google_docs", name: "Google Docs", letter: "D", color: "#4285F4", status: "disconnected", statusLabel: "Chưa kết nối", phase: "Nâng cao" },
]

export type SyncRecord = {
  taskTitle: string
  projectId: string
  externalKey: string | null
  attempts: number
  status: "synced" | "failed"
  error?: string
}

export const syncHistory: SyncRecord[] = [
  { taskTitle: "API đăng nhập", projectId: "mob", externalKey: "MOB-105", attempts: 1, status: "synced" },
  { taskTitle: "Cập nhật tài liệu API", projectId: "mob", externalKey: "MOB-102", attempts: 2, status: "synced" },
  { taskTitle: "Cấu hình CI cho nhánh release", projectId: "mob", externalKey: "MOB-101", attempts: 1, status: "synced" },
  { taskTitle: "Màn hình đăng ký tài khoản", projectId: "web", externalKey: "WEB-58", attempts: 1, status: "synced" },
  {
    taskTitle: "Chuẩn hóa schema sự kiện",
    projectId: "data",
    externalKey: null,
    attempts: 3,
    status: "failed",
    error: "Chưa map người thực hiện",
  },
]

export const storageUsage = [
  { label: "Audio", pct: 62, color: "var(--primary)" },
  { label: "Tài liệu", pct: 18, color: "var(--ai)" },
  { label: "Transcript", pct: 6, color: "var(--ok)" },
]
