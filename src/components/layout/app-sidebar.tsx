"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Bot, ChevronDown, Mic, Plus, Upload } from "lucide-react"
import { cn } from "cn"

import { Logo } from "@/components/brand/logo"
import { UserMenu } from "@/components/layout/user-menu"
import { useUiStore } from "@/components/providers/ui-store"
import { useWorkspaceStore } from "@/components/providers/workspace-store"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { useViews } from "@/hooks/use-views"
import * as live from "@/lib/api/live"
import { ME } from "@/lib/data/people"
import {
  HOME,
  isEntryActive,
  isLeafActive,
  leafTitle,
  mainNav,
  settingsNav,
  type BadgeKey,
  type NavEntry,
} from "@/lib/navigation"

const quickClass =
  "relative flex flex-col items-center gap-1 rounded-xl border bg-card px-0.5 pt-2.25 pb-1.75 text-[11.5px] font-medium text-muted-foreground transition-colors outline-none hover:border-primary-pastel hover:bg-primary-soft hover:text-primary-text focus-visible:ring-3 focus-visible:ring-ring/50 [&_svg]:size-4.5"

export function AppSidebar() {
  const pathname = usePathname()
  // Selector: sidebar chỉ vẽ lại khi quyền, task hoặc yêu cầu làm rõ đổi.
  const access = useWorkspaceStore((s) => s.access)
  const clarifications = useWorkspaceStore((s) => s.clarifications)
  const tasks = useWorkspaceStore((s) => s.tasks)
  const views = useViews()
  const openDialog = useUiStore((s) => s.openDialog)
  const { isMobile, setOpenMobile } = useSidebar()

  const counts: Record<BadgeKey, number> = {
    pendingMinutes: views.pendingMinutes.length,
    pendingReviews: views.pendingReviews.length,
    risks: views.risks.length,
    // Câu hỏi đang chờ chính mình trả lời.
    clarifications: clarifications.filter((c) => c.status === "pending" && c.recipientId === ME).length,
    pendingVoices: usePendingVoices(access.canAdminWorkspace, pathname),
    myTasks: tasks.filter((t) => t.assigneeId === ME && t.status !== "done").length,
  }

  const closeOnMobile = () => {
    if (isMobile) setOpenMobile(false)
  }

  return (
    <Sidebar>
      <SidebarHeader className="gap-3.5 px-3.5 pt-4.5">
        <Link href={HOME} onClick={closeOnMobile} className="w-fit rounded-lg px-1.5 pb-1.5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <Logo />
        </Link>
        {access.canCreateMeeting && (
          <>
            <button
              type="button"
              onClick={() => {
                closeOnMobile()
                openDialog({ kind: "new-meeting" })
              }}
              className="flex h-12 items-center justify-center gap-2 rounded-[14px] bg-primary text-base font-bold tracking-tight text-primary-foreground shadow-glow transition hover:-translate-y-px hover:bg-primary-hover focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <Plus className="size-4.5" strokeWidth={2.6} />
              Cuộc họp mới
            </button>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                className={quickClass}
                onClick={() => {
                  closeOnMobile()
                  openDialog({ kind: "record" })
                }}
              >
                <Mic />
                Ghi âm
              </button>
              <button
                type="button"
                className={quickClass}
                onClick={() => {
                  closeOnMobile()
                  openDialog({ kind: "upload" })
                }}
              >
                <Upload />
                Tải tệp
              </button>
              <button
                type="button"
                className={quickClass}
                onClick={() => {
                  closeOnMobile()
                  openDialog({ kind: "bot" })
                }}
              >
                <Bot />
                Mời bot
              </button>
            </div>
          </>
        )}
      </SidebarHeader>

      <SidebarContent className="px-3.5 pt-2">
        <NavTree entries={mainNav} pathname={pathname} counts={counts} onNavigate={closeOnMobile} />
      </SidebarContent>

      <SidebarFooter className="gap-2 px-3.5 pb-4">
        <NavTree entries={[settingsNav]} pathname={pathname} counts={counts} onNavigate={closeOnMobile} />
        <UserMenu />
      </SidebarFooter>
    </Sidebar>
  )
}

