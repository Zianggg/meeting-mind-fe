export type NotebookEntry = {
  id: string
  title: string
  type: "Biên bản" | "Ghi chú" | "Tài liệu"
  projectId: string
  meetingId: string
  date: string
}

export const notebook: NotebookEntry[] = [
  { id: "nb-1", title: "Chốt dùng OAuth", type: "Ghi chú", projectId: "mob", meetingId: "m-9", date: "2026-10-05" },
  { id: "nb-2", title: "Khách muốn thêm đăng nhập Google", type: "Ghi chú", projectId: "mob", meetingId: "m-11", date: "2026-10-01" },
  { id: "nb-3", title: "Đặc tả API đăng nhập.pdf", type: "Tài liệu", projectId: "mob", meetingId: "m-9", date: "2026-10-05" },
  { id: "nb-4", title: "Biên bản Daily standup", type: "Biên bản", projectId: "web", meetingId: "m-12", date: "2026-10-08" },
  { id: "nb-5", title: "Biên bản Daily standup", type: "Biên bản", projectId: "shop", meetingId: "m-29", date: "2026-10-08" },
  { id: "nb-6", title: "Biên bản Kiến trúc pipeline dữ liệu", type: "Biên bản", projectId: "data", meetingId: "m-14", date: "2026-10-02" },
  { id: "nb-7", title: "Ngân hàng yêu cầu IP whitelist", type: "Ghi chú", projectId: "pay", meetingId: "m-10", date: "2026-10-03" },
]

export type Citation = { label: string; meetingId: string; at?: string }

export type CannedAnswer = {
  question: string
  /** Văn bản trả lời; `**chữ**` hiển thị đậm. */
  answer: string
  list?: string[]
  citations: Citation[]
}

/**
 * Câu trả lời mẫu cho Hỏi đáp AI. Khi hiển thị, nguồn mà người hỏi không có quyền
 * xem sẽ bị loại trước; còn lại không nguồn nào thì trả "chưa đủ thông tin" (§6.12).
 */
export const cannedAnswers: CannedAnswer[] = [
  {
    question: "Cuộc họp trước thống nhất gì về đăng nhập?",
    answer: "Đã thống nhất **dùng OAuth** cho đăng nhập. Khách hàng sẽ gửi thông tin OAuth sau.",
    citations: [
      { label: "Sprint review 05/10 · My", meetingId: "m-9", at: "00:23:10" },
      { label: "Sprint review 05/10 · Khách mời", meetingId: "m-9", at: "00:24:05" },
    ],
  },
  {
    question: "Vì sao task API đăng nhập bị hoãn?",
    answer: "Task **API đăng nhập** (Nam) đang Blocked: **chờ thông tin OAuth từ khách**.",
    citations: [{ label: "Sprint review 05/10 · Khách mời", meetingId: "m-9", at: "00:24:05" }],
  },
  {
    question: "Khách hàng yêu cầu gì ở buổi 01/10?",
    answer: "Khách nêu 2 yêu cầu:",
    list: ["Thêm đăng nhập bằng Google.", "Có bản demo luồng đăng nhập."],
    citations: [
      { label: "Họp khách hàng 01/10 · Khách mời", meetingId: "m-11", at: "00:31:20" },
      { label: "Họp khách hàng 01/10 · My", meetingId: "m-11", at: "00:44:05" },
    ],
  },
  {
    question: "Ngân hàng yêu cầu gì khi đối soát?",
    answer: "Ngân hàng yêu cầu **IP whitelist** trước khi mở kết nối callback.",
    citations: [{ label: "Retro Sprint 7 03/10 · Ghi chú của Tuấn", meetingId: "m-10" }],
  },
  {
    question: "Pipeline dữ liệu chọn kiến trúc nào?",
    answer: "Nhóm chọn **đẩy sự kiện qua hàng đợi** rồi chuẩn hóa schema trước khi ghi kho.",
    citations: [{ label: "Kiến trúc pipeline dữ liệu 02/10 · Thảo", meetingId: "m-14", at: "00:18:20" }],
  },
  {
    question: "Ngân sách AI mỗi giờ họp là bao nhiêu?",
    answer: "",
    citations: [],
  },
]

export const INSUFFICIENT = "Chưa đủ thông tin trong các cuộc họp bạn có quyền xem."
