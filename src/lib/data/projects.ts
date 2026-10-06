import {
  AudioWaveform,
  BrainCog,
  Database,
  MonitorSpeaker,
  PencilRuler,
  Rocket,
  ShieldCheck,
  Smartphone,
  type LucideIcon,
} from "lucide-react"

import { people, type Person } from "@/lib/data/people"

export type ProjectCategory = "tech" | "ops" | "product"

export const projectCategories: { value: ProjectCategory | "all"; label: string }[] = [
  { value: "all", label: "Tất cả dự án" },
  { value: "tech", label: "Công nghệ & AI" },
  { value: "ops", label: "Vận hành & Tuân thủ" },
  { value: "product", label: "Sản phẩm" },
]

export type Project = {
  id: string
  name: string
  category: ProjectCategory
  icon: LucideIcon
  atRisk?: boolean
  status: { label: string; tone: "secondary" | "soft" | "danger" | "neutral" }
  repo: string
  description: string
  meetings: number
  members: number
  tasks: { label: string; urgent?: boolean }
  progress: { label: string; value: number }
  activity: string
  team: Person[]
  extraMembers: number
}

export const projects: Project[] = [
  {
    id: "core-platform",
    name: "Core Platform & AI Engine",
    category: "tech",
    icon: BrainCog,
    status: { label: "Ưu tiên cao • Sprint 22", tone: "secondary" },
    repo: "ai-workspace-core",
    description:
      "Nâng cấp mô hình bóc tách hội thoại Whisper tiếng Việt và tối ưu hóa hệ thống RAG Qdrant tìm kiếm đa ngữ cảnh.",
    meetings: 24,
    members: 12,
    tasks: { label: "48 task trích xuất" },
    progress: { label: "Tiến độ Sprint 22", value: 78 },
    activity: "Cuộc họp Sprint Review vừa diễn ra hôm nay 09:30",
    team: [people.myHoang, people.tranNam, people.nguyenLan],
    extraMembers: 5,
  },
  {
    id: "mobile-app",
    name: "Mobile App iOS & Android v2.0",
    category: "tech",
    icon: Smartphone,
    status: { label: "Đang triển khai", tone: "soft" },
    repo: "mobile-client-v2",
    description:
      "Xây dựng ứng dụng di động hỗ trợ ghi âm trực tiếp nền (background recording) và đồng bộ tức thời với web khi có mạng trở lại.",
    meetings: 18,
    members: 8,
    tasks: { label: "32 task trích xuất" },
    progress: { label: "Tiến độ phát triển", value: 65 },
    activity: "Cập nhật tài liệu UI kit hôm qua",
    team: [people.dangTuan, people.leKhanh],
    extraMembers: 4,
  },
  {
    id: "soc2-compliance",
    name: "Bảo mật SOC2 Type II & Compliance",
    category: "ops",
    icon: ShieldCheck,
    atRisk: true,
    status: { label: "Có rủi ro hạn chót", tone: "danger" },
    repo: "audit-compliance-vault",
    description:
      "Chuẩn bị hồ sơ kiểm toán, hoàn thiện mã hóa KMS cơ sở dữ liệu và ban hành chính sách phân quyền RBAC Zero-Trust.",
    meetings: 14,
    members: 6,
    tasks: { label: "2 task cần duyệt gấp", urgent: true },
    progress: { label: "Tiến độ kiểm toán", value: 50 },
    activity: "Họp bàn giao hồ sơ bảo mật 26/10",
    team: [people.tranNam, people.myHoang, people.linhLe],
    extraMembers: 0,
  },
  {
    id: "ux-audio-editor",
    name: "Nghiên cứu Thị trường & UX Audio Editor",
    category: "product",
    icon: PencilRuler,
    status: { label: "Khám phá", tone: "neutral" },
    repo: "ux-audio-research",
    description:
      "Khảo sát nhu cầu người dùng doanh nghiệp về tính năng chỉnh sửa biên bản bằng giọng nói và xuất báo cáo tự động.",
    meetings: 8,
    members: 5,
    tasks: { label: "15 task" },
    progress: { label: "Tiến độ khảo sát", value: 35 },
    activity: "Phỏng vấn người dùng vòng 2 vừa hoàn thành",
    team: [people.leKhanh, people.myHoang],
    extraMembers: 0,
  },
  {
    id: "rag-pipeline",
    name: "Hạ tầng AI RAG & Vector Pipeline",
    category: "tech",
    icon: Database,
    status: { label: "Đang triển khai", tone: "soft" },
    repo: "rag-vector-pipeline",
    description:
      "Chuẩn hóa pipeline embedding cho transcript tiếng Việt, đồng bộ chỉ mục pgvector và lọc quyền trước khi truy xuất.",
    meetings: 16,
    members: 9,
    tasks: { label: "27 task trích xuất" },
    progress: { label: "Tiến độ Sprint 23", value: 58 },
    activity: "Daily Standup đang ghi âm trực tiếp",
    team: [people.tranNam, people.nguyenLan, people.myHoang],
    extraMembers: 3,
  },
  {
    id: "speaker-id",
    name: "Speaker ID & Nhận diện giọng nói v2.4",
    category: "tech",
    icon: AudioWaveform,
    status: { label: "Thử nghiệm", tone: "neutral" },
    repo: "speaker-id-v2",
    description:
      "Gợi ý danh tính người nói từ mẫu giọng đăng ký tự nguyện; kết quả luôn chờ người dùng xác nhận trước khi gắn tên.",
    meetings: 9,
    members: 4,
    tasks: { label: "12 task trích xuất" },
    progress: { label: "Tiến độ thử nghiệm", value: 42 },
    activity: "Đã thu thêm 3 mẫu giọng nói tuần này",
    team: [people.leKhanh, people.tranNam],
    extraMembers: 2,
  },
  {
    id: "facility-ops",
    name: "Vận hành Phòng họp & Thiết bị",
    category: "ops",
    icon: MonitorSpeaker,
    status: { label: "Đang triển khai", tone: "soft" },
    repo: "facility-ops",
    description:
      "Chuẩn hóa micro phòng họp, cấu hình DSP và quy trình kiểm tra âm thanh trước mỗi buổi họp trực tiếp.",
    meetings: 6,
    members: 3,
    tasks: { label: "9 task trích xuất" },
    progress: { label: "Tiến độ triển khai", value: 80 },
    activity: "Đề xuất khắc phục trễ mic phòng 402 đang chờ duyệt",
    team: [people.itTeam, people.myHoang],
    extraMembers: 1,
  },
  {
    id: "product-strategy",
    name: "Chiến lược Sản phẩm & Roadmap Q3",
    category: "product",
    icon: Rocket,
    status: { label: "Ưu tiên cao", tone: "secondary" },
    repo: "product-strategy",
    description:
      "Tổng hợp quyết định roadmap Q3, theo dõi cam kết giữa các nhóm và gom đầu việc còn mở vào cuộc họp kế tiếp.",
    meetings: 11,
    members: 7,
    tasks: { label: "21 task trích xuất" },
    progress: { label: "Tiến độ Roadmap Q3", value: 70 },
    activity: "Họp Chiến lược Sản phẩm sáng nay vừa xử lý xong",
    team: [people.myHoang, people.leKhanh, people.nguyenLan],
    extraMembers: 4,
  },
]

export const weeklyActivity = {
  stats: [
    { label: "Cuộc họp đã tổ chức", value: "19 phiên" },
    { label: "Hành động AI tạo tự động", value: "43 tasks" },
    { label: "Thành viên tham gia thảo luận", value: "26 người" },
  ],
  /** Số cuộc họp mỗi ngày trong tuần; cột được nhấn mạnh là ngày cao nhất. */
  meetingsPerDay: [
    { day: "T2", value: 2 },
    { day: "T3", value: 3 },
    { day: "T4", value: 4 },
    { day: "T5", value: 5, peak: true },
    { day: "T6", value: 4 },
    { day: "T7", value: 1 },
  ],
}
