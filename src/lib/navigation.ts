import {
  BookOpen,
  Folder,
  LayoutDashboard,
  MessagesSquare,
  SlidersHorizontal,
  Sparkles,
  SquareKanban,
  TriangleAlert,
  Users,
  Video,
  type LucideIcon,
} from "lucide-react"

export type NavItem = {
  title: string
  href: string
  icon: LucideIcon
  iconClassName?: string
  badge?: { value: number; tone: "info" | "danger" }
}

export type NavGroup = {
  label: string
  items: NavItem[]
}

/** Cuộc họp đang ghi âm trực tiếp — đích của nút "Ghi âm" nhanh trên sidebar. */
export const LIVE_MEETING_HREF = "/meetings/kien-truc-sprint-23"

export const navGroups: NavGroup[] = [
  {
    label: "Tổng quan",
    items: [
      { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      { title: "Cuộc họp", href: "/meetings", icon: Video },
      { title: "Dự án", href: "/projects", icon: Folder },
    ],
  },
  {
    label: "Duyệt & công việc",
    items: [
      {
        title: "Hàng đợi duyệt AI",
        href: "/review",
        icon: Sparkles,
        badge: { value: 3, tone: "info" },
      },
      { title: "Task Board", href: "/tasks", icon: SquareKanban },
      {
        title: "Cảnh báo rủi ro",
        href: "/risks",
        icon: TriangleAlert,
        iconClassName: "text-destructive",
        badge: { value: 2, tone: "danger" },
      },
    ],
  },
  {
    label: "Tìm kiếm & hỏi đáp",
    items: [
      { title: "Notebook", href: "/notebook", icon: BookOpen },
      { title: "Hỏi đáp AI", href: "/chat", icon: MessagesSquare },
    ],
  },
  {
    label: "Cài đặt",
    items: [
      { title: "Thành viên & Quyền", href: "/members", icon: Users },
      { title: "Cài đặt & Tích hợp", href: "/settings", icon: SlidersHorizontal },
    ],
  },
]

export function isNavActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}
