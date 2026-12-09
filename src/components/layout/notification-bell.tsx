"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import {
  Bell,
  CalendarPlus,
  CheckCircle2,
  CircleAlert,
  ClipboardCheck,
  FolderPlus,
  ListTodo,
  MessageCircleQuestion,
  MessageCircleReply,
  Mic,
  Users,
} from "lucide-react"
import { cn } from "cn"

import { useUiStore } from "@/components/providers/ui-store"
import { useWorkspaceStore } from "@/components/providers/workspace-store"
import { EmptyState } from "@/components/shared/empty-state"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import * as live from "@/lib/api/live"
import type { AppNotification, NotificationKind } from "@/lib/api/live"

/** Hỏi lại server định kỳ để chuông cập nhật mà không cần tải lại trang. */
const POLL_MS = 60_000

const projectRoleLabel: Record<string, string> = { PM: "quản lý dự án", MEMBER: "thành viên", VIEWER: "người xem" }

const actor = (n: AppNotification) => <b>{n.actorName ?? "Có người"}</b>

const kindMeta: Record<NotificationKind, { icon: typeof Bell; tone: string; text: (n: AppNotification) => React.ReactNode }> = {
  workspace_added: {
    icon: Users,
    tone: "bg-primary-soft text-primary-text",
    text: (n) => (
      <>
        Bạn đã được thêm vào workspace <b>{n.title}</b>
      </>
    ),
  },
  meeting_added: {
    icon: CalendarPlus,
    tone: "bg-primary-soft text-primary-text",
    text: (n) => (
      <>
        {actor(n)} đã thêm bạn vào cuộc họp <b>{n.title}</b>
      </>
    ),
  },
  project_added: {
    icon: FolderPlus,
    tone: "bg-ai-soft text-ai",
    text: (n) => (
      <>
        {actor(n)} đã thêm bạn vào dự án <b>{n.title}</b>
        {n.detail && projectRoleLabel[n.detail] ? ` với vai trò ${projectRoleLabel[n.detail]}` : ""}
      </>
    ),
  },
  task_assigned: {
    icon: ListTodo,
    tone: "bg-warn-soft text-warn",
    text: (n) => (
      <>
        {actor(n)} đã giao cho bạn việc <b>{n.title}</b>
      </>
    ),
  },
  minutes_pending: {
    icon: ClipboardCheck,
    tone: "bg-warn-soft text-warn",
    text: (n) => (
      <>
        Biên bản <b>{n.title}</b> đang chờ bạn duyệt
      </>
    ),
  },
  minutes_approved: {
    icon: CheckCircle2,
    tone: "bg-ok-soft text-ok",
    text: (n) => (
      <>
        {actor(n)} đã duyệt biên bản <b>{n.title}</b>
      </>
    ),
  },
  minutes_rejected: {
    icon: CircleAlert,
    tone: "bg-bad-soft text-bad",
    text: (n) => (
      <>
        {actor(n)} không duyệt biên bản <b>{n.title}</b>
      </>
    ),
  },
  clarification_requested: {
    icon: MessageCircleQuestion,
    tone: "bg-warn-soft text-warn",
    text: (n) => (
      <>
        {actor(n)} cần bạn làm rõ đề xuất <b>{n.title}</b>
      </>
    ),
  },
  voice_pending: {
    icon: Mic,
    tone: "bg-ai-soft text-ai",
    text: (n) => <>{actor(n)} vừa đăng ký mẫu giọng, chờ bạn nghe và xác nhận</>,
  },
  clarification_answered: {
    icon: MessageCircleReply,
    tone: "bg-ok-soft text-ok",
    text: (n) => (
      <>
        {actor(n)} đã trả lời yêu cầu làm rõ <b>{n.title}</b>
      </>
    ),
  },
}

