"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { CircleAlert, Eye, EyeOff, Lock, UserRound } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"

import { AuthCard } from "@/components/auth/auth-card"
import { GoogleButton, OrDivider, useGoogleClientId } from "@/components/auth/google-button"
import { Button } from "@/components/ui/button"
import { ApiError, clearSession } from "@/lib/api/client"
import { signIn as apiSignIn, signInWithGoogle } from "@/lib/api/live"
import { HOME } from "@/lib/navigation"
import { writeRoleCookie } from "@/lib/session"

export const iconFieldClass =
  "flex h-11 items-center gap-2 rounded-xl border border-input bg-card px-3 text-faint focus-within:border-primary focus-within:ring-3 focus-within:ring-primary-soft [&_input]:h-full [&_input]:min-w-0 [&_input]:flex-1 [&_input]:bg-transparent [&_input]:text-foreground [&_input]:outline-none"

const invalidFieldClass = "border-bad focus-within:border-bad focus-within:ring-bad-soft"

/** Lỗi đăng nhập dễ hiểu: sai thông tin, mất kết nối, hoặc lỗi nghiệp vụ (chưa có workspace…). */
function loginErrorOf(err: unknown) {
  if (err instanceof ApiError) {
    if (err.status === 401) return "Tên đăng nhập hoặc mật khẩu không đúng"
    if (err.status >= 500) return "Máy chủ đang gặp sự cố, thử lại sau ít phút"
    return err.message
  }
  if (err instanceof TypeError) return "Không kết nối được máy chủ, kiểm tra mạng rồi thử lại"
  return err instanceof Error ? err.message : String(err)
}

export function LoginForm({ invite }: { invite?: string }) {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [pending, setPending] = useState(false)
  const [show, setShow] = useState(false)
  const [error, setError] = useState<{ message: string; fields: boolean } | null>(null)
  const googleClientId = useGoogleClientId()

  const done = (session: { workspaceName: string }) => {
    toast.success("Đã đăng nhập", { description: session.workspaceName })
    router.push(HOME)
  }

  /** Đăng nhập Google: lỗi từ backend đã là câu tiếng Việt dễ hiểu. */
  const google = async (credential: string) => {
    setError(null)
    setPending(true)
    try {
      const { session, role } = await signInWithGoogle(credential, invite)
      writeRoleCookie(role)
      done(session)
    } catch (err) {
      clearSession()
      setError({ message: err instanceof TypeError ? loginErrorOf(err) : err instanceof Error ? err.message : String(err), fields: false })
    } finally {
      setPending(false)
    }
  }

  /** Đăng nhập thật vào core-service. */
  const signIn = async () => {
    if (!email.trim() || !password) return setError({ message: "Nhập tên đăng nhập và mật khẩu", fields: true })
    setError(null)
    setPending(true)
    try {
      const { session, role: realRole } = await apiSignIn(email.trim(), password, invite)
      writeRoleCookie(realRole)
      done(session)
    } catch (err) {
      clearSession()
      setError({ message: loginErrorOf(err), fields: err instanceof ApiError && err.status === 401 })
    } finally {
      setPending(false)
    }
  }

  return (
    <AuthCard
      eyebrow={invite ? "Nhận lời mời" : "Chào mừng trở lại"}
      title="Đăng nhập"
      active="login"
      query={invite ? `?invite=${encodeURIComponent(invite)}` : ""}
      onSubmit={(e) => {
        e.preventDefault()
        signIn()
      }}
    >
      {googleClientId && (
        <>
          <GoogleButton clientId={googleClientId} onCredential={google} />
          <OrDivider />
        </>
      )}
      <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-muted-foreground">
        Tên đăng nhập hoặc Email
        <span className={cn(iconFieldClass, error?.fields && invalidFieldClass)}>
          <UserRound className="size-4.5" />
          <input
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              setError(null)
            }}
            autoComplete="username"
            placeholder="admin"
            aria-invalid={error?.fields || undefined}
            aria-describedby={error ? "login-error" : undefined}
          />
        </span>
      </label>
      <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-muted-foreground">
        Mật khẩu
        <span className={cn(iconFieldClass, error?.fields && invalidFieldClass)}>
          <Lock className="size-4.5" />
          <input
            type={show ? "text" : "password"}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              setError(null)
            }}
            autoComplete="current-password"
            aria-invalid={error?.fields || undefined}
            aria-describedby={error ? "login-error" : undefined}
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
      <Link href="/reset-password" className="-mt-1.5 self-end text-[12.5px] font-semibold text-primary-text hover:underline">
        Quên mật khẩu?
      </Link>
      {error && (
        <p id="login-error" role="alert" className="-mt-1 flex items-center gap-1.5 text-[13px] font-medium text-bad">
          <CircleAlert className="size-4 shrink-0" />
          {error.message}
        </p>
      )}
      <Button type="submit" size="xl" disabled={pending}>
        {pending ? "Đang đăng nhập…" : "Đăng nhập →"}
      </Button>

    </AuthCard>
  )
}
