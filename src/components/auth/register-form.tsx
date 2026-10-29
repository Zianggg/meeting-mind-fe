"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Building2, Lock, Mail, UserRound } from "lucide-react"
import { toast } from "sonner"

import { AuthCard, SocialSignIn } from "@/components/auth/auth-card"
import { iconFieldClass } from "@/components/auth/login-form"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { clearSession } from "@/lib/api/client"
import { register } from "@/lib/api/live"
import { homeFor } from "@/lib/navigation"
import { createAccess } from "@/lib/permissions"
import { writeRoleCookie } from "@/lib/session"

export function RegisterForm() {
  const router = useRouter()
  const [agreed, setAgreed] = useState(false)
  const [pending, setPending] = useState(false)

  return (
    <AuthCard
      eyebrow="Bắt đầu miễn phí"
      title="Tạo workspace"
      active="register"
      onSubmit={(e) => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        if (!data.get("name") || !data.get("email") || !data.get("password")) return toast.error("Điền đủ các trường")
        if (String(data.get("password")).length < 8) return toast.error("Mật khẩu cần ít nhất 8 ký tự")
        if (!agreed) return toast.error("Cần đồng ý điều khoản và chính sách dữ liệu")
        setPending(true)
        register({
          fullname: String(data.get("name")),
          email: String(data.get("email")),
          password: String(data.get("password")),
          workspace: String(data.get("workspace") ?? ""),
        })
          .then(({ session, role }) => {
            writeRoleCookie(role)
            toast.success("Đã tạo tài khoản", { description: session.workspaceName })
            router.push(homeFor(createAccess(role)))
          })
          .catch((err) => {
            clearSession()
            toast.error("Không tạo được tài khoản", { description: err instanceof Error ? err.message : String(err) })
          })
          .finally(() => setPending(false))
      }}
    >
      {[
        { name: "name", label: "Họ tên", icon: UserRound, type: "text", auto: "name" },
        { name: "email", label: "Email công việc", icon: Mail, type: "email", auto: "email" },
        { name: "workspace", label: "Tên workspace", icon: Building2, type: "text", auto: "organization" },
        { name: "password", label: "Mật khẩu", icon: Lock, type: "password", auto: "new-password" },
      ].map((f) => (
        <label key={f.name} className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-muted-foreground">
          {f.label}
          <span className={iconFieldClass}>
            <f.icon className="size-4.5" />
            <input name={f.name} type={f.type} autoComplete={f.auto} />
          </span>
        </label>
      ))}
      <label className="flex items-start gap-2 text-[13px]">
        <Checkbox checked={agreed} onCheckedChange={(c) => setAgreed(!!c)} className="mt-0.5" />
        Tôi đồng ý với điều khoản sử dụng và chính sách lưu trữ bản ghi.
      </label>
      <Button type="submit" size="xl" disabled={pending}>
        {pending ? "Đang tạo…" : "Tạo tài khoản →"}
      </Button>
      <SocialSignIn onSelect={(p) => toast(`Tiếp tục với ${p}`)} />
    </AuthCard>
  )
}