function NavTree({
  entries,
  pathname,
  counts,
  onNavigate,
}: {
  entries: NavEntry[]
  pathname: string
  counts: Record<BadgeKey, number>
  onNavigate: () => void
}) {
  const access = useWorkspaceStore((s) => s.access)
  // Nhóm đang mở do người dùng bấm; nhóm chứa trang hiện tại luôn mở.
  const [opened, setOpened] = useState<Record<string, boolean>>({})

  return (
    <SidebarMenu className="gap-0.5">
      {entries
        .filter((e) => !e.show || e.show(access))
        .map((entry) => {
          const active = isEntryActive(pathname, entry)
          const leaves = entry.children?.filter((c) => !c.show || c.show(access)) ?? []
          const open = opened[entry.title] ?? active

          return (
            <SidebarMenuItem key={entry.title}>
              {entry.href ? (
                <SidebarMenuButton asChild isActive={active} className={navButtonClass}>
                  <Link href={entry.href} onClick={onNavigate}>
                    <entry.icon />
                    {entry.title}
                  </Link>
                </SidebarMenuButton>
              ) : (
                <SidebarMenuButton
                  aria-expanded={open}
                  onClick={() => setOpened((o) => ({ ...o, [entry.title]: !open }))}
                  className={cn(navButtonClass, active && "text-primary-text")}
                >
                  <entry.icon />
                  {entry.title}
                  <ChevronDown className={cn("ml-auto size-3.5! text-faint transition-transform", !open && "-rotate-90")} />
                </SidebarMenuButton>
              )}

              {leaves.length > 0 && open && (
                <SidebarMenuSub className="mx-0 mt-0.5 mb-1.5 ml-4.75 border-l-[1.5px] border-sidebar-border pr-0 pl-3">
                  {leaves.map((leaf) => {
                    const count = leaf.badge ? counts[leaf.badge.key] : 0
                    return (
                      <SidebarMenuSubItem key={leaf.href}>
                        <SidebarMenuSubButton
                          asChild
                          isActive={isLeafActive(pathname, leaf.href)}
                          className="h-8 rounded-lg px-2.5 text-[13px] text-muted-foreground hover:bg-muted hover:text-foreground data-active:bg-sidebar-accent data-active:font-semibold data-active:text-sidebar-accent-foreground"
                        >
                          <Link href={leaf.href} onClick={onNavigate}>
                            <span className="truncate">{leafTitle(leaf, access)}</span>
                            {count > 0 && leaf.badge && (
                              <span
                                className={cn(
                                  "ml-auto grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-semibold",
                                  leaf.badge.tone === "bad" ? "bg-bad-soft text-bad" : "bg-ai-soft text-ai"
                                )}
                              >
                                {count}
                              </span>
                            )}
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    )
                  })}
                </SidebarMenuSub>
              )}
            </SidebarMenuItem>
          )
        })}
    </SidebarMenu>
  )
}

const navButtonClass =
  "h-9.5 gap-2.5 rounded-lg px-2.5 text-[13.5px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground data-active:bg-sidebar-accent data-active:font-semibold data-active:text-sidebar-accent-foreground [&>svg]:size-4.5"

/** Số mẫu giọng chờ admin xác nhận; hỏi lại khi đổi trang (vừa xác nhận xong thì số giảm). */
function usePendingVoices(admin: boolean, pathname: string) {
  const [count, setCount] = useState(0)
  useEffect(() => {
    if (!admin) return
    live
      .listMemberVoices()
      .then((list) => setCount(list.filter((v) => v.status === "pending").length))
      .catch(() => {})
  }, [admin, pathname])
  return admin ? count : 0
}
