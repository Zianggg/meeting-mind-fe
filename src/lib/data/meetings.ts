import {
  Bot,
  CloudUpload,
  Cpu,
  Gavel,
  Headphones,
  LoaderCircle,
  Mic,
  MicVocal,
  Radio,
  ShieldCheck,
  Users,
  Video,
  type LucideIcon,
} from "lucide-react"

import { people } from "@/lib/data/people"

export type Tag = { label: string; tone: "soft" | "neutral" }

export type MeetingRow = {
  id: string
  title: string
  icon: LucideIcon
  iconTone: "muted" | "info" | "solid"
  tags: Tag[]
  people: string
  isNew?: boolean
  live?: boolean
  projectName: string
  workspace: string
  time: string
  duration: string
  durationIcon?: "clock" | "mic"
  source: { label: string; icon: LucideIcon }
}

export const meetingStats = {
  sessions: { value: 64, delta: "+12% tuần này", progress: 78 },
  minutes: { value: 58, total: 64, progress: 91 },
  actionItems: { value: 142, pending: 18, progress: 62 },
  hours: { value: "46.5h", accuracy: "98.4%", progress: 86 },
}

export const meetingRows: MeetingRow[] = [
  {
    id: "chien-luoc-roadmap-q3",
    title: "Họp Chiến Lược Sản Phẩm & Roadmap Q3",
    icon: Users,
    iconTone: "muted",
    tags: [
      { label: "Product", tone: "soft" },
      { label: "Sprint 24", tone: "neutral" },
    ],
    people: "6 người",
    isNew: true,
    projectName: "Chiến lược Sản phẩm",
    workspace: "Product Workspace",
    time: "Hôm nay, 08:30 - 09:45",
    duration: "75 phút (4.2 MB)",
    source: { label: "Google Meet Bot", icon: Bot },
  },
  {
    id: "kien-truc-vector-db",
    title: "Kiến Trúc Vector DB & Tối Ưu Độ Trễ RAG",
    icon: Cpu,
    iconTone: "info",
    tags: [
      { label: "Engineering", tone: "soft" },
      { label: "Milvus / PgVector", tone: "neutral" },
    ],
    people: "8 người",
    projectName: "Hạ tầng AI RAG",
    workspace: "Core Platform",
    time: "Hôm nay, 10:00 - 11:15",
    duration: "75 phút (92 MB WAV)",
    source: { label: "Audio Upload", icon: CloudUpload },
  },
  {
    id: "bao-mat-soc2",
    title: "Bảo Mật SOC2 & Tuân Thủ Mã Hóa Dữ Liệu",
    icon: ShieldCheck,
    iconTone: "muted",
    tags: [
      { label: "Security", tone: "soft" },
      { label: "Audit", tone: "neutral" },
    ],
    people: "4 người",
    projectName: "MeetingMind Core AI",
    workspace: "Compliance Team",
    time: "Hôm qua, 14:00 - 15:30",
    duration: "90 phút",
    source: { label: "Zoom Bot", icon: Video },
  },
  {
    id: "bao-cao-tuan-20",
    title: "Báo Cáo Tiến Độ Tuần 20 Ban Điều Hành",
    icon: Mic,
    iconTone: "muted",
    tags: [
      { label: "Leadership", tone: "soft" },
      { label: "Meeting Room 402", tone: "neutral" },
    ],
    people: "11 người",
    projectName: "Chiến lược Sản phẩm",
    workspace: "Executive Suite",
    time: "15/05/2024, 09:00 - 10:30",
    duration: "90 phút",
    source: { label: "Mic Phòng Họp", icon: MicVocal },
  },
  {
    id: "daily-standup-rag",
    title: "Daily Standup Squad RAG & Vector Pipeline",
    icon: Radio,
    iconTone: "solid",
    tags: [{ label: "Daily", tone: "soft" }],
    people: "5 người đang nói",
    live: true,
    projectName: "Hạ tầng AI RAG",
    workspace: "Platform Squad",
    time: "Đang diễn ra (18:42 trôi qua)",
    duration: "AI Realtime Stream",
    durationIcon: "mic",
    source: { label: "Meet Bot (Realtime)", icon: Bot },
  },
]

export const MEETING_TOTAL = 64

export const upcomingMeeting = {
  id: "sprint-review-q3",
  title: "Họp Sprint Review Q3 & Kế hoạch AI V2.4",
  startsIn: "Sắp bắt đầu trong 15 phút",
  projectName: "MeetingMind Core",
  platform: "Google Meet",
  time: "Hôm nay · 09:30 - 10:30 (60 phút)",
  participantCount: 6,
  participants: [people.myHoang, people.anNguyen, people.kimHa],
  goal: "Đánh giá Burn-down chart Sprint 22, chốt timeline deploy mô hình Whisper tiếng Việt lên môi trường production.",
}

export type RecentMeeting = {
  id: string
  title: string
  team: string
  duration: string
  when: string
  icon: LucideIcon
  iconTone: "muted" | "soft" | "info"
  processing?: boolean
}

export const recentMeetings: RecentMeeting[] = [
  {
    id: "dieu-hanh-q3",
    title: "Họp Điều hành Quý 3: Tài chính & Tăng trưởng ARR",
    team: "BOD Executive",
    duration: "55 phút",
    when: "Hôm qua, 16:30",
    icon: Headphones,
    iconTone: "muted",
  },
  {
    id: "phong-van-ux-audio",
    title: "Phỏng vấn Người dùng: Nghiên cứu UX Audio Editor",
    team: "Product Research",
    duration: "42 phút",
    when: "Sáng nay, 08:00",
    icon: LoaderCircle,
    iconTone: "soft",
    processing: true,
  },
  {
    id: "chuyen-doi-qdrant",
    title: "Họp Kiến trúc: Chuyển đổi Database Vector Qdrant",
    team: "Engineering",
    duration: "35 phút",
    when: "26/10/2024",
    icon: Gavel,
    iconTone: "info",
  },
]

/** Cuộc họp đang ghi âm trực tiếp (màn chi tiết cuộc họp trong design). */
export const liveMeeting = {
  id: "kien-truc-sprint-23",
  title: "Họp Kiến trúc & Kế hoạch Sprint 23",
  projectName: "MeetingMind Core",
  sprint: "Sprint 23",
}

export type SessionStatus = "recording" | "processing" | "processed"

export type MeetingRef = {
  id: string
  title: string
  projectName: string
  sprint?: string
  status: SessionStatus
  /** Số giây đã ghi (cuộc họp đang ghi âm). */
  elapsed?: number
}

const directory: MeetingRef[] = [
  { ...liveMeeting, status: "recording", elapsed: 24 * 60 + 18 },
  {
    id: upcomingMeeting.id,
    title: upcomingMeeting.title,
    projectName: upcomingMeeting.projectName,
    status: "recording",
    elapsed: 0,
  },
  ...meetingRows.map((row) => ({
    id: row.id,
    title: row.title,
    projectName: row.projectName,
    status: row.live ? ("recording" as const) : ("processed" as const),
    elapsed: row.live ? 18 * 60 + 42 : undefined,
  })),
  ...recentMeetings.map((meeting) => ({
    id: meeting.id,
    title: meeting.title,
    projectName: meeting.team,
    status: meeting.processing ? ("processing" as const) : ("processed" as const),
  })),
]

export const meetingIds = directory.map((meeting) => meeting.id)

export function findMeeting(id: string) {
  return directory.find((meeting) => meeting.id === id)
}
