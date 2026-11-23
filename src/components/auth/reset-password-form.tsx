"use client"

import { useState } from "react"
import Link from "next/link"
import { CircleAlert, CircleCheck, Lock, Mail } from "lucide-react"

import { AuthCard } from "@/components/auth/auth-card"
import { iconFieldClass } from "@/components/auth/login-form"
import { Button } from "@/components/ui/button"
import { requestPasswordReset, resetPassword } from "@/lib/api/live"

const errorOf = (err: unknown) =>
  err instanceof TypeError
    ? "Không kết nối được máy chủ, kiểm tra mạng rồi thử lại"
    : err instanceof Error
      ? err.message
      : String(err)

/**
 * Quên mật khẩu: bước 1 nhập email để nhận link (máy chủ trả như nhau dù email có
 * tài khoản hay không); bước 2 mở link trong email, đặt mật khẩu mới.
 */
export function ResetPasswordForm({ token }: { token?: string }) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [again, setAgain] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const submit = async () => {
    setError(null)
    if (token) {
      if (password.length < 8) return setError("Mật khẩu cần ít nhất 8 ký tự")
      if (password !== again) return setError("Hai lần nhập mật khẩu chưa khớp")
    } else if (!email.trim()) {
      return setError("Nhập email của tài khoản")
    }
    setPending(true)
    try {
      if (token) await resetPassword(token, password)
      else await requestPasswordReset(email.trim())
      setDone(true)
    } catch (err) {
      setError(errorOf(err))
    } finally {
      setPending(false)
    }
  }

  return (
    <AuthCard
      eyebrow="Quên mật khẩu"
      title={token ? "Đặt mật khẩu mới" : "Lấy lại mật khẩu"}
      active="login"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      {done ? (
        <p className="flex items-start gap-2 rounded-xl bg-ok-soft p-3 text-[13.5px] text-ok">
          <CircleCheck className="mt-0.5 size-4.5 shrink-0" />
          {token
            ? "Đã đặt mật khẩu mới. Đăng nhập lại bằng mật khẩu này."
            : "Nếu email có tài khoản MeetingMind, link đặt lại mật khẩu đã được gửi tới. Link có hiệu lực 30 phút."}
        </p>
      ) : token ? (
        <>
          <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-muted-foreground">
            Mật khẩu mới
            <span className={iconFieldClass}>
              <Lock className="size-4.5" />
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
            </span>
          </label>
          <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-muted-foreground">
            Nhập lại mật khẩu mới
            <span className={iconFieldClass}>
              <Lock className="size-4.5" />
              <input type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" />
            </span>
          </label>
        </>
      ) : (
        <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-muted-foreground">
          Email của tài khoản
          <span className={iconFieldClass}>
            <Mail className="size-4.5" />
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="ten@congty.vn" />
          </span>
        </label>
      )}
      {error && (
        <p role="alert" className="-mt-1 flex items-center gap-1.5 text-[13px] font-medium text-bad">
          <CircleAlert className="size-4 shrink-0" />
          {error}
        </p>
      )}
      {done ? (
        <Button asChild size="xl">
          <Link href="/login">Về trang đăng nhập</Link>
        </Button>
      ) : (
        <Button type="submit" size="xl" disabled={pending}>
          {pending ? "Đang gửi…" : token ? "Đặt mật khẩu mới" : "Gửi link đặt lại"}
        </Button>
      )}
    </AuthCard>
  )
}