function timeAgo(iso: string) {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000)
  if (minutes < 1) return "Vừa xong"
  if (minutes < 60) return `${minutes} phút trước`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} giờ trước`
  const days = Math.floor(hours / 24)
  if (days === 1) return "Hôm qua"
  if (days < 7) return `${days} ngày trước`
  return new Date(iso).toLocaleDateString("vi-VN")
}

/** Chuông thông báo trên thanh trên cùng: được thêm vào cuộc họp, dự án, được giao việc, kết quả duyệt biên bản. */
export function NotificationBell() {
  const router = useRouter()
  const ready = useWorkspaceStore((s) => s.ready)
  const openTask = useUiStore((s) => s.openTask)
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<AppNotification[]>([])
  const [unread, setUnread] = useState(0)
  // Số thông báo chưa đọc lúc mở chuông: vẫn đánh dấu chấm xanh dù đã báo server là đã xem.
  const [fresh, setFresh] = useState(0)

  const refresh = useCallback(async () => {
    try {
      const res = await live.getNotifications()
      setItems(res.items)
      setUnread(res.unread)
      return res
    } catch {
      // Chuông không chặn việc khác: lỗi mạng thì giữ danh sách cũ, lần hỏi sau thử lại.
      return null
    }
  }, [])

  useEffect(() => {
    if (!ready) return
    let cancelled = false
    const load = () =>
      live
        .getNotifications()
        .then((res) => {
          if (cancelled) return
          setItems(res.items)
          setUnread(res.unread)
        })
        .catch(() => undefined)
    load()
    const id = setInterval(() => {
      if (!document.hidden) load()
    }, POLL_MS)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [ready])

  const onOpenChange = async (next: boolean) => {
    setOpen(next)
    if (!next) return
    const res = await refresh()
    const count = res?.unread ?? unread
    setFresh(count)
    if (count > 0) {
      setUnread(0)
      live.markNotificationsSeen().catch(() => undefined)
    }
  }

  const go = (n: AppNotification) => {
    setOpen(false)
    if (n.kind === "clarification_requested") return router.push("/work/clarifications")
    if (n.kind === "voice_pending") return router.push("/settings/voice-samples")
    if (n.kind === "clarification_answered") return router.push("/work/review")
    if (n.taskId) return openTask(n.taskId)
    if (n.meetingId) return router.push(`/meetings/${n.meetingId}${n.kind.startsWith("minutes_") ? "?tab=minutes" : ""}`)
    if (n.projectId) return router.push(`/projects/${n.projectId}`)
    router.push("/dashboard")
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        aria-label={unread ? `Thông báo, ${unread} chưa đọc` : "Thông báo"}
        className="relative grid size-9.5 shrink-0 place-items-center rounded-xl border bg-card text-muted-foreground hover:text-foreground"
      >
        <Bell className="size-4.5" />
        {unread > 0 && (
          <span className="absolute -top-1.5 -right-1.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-bad px-1 text-[10.5px] font-bold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(380px,calc(100vw-32px))] p-0">
        <div className="border-b px-4 py-3 text-sm font-bold">Thông báo</div>
        {items.length === 0 ? (
          <EmptyState icon={Bell} title="Chưa có thông báo" description="Khi được thêm vào cuộc họp, dự án hoặc được giao việc, bạn sẽ thấy ở đây." className="py-8" />
        ) : (
          <ul className="max-h-[min(460px,70vh)] divide-y overflow-auto">
            {items.map((n, i) => {
              const meta = kindMeta[n.kind]
              const Icon = meta.icon
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => go(n)}
                    className={cn("flex w-full gap-3 px-4 py-3 text-left text-[13px] hover:bg-muted", i < fresh && "bg-primary-soft/40")}
                  >
                    <span className={cn("grid size-8 shrink-0 place-items-center rounded-full", meta.tone)}>
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block leading-snug">{meta.text(n)}</span>
                      {n.kind === "minutes_rejected" && n.detail && (
                        <span className="mt-1 block rounded-lg bg-muted px-2 py-1 text-muted-foreground">Lý do: {n.detail}</span>
                      )}
                      <span className="mt-1 block text-xs text-faint">{timeAgo(n.at)}</span>
                    </span>
                    {i < fresh && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-label="Chưa đọc" />}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  )
}
