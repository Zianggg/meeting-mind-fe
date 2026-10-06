import Link from "next/link"
import { cn } from "cn"

import { SocialSignIn } from "@/components/auth/social-sign-in"

type AuthMode = "login" | "register"

const tabs: { mode: AuthMode; label: string; href: string }[] = [
  { mode: "login", label: "Đăng nhập", href: "/login" },
  { mode: "register", label: "Đăng ký", href: "/register" },
]

export function AuthCard({
  mode,
  eyebrow,
  title,
  children,
  footer,
}: {
  mode: AuthMode
  eyebrow: string
  title: string
  children: React.ReactNode
  footer: React.ReactNode
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-card shadow-float ring-1 ring-border/70">
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 h-1.5 bg-linear-to-r from-tertiary via-brand to-brand-deep"
      />

      <div className="px-6 pt-10 pb-6 sm:px-8">
        <p className="text-center text-xs font-semibold tracking-[0.12em] text-brand uppercase">
          {eyebrow}
        </p>
        <h1 className="mt-1 text-center font-heading text-2xl font-bold tracking-tight">
          {title}
        </h1>

        <nav
          aria-label="Đăng nhập hoặc đăng ký"
          className="mt-6 grid grid-cols-2 rounded-xl bg-muted p-1"
        >
          {tabs.map((tab) => (
            <Link
              key={tab.mode}
              href={tab.href}
              aria-current={tab.mode === mode ? "page" : undefined}
              className={cn(
                "rounded-lg py-2 text-center text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                tab.mode === mode
                  ? "bg-card text-brand shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {tab.label}
            </Link>
          ))}
        </nav>

        <div className="mt-6">{children}</div>

        <div className="my-5 flex items-center gap-3 text-xs font-medium tracking-[0.12em] text-outline uppercase">
          <span className="h-px flex-1 bg-border" />
          Hoặc tiếp tục với
          <span className="h-px flex-1 bg-border" />
        </div>

        <SocialSignIn />

        <p className="mt-5 border-t border-border/70 pt-5 text-center text-sm text-on-surface-variant">
          {footer}
        </p>
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-border/70 bg-background px-6 py-3 text-xs font-medium text-on-surface-variant">
        <span className="size-2 rounded-full bg-success-strong" />
        Trạng thái dịch vụ: 100% Hoạt động
      </div>
    </div>
  )
}
