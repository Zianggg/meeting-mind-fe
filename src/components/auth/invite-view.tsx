"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { CircleAlert, MailOpen } from "lucide-react"
import { toast } from "sonner"

import { GoogleButton, OrDivider, useGoogleClientId } from "@/components/auth/google-button"
import { Button } from "@/components/ui/button"
import { clearSession, getSession } from "@/lib/api/client"
import * as live from "@/lib/api/live"
import { HOME } from "@/lib/navigation"
import { writeRoleCookie } from "@/lib/session"

const roleLabel: Record<string, string> = {
  OWNER: "chủ sở hữu",
  ADMIN: "quản trị viên",
  MEMBER: "thành viên",
  VIEWER: "người xem",
}

const subscribeNoop = () => () => {}

/** Phiên nằm trong localStorage: chỉ đọc được ở trình duyệt. */
function useSessionEmail() {
  return useSyncExternalStore(
    subscribeNoop,
    () => {
      const s = getSession()
      return s ? (s.email ?? s.username ?? "").toLowerCase() : null
    },
    () => null
  )
}

/** Trang nhận lời mời: xem ai mời vào đâu, rồi đăng nhập Google / đăng nhập / đăng ký bằng đúng email được mời. */
export function InviteView({ token }: { token: string }) {
  const router = useRouter()
  const [info, setInfo] = useState<live.InviteInfo | null>(null)
  const [error, setError] = useState<string | null>(token ? null : "Link mời thiếu mã lời mời")
  const [pending, setPending] = useState(false)
  const googleClientId = useGoogleClientId()
  const sessionEmail = useSessionEmail()

  useEffect(() => {
    if (!token) return
    live
      .describeInvite(token)
      .then(setInfo)
      .catch((err) => setError(err instanceof Error ? err.message : String(err)))
  }, [token])

  const finish = (run: () => Promise<{ session: { workspaceName: string }; role: Parameters<typeof writeRoleCookie>[0] }>) => {
    setPending(true)
    run()
      .then(({ session, role }) => {
        writeRoleCookie(role)
        toast.success("Đã tham gia workspace", { description: session.workspaceName })
        router.push(HOME)
      })
      .catch((err) => toast.error("Chưa nhận được lời mời", { description: err instanceof Error ? err.message : String(err) }))
      .finally(() => setPending(false))
  }

  const query = info ? `?invite=${encodeURIComponent(token)}&email=${encodeURIComponent(info.email)}` : ""
  const sameAccount = !!info && sessionEmail === info.email

  return (
    <div className="flex flex-col gap-3.5 rounded-[22px] border-t-4 border-primary bg-card p-7.5 shadow-[0_30px_60px_-24px_rgb(20_30_58/0.3)]">
      <span className="text-center text-xs font-bold tracking-widest text-primary-text uppercase">Lời mời</span>
      {error ? (
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <CircleAlert className="size-8 text-bad" />
          <p className="font-semibold">{error}</p>
          <p className="text-sm text-muted-foreground">Nhờ người mời gửi lại lời mời mới.</p>
          <Button asChild variant="soft">
            <Link href="/login">Về trang đăng nhập</Link>
          </Button>
        </div>
      ) : !info ? (
        <p className="py-6 text-center text-muted-foreground">Đang mở lời mời…</p>
      ) : (
        <>
          <div className="flex flex-col items-center gap-2 text-center">
            <span className="grid size-11 place-items-center rounded-full bg-primary-soft text-primary-text">
              <MailOpen className="size-5" />
            </span>
            <h2 className="text-[21px] font-semibold">Tham gia {info.workspaceName}</h2>
            <p className="text-sm text-muted-foreground">
              <b className="text-foreground">{info.inviterName}</b> mời bạn với vai trò {roleLabel[info.role] ?? info.role}. Lời mời gửi tới{" "}
              <b className="text-foreground">{info.email}</b>.
            </p>
          </div>

          {sameAccount ? (
            <Button size="xl" disabled={pending} onClick={() => finish(() => live.acceptInviteAndSwitch(token))}>
              {pending ? "Đang tham gia…" : "Tham gia workspace →"}
            </Button>
          ) : (
            <>
              {sessionEmail && (
                <p className="rounded-xl bg-warn-soft px-3 py-2 text-[13px]">
                  Bạn đang đăng nhập bằng <b>{sessionEmail}</b>, khác email được mời.{" "}
                  <button type="button" className="font-semibold underline" onClick={() => (clearSession(), window.location.reload())}>
                    Đăng xuất
                  </button>{" "}
                  rồi tiếp tục.
                </p>
              )}
              {googleClientId && (
                <>
                  <GoogleButton clientId={googleClientId} onCredential={(credential) => finish(() => live.signInWithGoogle(credential, token))} />
                  <OrDivider />
                </>
              )}
              <div className="grid gap-2 sm:grid-cols-2">
                <Button asChild variant="outline" size="lg">
                  <Link href={`/login${query}`}>Đăng nhập</Link>
                </Button>
                <Button asChild size="lg">
                  <Link href={`/register${query}`}>Tạo tài khoản</Link>
                </Button>
              </div>
            </>
          )}
        </>
      )}
    </div>
  )
}
