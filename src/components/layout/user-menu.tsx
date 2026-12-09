"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { Building2, Check, ChevronUp, LogOut, Monitor, Moon, Sun, UserRound } from "lucide-react"
import { useTheme } from "next-themes"
import { cn } from "cn"

import { useWorkspaceStore } from "@/components/providers/workspace-store"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ME, getPerson } from "@/lib/data/people"
import { roleProfiles } from "@/lib/permissions"
import { clearSession, getSession } from "@/lib/api/client"
import * as live from "@/lib/api/live"
import { writeRoleCookie } from "@/lib/session"

const themes = [
  { value: "light", label: "Sáng", icon: Sun },
  { value: "dark", label: "Tối", icon: Moon },
  { value: "system", label: "Theo hệ thống", icon: Monitor },
]

const roleText: Record<string, string> = { OWNER: "Chủ sở hữu", ADMIN: "Admin", MEMBER: "Thành viên", VIEWER: "Người xem" }

export function UserMenu() {
  const router = useRouter()
  const role = useWorkspaceStore((s) => s.role)
  const { theme, setTheme } = useTheme()
  const me = getPerson(ME)
  const current = roleProfiles[role]
  // Các workspace mình thuộc: nạp khi mở menu (được thêm vào workspace mới thì thấy ngay).
  const [workspaces, setWorkspaces] = useState<live.Workspace[]>([])
  const currentId = getSession()?.workspaceId

  return (
    <div className="border-t pt-2">
      <DropdownMenu
        onOpenChange={(open) => {
          if (open) live.listWorkspaces().then(setWorkspaces).catch(() => {})
        }}
      >
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex w-full items-center gap-2.5 rounded-xl p-2 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className={cn("grid size-7 place-items-center rounded-full text-[11.5px] font-bold", current.tone)}>
              {me.name[0]}
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block text-sm font-bold text-foreground">{me.name}</span>
              <span className="block truncate text-xs font-semibold text-primary-text">
                {getSession()?.workspaceName ?? current.label}
              </span>
            </span>
            <ChevronUp className="size-3.5 text-faint" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" className="w-(--radix-dropdown-menu-trigger-width) min-w-64 p-1.5">
          <DropdownMenuLabel className="text-[11.5px] font-bold tracking-wider text-faint uppercase">Giao diện</DropdownMenuLabel>
          <div className="grid grid-cols-3 gap-1 px-1 pb-1">
            {themes.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setTheme(t.value)}
                aria-pressed={theme === t.value}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-lg py-1.5 text-[11.5px] font-semibold text-muted-foreground hover:bg-muted",
                  theme === t.value && "bg-primary-soft text-primary-text"
                )}
              >
                <t.icon className="size-4" />
                {t.label}
              </button>
            ))}
          </div>
          {workspaces.length > 1 && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-[11.5px] font-bold tracking-wider text-faint uppercase">Workspace</DropdownMenuLabel>
              {workspaces.map((w) => (
                <DropdownMenuItem
                  key={w._id}
                  onSelect={() => {
                    if (w._id === currentId) return
                    live.switchWorkspace(w)
                    // Tải lại toàn trang (không dùng router) để mọi store nạp lại theo workspace mới.
                    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
                    window.location.assign("/dashboard")
                  }}
                >
                  <Building2 />
                  <span className="min-w-0 flex-1 truncate">{w.name}</span>
                  <span className="text-xs text-muted-foreground">{w._id === currentId ? "Đang mở" : roleText[w.role] ?? w.role}</span>
                  {w._id === currentId && <Check className="text-primary-text" />}
                </DropdownMenuItem>
              ))}
            </>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/settings/account">
              <UserRound /> Tài khoản của tôi
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => {
              writeRoleCookie(null)
              clearSession()
              router.push("/login")
            }}
          >
            <LogOut /> Đăng xuất
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
