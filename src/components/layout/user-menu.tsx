"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { Check, ChevronUp, LogOut, Monitor, Moon, Sun, UserRound } from "lucide-react"
import { useTheme } from "next-themes"
import { toast } from "sonner"
import { cn } from "cn"

import { useWorkspace } from "@/components/providers/workspace-store"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ME, getPerson } from "@/lib/data/people"
import type { DemoRole } from "@/lib/data/types"
import { homeFor } from "@/lib/navigation"
import { createAccess, demoRoles } from "@/lib/permissions"
import { clearSession, getSession } from "@/lib/api/client"
import { writeRoleCookie } from "@/lib/session"

const themes = [
  { value: "light", label: "Sáng", icon: Sun },
  { value: "dark", label: "Tối", icon: Moon },
  { value: "system", label: "Theo hệ thống", icon: Monitor },
]

export function UserMenu() {
  const router = useRouter()
  const { role, setRole, isLive } = useWorkspace()
  const { theme, setTheme } = useTheme()
  const me = getPerson(ME)
  const current = demoRoles[role]

  const switchRole = (next: DemoRole) => {
    setRole(next)
    toast(`Đang xem với vai trò ${demoRoles[next].label}`)
    router.push(homeFor(createAccess(next)))
  }

  return (
    <div className="border-t pt-2">
      <DropdownMenu>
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
                {isLive ? (getSession()?.workspaceName ?? current.label) : current.label}
              </span>
            </span>
            <ChevronUp className="size-3.5 text-faint" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" className="w-(--radix-dropdown-menu-trigger-width) min-w-64 p-1.5">
          {/* Đổi vai trò chỉ có nghĩa với dữ liệu mẫu; tài khoản thật lấy quyền từ backend. */}
          {!isLive && (
            <DropdownMenuLabel className="text-[11.5px] font-bold tracking-wider text-faint uppercase">
              Xem với vai trò
            </DropdownMenuLabel>
          )}
          {!isLive && (Object.keys(demoRoles) as DemoRole[]).map((key) => {
            const r = demoRoles[key]
            return (
              <DropdownMenuItem
                key={key}
                onSelect={() => switchRole(key)}
                className={cn("items-start gap-2.5 py-2", key === role && "bg-primary-soft text-primary-text")}
              >
                <span className={cn("mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg text-xs font-bold", r.tone)}>
                  {r.letter}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold">{r.label}</span>
                  <span className="block text-xs text-muted-foreground">{r.hint}</span>
                </span>
                {key === role && <Check className="mt-1" />}
              </DropdownMenuItem>
            )
          })}
          {!isLive && <DropdownMenuSeparator />}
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
