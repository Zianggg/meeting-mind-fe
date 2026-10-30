import type {
  AgendaItem,
  Meeting,
  MeetingPhase,
  Note,
  Participant,
  SourceType,
  TranscriptSegment,
} from "@/lib/data/types"

/**
 * Ngày "hôm nay": cố định cho bộ dữ liệu demo, đổi sang ngày thật khi nạp dữ
 * liệu backend (`loadWorkspace` trong live.ts). Trang chỉ render sau khi đã biết chế
 * độ nên mọi component đọc đúng giá trị.
 */
export let DEMO_TODAY = "2026-10-08"

export function setToday(iso: string) {
  DEMO_TODAY = iso
}

/** Người đầu tiên là chủ trì, người thứ hai (nếu có) là thư ký. */
function roster(host: string, secretary: string | null, ...rest: string[]): Participant[] {
  return [
    { userId: host, role: "host" },
    ...(secretary ? [{ userId: secretary, role: "secretary" as const }] : []),
    ...rest.map((userId) => ({ userId, role: "participant" as const })),
  ]
}

export const seedMeetings: Meeting[] = [
  {
    id: "m-1",
    title: "Sprint review",
    projectId: "mob",
    date: "2026-10-12",
    time: "09:00",
    durationMin: 60,
    sourceType: "in_person",
    visibility: "project",
    phase: "scheduled",
    participants: roster("my", "lan", "nam", "phuc", "ha", "guest"),
    createdById: "my",
  },
  {
    id: "m-2",
    title: "Họp khách hàng",
    projectId: "mob",
    date: "2026-10-14",
    time: "14:00",
    durationMin: 60,
    sourceType: "meeting_link",
    visibility: "participants",
    phase: "bot_scheduled",
    participants: roster("my", null, "nam", "guest"),
    createdById: "my",
  },
  {
    id: "m-4",
    title: "Lập kế hoạch Sprint 8",
    projectId: "pay",
    date: "2026-10-09",
    time: "14:00",
    durationMin: 90,
    sourceType: "in_person",
    visibility: "project",
    phase: "scheduled",
    participants: roster("my", "thao", "tuan", "nam"),
    createdById: "my",
  },
  {
    id: "m-30",
    title: "Họp nhanh với QA",
    projectId: "mob",
    date: "2026-10-08",
    time: "15:30",
    durationMin: 30,
    sourceType: "in_person",
    visibility: "project",
    phase: "scheduled",
    participants: roster("my", "lan", "nam"),
    createdById: "my",
  },
  {
    id: "m-29",
    title: "Daily standup",
    projectId: "shop",
    date: "2026-10-08",
    time: "08:45",
    durationMin: 12,
    sourceType: "meeting_link",
    visibility: "project",
    phase: "completed",
    minutesStatus: "approved",
    participants: roster("my", null, "phuc", "ha"),
    createdById: "my",
  },
  {
    id: "m-12",
    title: "Daily standup",
    projectId: "web",
    date: "2026-10-08",
    time: "09:15",
    durationMin: 15,
    sourceType: "meeting_link",
    visibility: "project",
    phase: "completed",
    minutesStatus: "approved",
    participants: roster("hung", null, "phuc", "lan", "nam", "my"),
    createdById: "hung",
  },
  {
    id: "m-6",
    title: "Họp lập kế hoạch",
    projectId: "mob",
    date: "2026-10-07",
    time: "15:00",
    durationMin: 90,
    sourceType: "upload",
    visibility: "project",
    phase: "processing",
    processing: { step: 1, pct: 45, source: "MP3 · 90 phút" },
    participants: roster("my", "lan", "nam", "phuc"),
    createdById: "my",
  },
  {
    id: "m-40",
    title: "Ý tưởng tính năng nhắc việc",
    projectId: null,
    date: "2026-10-07",
    time: "21:10",
    durationMin: 8,
    sourceType: "in_person",
    visibility: "private",
    phase: "completed",
    minutesStatus: "approved",
    participants: roster("my", null),
    createdById: "my",
  },
  {
    id: "m-8",
    title: "Họp tổng kết",
    projectId: "mob",
    date: "2026-10-06",
    time: "10:00",
    durationMin: 200,
    sourceType: "upload",
    visibility: "project",
    phase: "failed",
    error: "File 200 phút vượt giới hạn 180 phút",
    participants: roster("my", "lan", "nam", "ha"),
    createdById: "my",
  },
  {
    id: "m-9",
    title: "Sprint review",
    projectId: "mob",
    date: "2026-10-05",
    time: "09:00",
    durationMin: 60,
    sourceType: "in_person",
    visibility: "project",
    phase: "pending_review",
    minutesStatus: "pending_approval",
    participants: roster("my", "lan", "nam", "phuc", "ha", "guest"),
    createdById: "my",
  },
  {
    id: "m-10",
    title: "Retro Sprint 7",
    projectId: "pay",
    date: "2026-10-03",
    time: "16:00",
    durationMin: 50,
    sourceType: "in_person",
    visibility: "project",
    phase: "pending_review",
    minutesStatus: "pending_approval",
    participants: roster("my", "thao", "tuan", "nam"),
    createdById: "my",
  },
  {
    id: "m-14",
    title: "Kiến trúc pipeline dữ liệu",
    projectId: "data",
    date: "2026-10-02",
    time: "14:00",
    durationMin: 75,
    sourceType: "in_person",
    visibility: "project",
    phase: "completed",
    minutesStatus: "approved",
    participants: roster("thao", null, "tuan"),
    createdById: "thao",
  },
  {
    id: "m-11",
    title: "Họp khách hàng",
    projectId: "mob",
    date: "2026-10-01",
    time: "14:00",
    durationMin: 55,
    sourceType: "in_person",
    visibility: "participants",
    phase: "pending_review",
    minutesStatus: "draft",
    participants: roster("my", null, "nam", "guest"),
    createdById: "my",
  },
]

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
  pending_review: { label: "Chờ duyệt", tone: "warn" },
  completed: { label: "Đã hoàn tất", tone: "ok" },
}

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

