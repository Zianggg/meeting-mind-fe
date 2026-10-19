"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, Lock, UserRound } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"

import { AuthCard, SocialSignIn } from "@/components/auth/auth-card"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import type { DemoRole } from "@/lib/data/types"
import { homeFor } from "@/lib/navigation"
import { createAccess, demoRoles } from "@/lib/permissions"
import { writeRoleCookie } from "@/lib/session"

export const iconFieldClass =
  "flex h-11 items-center gap-2 rounded-xl border border-input bg-card px-3 text-faint focus-within:border-primary focus-within:ring-3 focus-within:ring-primary-soft [&_input]:h-full [&_input]:min-w-0 [&_input]:flex-1 [&_input]:bg-transparent [&_input]:text-foreground [&_input]:outline-none"

export function LoginForm() {
  const router = useRouter()
  const [email, setEmail] = useState("my@meetingmind.vn")
  const [password, setPassword] = useState("password123")
  const [show, setShow] = useState(false)
  const [remember, setRemember] = useState(true)
  const [role, setRole] = useState<DemoRole>("pm")

  const signIn = (via?: string) => {
    if (!via && (!email.trim() || !password)) return toast.error("Nhập email và mật khẩu")
    writeRoleCookie(role)
    toast.success(`Đã đăng nhập${via ? ` bằng ${via}` : ""}`, { description: demoRoles[role].label })
    router.push(homeFor(createAccess(role)))
  }

  return (
    <AuthCard
      eyebrow="Chào mừng trở lại"
      title="Đăng nhập"
      active="login"
      onSubmit={(e) => {
        e.preventDefault()
        signIn()
      }}
    >
      <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-muted-foreground">
        Tên đăng nhập hoặc Email
        <span className={iconFieldClass}>
          <UserRound className="size-4.5" />
          <input value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
        </span>
      </label>
      <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-muted-foreground">
        Mật khẩu
        <span className={iconFieldClass}>
          <Lock className="size-4.5" />
          <input
            type={show ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
          <button
            type="button"
            onClick={() => setShow(!show)}
            aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            className="rounded-md p-1 text-muted-foreground hover:bg-muted"
          >
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </span>
      </label>
      <div className="flex flex-wrap items-center justify-between gap-2.5 text-[13px]">
        <label className="flex items-center gap-2 font-medium">
          <Checkbox checked={remember} onCheckedChange={(c) => setRemember(!!c)} /> Ghi nhớ
        </label>
        <button type="button" className="font-semibold text-primary-text" onClick={() => toast("Đã gửi link đặt lại mật khẩu")}>
          Quên mật khẩu?
        </button>
      </div>

      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-[12.5px] font-semibold text-muted-foreground">Xem demo với vai trò</legend>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(demoRoles) as DemoRole[]).map((key) => (
            <label
              key={key}
              className={cn(
                "cursor-pointer rounded-full border border-input px-2.5 py-1.25 text-xs font-semibold text-muted-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                role === key && "border-primary-pastel bg-primary-soft text-primary-text"
              )}
            >
              <input type="radio" name="demo-role" className="sr-only" checked={role === key} onChange={() => setRole(key)} />
              {demoRoles[key].label}
            </label>
          ))}
        </div>
      </fieldset>

      <Button type="submit" size="xl">
        Đăng nhập →
      </Button>
      <SocialSignIn onSelect={signIn} />
    </AuthCard>
  )
}
