import { people, type Person } from "@/lib/data/people"

export type TranscriptSegment = {
  id: string
  time: string
  /** null = chưa xác định danh tính người nói. */
  speaker: Person | null
  speakerLabel?: string
  role?: string
  text: string
  live?: boolean
}

export type NoteTag = {
  id: string
  label: string
  className: string
  activeClassName: string
}

export type DraftTask = {
  id: string
  title: string
  time: string
  assignee: string | null
  deadline: string | null
}

export const recordingDevices = [
  { id: "shure", label: "Micro phòng họp Shure Stem Wall (Chính)" },
  { id: "laptop", label: "Micro laptop — MacBook Pro" },
  { id: "phone", label: "Điện thoại — MeetingMind iOS" },
]

/** Người trong danh sách tham dự — chỉ những người này được chọn khi gắn tên người nói. */
export const participants: Person[] = [
  people.minhHoang,
  people.lanPham,
  people.tranNam,
  people.namNguyen,
  people.anNguyen,
]

export const transcript: TranscriptSegment[] = [
  {
    id: "s1",
    time: "00:02:15",
    speaker: people.minhHoang,
    role: "Product Lead",
    text: "Chúng ta cần chốt API OAuth2 SAML SSO trước thứ Sáu để kịp tích hợp vào bản build Sprint 23. Bên đối tác ngân hàng yêu cầu hỗ trợ thêm chứng chỉ kép. Nam chuẩn bị xong tài liệu đặc tả kỹ thuật chưa?",
  },
  {
    id: "s2",
    time: "00:08:40",
    speaker: null,
    speakerLabel: "Speaker 2",
    text: "Phần database Qdrant vector đã migrate được 80%. Còn cluster dự phòng cần test tải benchmark lại vào ngày mai. Nếu thông lượng trên 1200 QPS ổn định thì mới sẵn sàng chuyển sang môi trường Production.",
  },
  {
    id: "s3",
    time: "00:15:20",
    speaker: people.lanPham,
    role: "QA Lead",
    text: "Về kiểm thử tải, team QA sẽ chạy benchmark vào chiều mai nếu DevOps dựng xong môi trường staging độc lập. Mình muốn chắc chắn là latency p99 vẫn dưới 250ms khi có 50 cuộc họp song song.",
  },
  {
    id: "s4",
    time: "00:24:12",
    speaker: people.minhHoang,
    text: "Nhất trí. Vậy Nam sẽ nhận task viết API spec trước thứ Sáu, còn team DevOps...",
    live: true,
  },
]

export const noteTags: NoteTag[] = [
  {
    id: "decision",
    label: "#Quyết định",
    className: "border-tertiary/40 bg-brand-soft/60 text-primary",
    activeClassName: "border-primary bg-primary text-primary-foreground",
  },
  {
    id: "issue",
    label: "#Vấn đề mở",
    className: "border-warning-border bg-warning-container text-warning",
    activeClassName: "border-warning-strong bg-warning-strong text-primary-foreground",
  },
  {
    id: "idea",
    label: "#Ý tưởng",
    className: "border-success-border bg-success-container text-success",
    activeClassName: "border-success bg-success text-primary-foreground",
  },
  {
    id: "info",
    label: "#Thông tin",
    className: "border-border bg-surface-low text-on-surface-variant",
    activeClassName: "border-on-surface-variant bg-on-surface-variant text-primary-foreground",
  },
]

/** Task nháp do AI gợi ý từ phát biểu — luôn chờ người dùng duyệt. */
export const aiDraftTasks: DraftTask[] = [
  {
    id: "d1",
    title: "Hoàn thiện tài liệu spec API SAML SSO",
    time: "00:02:15",
    assignee: "Nam Nguyen",
    deadline: "Thứ Sáu 17:00",
  },
  {
    id: "d2",
    title: "Setup môi trường Staging chạy Benchmark Qdrant",
    time: "00:15:20",
    assignee: null,
    deadline: "Chiều mai 14:00",
  },
]

/** Task nháp do người dùng tự ghi lại trong lúc họp. */
export const myDraftTasks: DraftTask[] = [
  {
    id: "m1",
    title: "Gửi đối tác ngân hàng danh sách chứng chỉ kép cần hỗ trợ",
    time: "00:03:05",
    assignee: "Minh Hoàng",
    deadline: null,
  },
  {
    id: "m2",
    title: "Chốt kịch bản 50 cuộc họp song song cho bài test tải",
    time: "00:16:10",
    assignee: "Lan Phạm",
    deadline: "Chiều mai",
  },
]

export const agenda = [
  { id: "a1", title: "Chốt phạm vi API OAuth2 & SAML SSO", done: true },
  { id: "a2", title: "Tiến độ migrate Qdrant & benchmark tải", done: true },
  { id: "a3", title: "Kế hoạch kiểm thử tải của QA", done: false },
  { id: "a4", title: "Phân công & deadline Sprint 23", done: false },
]
