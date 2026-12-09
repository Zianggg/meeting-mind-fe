"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Building2, Lock, Mail, UserRound } from "lucide-react"
import { toast } from "sonner"

import { AuthCard } from "@/components/auth/auth-card"
import { GoogleButton, OrDivider, useGoogleClientId } from "@/components/auth/google-button"
import { iconFieldClass } from "@/components/auth/login-form"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { clearSession } from "@/lib/api/client"
import { register, signInWithGoogle } from "@/lib/api/live"
import { HOME } from "@/lib/navigation"
import { writeRoleCookie } from "@/lib/session"

/** Có lời mời: email cố định theo lời mời, không tạo workspace mới mà vào workspace được mời. */
export function RegisterForm({ invite, email }: { invite?: string; email?: string }) {
  const router = useRouter()
  const [agreed, setAgreed] = useState(false)
  const [pending, setPending] = useState(false)
  const googleClientId = useGoogleClientId()

  const google = (credential: string) => {
    setPending(true)
    signInWithGoogle(credential, invite)
      .then(({ session, role }) => {
        writeRoleCookie(role)
        toast.success("Đã đăng nhập bằng Google", { description: session.workspaceName })
        router.push(HOME)
      })
      .catch((err) => {
        clearSession()
        toast.error("Không đăng nhập được bằng Google", { description: err instanceof Error ? err.message : String(err) })
      })
      .finally(() => setPending(false))
  }

  return (
    <AuthCard
      eyebrow={invite ? "Nhận lời mời" : "Bắt đầu miễn phí"}
      title={invite ? "Tạo tài khoản" : "Tạo workspace"}
      active="register"
      query={invite ? `?invite=${encodeURIComponent(invite)}${email ? `&email=${encodeURIComponent(email)}` : ""}` : ""}
      onSubmit={(e) => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        if (!data.get("name") || !data.get("email") || !data.get("password")) return toast.error("Điền đủ các trường")
        if (String(data.get("password")).length < 8) return toast.error("Mật khẩu cần ít nhất 8 ký tự")
        if (!agreed) return toast.error("Cần đồng ý điều khoản và chính sách dữ liệu")
        setPending(true)
        register(
          {
            fullname: String(data.get("name")),
            email: String(data.get("email")),
            password: String(data.get("password")),
            workspace: String(data.get("workspace") ?? ""),
          },
          invite
        )
          .then(({ session, role }) => {
            writeRoleCookie(role)
            toast.success("Đã tạo tài khoản", { description: session.workspaceName })
            router.push(HOME)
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
      ]
        .filter((f) => !(invite && f.name === "workspace"))
        .map((f) => (
          <label key={f.name} className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-muted-foreground">
            {f.label}
            <span className={iconFieldClass}>
              <f.icon className="size-4.5" />
              <input
                name={f.name}
                type={f.type}
                autoComplete={f.auto}
                {...(f.name === "email" && invite && email ? { defaultValue: email, readOnly: true } : {})}
              />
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
      {googleClientId && (
        <>
          <OrDivider />
          <GoogleButton clientId={googleClientId} onCredential={google} />
        </>
      )}
    </AuthCard>
  )
}