/* ---------- Nội dung chi tiết ---------- */

export const agendaByMeeting: Record<string, AgendaItem[]> = {
  "m-9": [
    { title: "Rà soát 4 task tồn", plannedMinutes: 10 },
    { title: "API đăng nhập", plannedMinutes: 20 },
    { title: "Kế hoạch kiểm thử", plannedMinutes: 15 },
  ],
}

export const defaultAgenda: AgendaItem[] = [
  { title: "Cập nhật tiến độ", plannedMinutes: 15 },
  { title: "Vướng mắc cần hỗ trợ", plannedMinutes: 10 },
  { title: "Việc tiếp theo", plannedMinutes: 10 },
]

export const documentsByMeeting: Record<string, string[]> = {
  "m-9": ["Đặc tả API đăng nhập.pdf", "Kế hoạch kiểm thử.xlsx"],
  "m-2": ["Đặc tả API đăng nhập.pdf", "Agenda họp khách hàng"],
  "m-11": ["Bản demo luồng đăng nhập"],
}

export const LOGIN_QUOTE =
  "Nam phụ trách API đăng nhập, thứ Sáu gửi bản đầu tiên để Lan kiểm thử."

export const transcriptByMeeting: Record<string, TranscriptSegment[]> = {
  "m-9": [
    {
      speaker: "my",
      identityStatus: "confirmed",
      at: "00:02:10",
      text: "Mở đầu là các task tồn từ tuần trước, Nam cập nhật giúp phần tài liệu API.",
    },
    { speaker: "nam", identityStatus: "confirmed", at: "00:12:10", text: "Hay là mình đổi sang Redis?", tag: "idea" },
    { speaker: "my", identityStatus: "confirmed", at: "00:12:35", text: LOGIN_QUOTE, tag: "task" },
    {
      speaker: "lan",
      identityStatus: "confirmed",
      at: "00:13:02",
      text: "Em cần thêm tài khoản test cho môi trường staging.",
    },
    {
      speaker: "phuc",
      identityStatus: "confirmed",
      at: "00:18:44",
      text: "Màn hình đăng nhập bên FE xong giao diện rồi, chờ API để ghép.",
    },
    {
      speaker: "my",
      identityStatus: "confirmed",
      at: "00:23:10",
      text: "Vậy chốt dùng OAuth cho đăng nhập.",
      tag: "decision",
    },
    { speaker: "Người nói 6", identityStatus: "unknown", at: "00:23:40", text: "[không nghe rõ]", tag: "unclear" },
    {
      speaker: "guest",
      identityStatus: "confirmed",
      at: "00:24:05",
      text: "Thông tin OAuth bên tôi sẽ gửi sau.",
    },
  ],
}

/** Câu thoại chung cho các cuộc họp không có transcript riêng. */
export const genericLines = [
  "Mình bắt đầu với các đầu việc từ buổi trước nhé.",
  "Phần của em đã xong, đang chờ review.",
  "Bên em còn vướng môi trường test, cần hỗ trợ thêm.",
  "Ok, chốt lại các việc tiếp theo và hạn hoàn thành.",
  "Em sẽ cập nhật lên board ngay sau buổi họp.",
]

export const notesByMeeting: Record<string, Note[]> = {
  "m-9": [
    { id: "n-1", type: "decision", at: "00:23:10", authorId: "lan", visibility: "shared", body: "Chốt dùng OAuth" },
    {
      id: "n-2",
      type: "action",
      at: "00:12:35",
      authorId: "my",
      visibility: "shared",
      body: "Nam làm API đăng nhập, thứ Sáu gửi bản đầu",
    },
    {
      id: "n-3",
      type: "question",
      at: "00:13:02",
      authorId: "lan",
      visibility: "private",
      body: "Xin tài khoản staging ở đâu?",
      allowInMinutes: false,
    },
    {
      id: "n-4",
      type: "idea",
      at: "00:12:10",
      authorId: "nam",
      visibility: "private",
      body: "Thử Redis cho session",
      allowInMinutes: false,
    },
    {
      id: "n-5",
      type: "idea",
      at: "00:19:30",
      authorId: "my",
      visibility: "private",
      body: "Cân nhắc tách đăng nhập Google sang sprint sau",
      allowInMinutes: false,
    },
  ],
}
