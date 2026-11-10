import {
  BookOpen,
  CalendarDays,
  Folder,
  LayoutGrid,
  ListChecks,
  Settings,
  type LucideIcon,
} from "lucide-react"

import type { Access } from "@/lib/permissions"

export type BadgeKey = "pendingMinutes" | "pendingReviews" | "risks" | "clarifications" | "pendingVoices" | "myTasks"

export type NavLeaf = {
  title: string | ((access: Access) => string)
  href: string
  badge?: { key: BadgeKey; tone: "ai" | "bad" }
  show?: (access: Access) => boolean
}

export type NavEntry = {
  title: string
  icon: LucideIcon
  href?: string
  children?: NavLeaf[]
  show?: (access: Access) => boolean
}

/** Menu chính. Mục nào hiện ra phụ thuộc quyền (PROJECT_OVERVIEW §13). */
export const mainNav: NavEntry[] = [
  { title: "Tổng quan", icon: LayoutGrid, href: "/dashboard" },
  {
    title: "Cuộc họp",
    icon: CalendarDays,
    children: [
      { title: "Lịch họp sắp tới", href: "/meetings/upcoming" },
      { title: "Chờ duyệt", href: "/meetings/pending", badge: { key: "pendingMinutes", tone: "ai" }, show: (a) => a.canReview },
      { title: "Đã hoàn tất", href: "/meetings/completed" },
      { title: "Ghi âm cá nhân", href: "/meetings/personal" },
      { title: "Tất cả cuộc họp", href: "/meetings" },
    ],
  },
  { title: "Dự án", icon: Folder, href: "/projects" },
  {
    title: "Công việc",
    icon: ListChecks,
    children: [
      { title: "Task cần duyệt", href: "/work/review", badge: { key: "pendingReviews", tone: "ai" }, show: (a) => a.canReview },
      // Số việc đang mở được giao cho mình: được giao việc mới thì số tăng.
      { title: (a) => (a.canReview ? "Task board" : "Việc của tôi"), href: "/work/board", badge: { key: "myTasks", tone: "ai" } },
      { title: "Yêu cầu làm rõ", href: "/work/clarifications", badge: { key: "clarifications", tone: "ai" } },
      { title: "Task tồn", href: "/work/backlog", show: (a) => a.canReview },
      { title: "Cảnh báo", href: "/work/alerts", badge: { key: "risks", tone: "bad" } },
    ],
  },
  { title: "Tri thức", icon: BookOpen, href: "/knowledge" },
]

const adminOnly = (a: Access) => a.canAdminWorkspace

export const settingsNav: NavEntry = {
  title: "Cài đặt",
  icon: Settings,
  children: [
    // Mẫu giọng của mình ghi từ trang Tài khoản (nút Ghi mẫu giọng).
    { title: "Tài khoản", href: "/settings/account" },
    { title: "Thành viên & quyền", href: "/settings/members", show: adminOnly },
    { title: "Mẫu giọng", href: "/settings/voice-samples", badge: { key: "pendingVoices", tone: "ai" }, show: adminOnly },
    { title: "Tích hợp", href: "/settings/integrations", show: adminOnly },
    { title: "Mẫu biên bản", href: "/settings/templates", show: adminOnly },
    { title: "Nhật ký hoạt động", href: "/settings/activity", show: adminOnly },
  ],
}

/** Trang chính sau khi đăng nhập, như nhau với mọi vai trò. */
export const HOME = "/dashboard"

export function leafTitle(leaf: NavLeaf, access: Access) {
  return typeof leaf.title === "function" ? leaf.title(access) : leaf.title
}

/** Khớp chính xác để "/meetings" không sáng khi đang ở "/meetings/upcoming". */
export function isLeafActive(pathname: string, href: string) {
  return pathname === href
}

export function isEntryActive(pathname: string, entry: NavEntry) {
  if (entry.href) return pathname === entry.href || pathname.startsWith(`${entry.href}/`)
  return entry.children?.some((c) => pathname === c.href || pathname.startsWith(`${c.href}/`)) ?? false
}
