import { RadioTower, ShieldUser, Zap, type LucideIcon } from "lucide-react"

import { people, type Person } from "@/lib/data/people"

export type Priority = "high" | "medium" | "low"

export const priorityMeta: Record<
  Priority,
  {
    label: string
    badge: "danger" | "secondary" | "neutral"
    tile: "danger" | "info" | "soft"
    accent: string
  }
> = {
  high: {
    label: "Ưu tiên Cao",
    badge: "danger",
    tile: "danger",
    accent: "from-destructive via-primary-container to-primary",
  },
  medium: {
    label: "Ưu tiên Trung bình",
    badge: "secondary",
    tile: "info",
    accent: "from-tertiary to-brand",
  },
  low: {
    label: "Ưu tiên Thấp",
    badge: "neutral",
    tile: "soft",
    accent: "from-surface-high to-surface-highest",
  },
}

export type Proposal = {
  id: string
  priority: Priority
  icon: LucideIcon
  confidence: number
  source: string
  title: string
  assignee: Person
  deadline: { label: string; urgent?: boolean }
  quote: {
    speaker: string
    role?: string
    timestamp: string
    text: string
  }
  tags: string[]
  skipLabel: string
}

export const proposals: Proposal[] = [
  {
    id: "p-saml-sso",
    priority: "high",
    icon: Zap,
    confidence: 98.6,
    source: "Họp Sprint Review Q3 & Kế hoạch AI V2.4 (Hôm nay 09:30)",
    title: "Hoàn thiện tài liệu API SAML SSO",
    assignee: people.dangTuan,
    deadline: { label: "17:00 hôm nay", urgent: true },
    quote: {
      speaker: "Trần Nam",
      role: "Lead Architect",
      timestamp: "00:42:15",
      text: "Tôi sẽ bổ sung spec SAML SSO vào tài liệu API trước 17:00 hôm nay để kịp gửi đội Security Audit kiểm duyệt.",
    },
    tags: ["SAML", "Security-v2"],
    skipLabel: "Bỏ qua đề xuất",
  },
  {
    id: "p-mic-402",
    priority: "medium",
    icon: RadioTower,
    confidence: 95.2,
    source: "Họp Kiến trúc: Chuyển đổi Database Vector Qdrant (26/10)",
    title: "Khắc phục lỗi trễ mic bàn tròn trong phòng họp 402",
    assignee: people.itTeam,
    deadline: { label: "28/10" },
    quote: {
      speaker: "IT Lead",
      timestamp: "00:18:40",
      text: "Cần cấu hình lại DSP soundcraft trong phòng 402 đầu tuần tới vì echo khá nặng trong buổi review hôm qua.",
    },
    tags: ["Facility", "Hardware"],
    skipLabel: "Bỏ qua",
  },
  {
    id: "p-nda-acme",
    priority: "low",
    icon: ShieldUser,
    confidence: 92.0,
    source: "Phỏng vấn Người dùng: Nghiên cứu UX Audio Editor (Sáng nay)",
    title: "Gửi biên bản thỏa thuận bảo mật NDA cho đối tác Acme Corp",
    assignee: people.leKhanh,
    deadline: { label: "29/10" },
    quote: {
      speaker: "Lê Khánh",
      role: "Legal & Partnership",
      timestamp: "00:31:02",
      text: "Tôi đã chuẩn bị bản NDA song ngữ, sẽ gửi đại diện đối tác Acme Corp trước 29/10 để bắt đầu thử nghiệm.",
    },
    tags: ["Legal", "AcmeCorp"],
    skipLabel: "Bỏ qua",
  },
]

export type ColumnId = "todo" | "in_progress" | "done"

export type BoardTask = {
  id: string
  column: ColumnId
  code: string
  title: string
  tag: { label: string; tone: "danger" | "secondary" | "neutral" }
  assignee?: Person
  /** Dòng phụ bên phải: hạn, sprint, thời điểm cập nhật… */
  meta?: { kind: "deadline" | "sprint" | "updated" | "mono"; label: string; overdue?: boolean }
  progress?: { label: string; value: number }
  /** Nguồn trích từ cuộc họp (task sinh ra từ đề xuất AI đã duyệt). */
  source?: string
  verified?: { label: string; note: string }
}

export const boardColumns: {
  id: ColumnId
  title: string
  total: number
  dot: string
  countClass: string
}[] = [
  {
    id: "todo",
    title: "Cần làm",
    total: 8,
    dot: "bg-outline",
    countClass: "bg-surface-container text-on-surface-variant",
  },
  {
    id: "in_progress",
    title: "Đang thực hiện",
    total: 5,
    dot: "bg-tertiary",
    countClass: "bg-tertiary text-foreground",
  },
  {
    id: "done",
    title: "Đã hoàn thành",
    total: 14,
    dot: "bg-primary",
    countClass: "bg-surface-container text-on-surface-variant",
  },
]

export const boardTasks: BoardTask[] = [
  {
    id: "SEC-104",
    column: "todo",
    code: "SEC-104",
    title: "Mã hóa KMS tầng database",
    tag: { label: "SOC2", tone: "danger" },
    assignee: people.tranNam,
    meta: { kind: "deadline", label: "Hạn: 15/10", overdue: true },
  },
  {
    id: "UI-89",
    column: "todo",
    code: "UI-89",
    title: "Cập nhật icon soundwave v2.4",
    tag: { label: "Design UI", tone: "secondary" },
    assignee: people.myHoang,
    meta: { kind: "mono", label: "Meeting Mind AI" },
  },
  {
    id: "ENG-412",
    column: "in_progress",
    code: "ENG-412",
    title: "Tích hợp mô hình Whisper v3 tiếng Việt",
    tag: { label: "AI Core", tone: "secondary" },
    assignee: people.tranNam,
    progress: { label: "Tiến độ huấn luyện", value: 70 },
    meta: { kind: "sprint", label: "Sprint 23" },
  },
  {
    id: "SEC-99",
    column: "in_progress",
    code: "SEC-99",
    title: "Soạn thảo chính sách Zero-Trust RBAC",
    tag: { label: "Security", tone: "secondary" },
    assignee: people.myHoang,
    meta: { kind: "updated", label: "Hôm qua" },
  },
  {
    id: "ARCH-37",
    column: "done",
    code: "ARCH-37",
    title: "Kiểm thử load test cluster Qdrant 500k vectors",
    tag: { label: "Arch Passed", tone: "neutral" },
    assignee: people.myHoang,
    verified: { label: "Đã nghiệm thu", note: "Latency: 12ms" },
  },
]
