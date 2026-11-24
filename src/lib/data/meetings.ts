import type { Meeting, MeetingPhase, SourceType } from "@/lib/data/types"

const localIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`

/**
 * Ngày "hôm nay" theo giờ máy người dùng; `loadWorkspace` (live.ts) đặt lại mỗi
 * lần nạp dữ liệu, để trang mở qua nửa đêm vẫn tính đúng "hôm nay".
 */
export let TODAY = localIso(new Date())

export function setToday(iso: string) {
  TODAY = iso
}

export const sourceLabel: Record<SourceType, string> = {
  in_person: "Ghi trực tiếp",
  meeting_link: "Bot Google Meet",
  upload: "Nhập bản ghi",
  live_caption: "Extension phụ đề",
}

export const phaseMeta: Record<MeetingPhase, { label: string; tone: "info" | "ai" | "bad" | "warn" | "ok" }> = {
  scheduled: { label: "Sắp tới", tone: "info" },
  bot_scheduled: { label: "Bot đã lên lịch", tone: "info" },
  processing: { label: "Đang xử lý", tone: "ai" },
  failed: { label: "Lỗi", tone: "bad" },
  draft: { label: "Chưa gửi duyệt", tone: "info" },
  awaiting_minutes: { label: "Chờ biên bản", tone: "info" },
  pending_review: { label: "Chờ duyệt", tone: "warn" },
  completed: { label: "Đã hoàn tất", tone: "ok" },
}

/**
 * Cuộc họp đã lên lịch mà quá giờ kết thúc vẫn chưa ai ghi âm / bot chưa vào: không
 * còn là "Sắp tới". Không có giờ kết thúc thì cho 60 phút kể từ giờ bắt đầu.
 */
export function isPastDue(m: Pick<Meeting, "phase" | "date" | "time" | "durationMin">, now = new Date()) {
  if (m.phase !== "scheduled" && m.phase !== "bot_scheduled") return false
  const start = new Date(`${m.date}T${m.time || "00:00"}:00`).getTime()
  if (Number.isNaN(start)) return false
  return start + (m.durationMin > 0 ? m.durationMin : 60) * 60_000 < now.getTime()
}

export const pastDueMeta = { label: "Quá giờ", tone: "warn" as const }

export const participantRoleLabel = {
  host: "Chủ trì",
  secretary: "Thư ký",
  presenter: "Trình bày",
  approver: "Phê duyệt",
  participant: "Tham dự",
} as const

export const processingSteps = ["Tải lên", "Chuyển giọng nói", "Phân tích"] as const

/** Giới hạn độ dài file tải lên (ARCHITECTURE: chốt trong đặc tả kỹ thuật). */
export const MAX_UPLOAD_MINUTES = 180
