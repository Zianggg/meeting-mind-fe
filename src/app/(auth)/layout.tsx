import Link from "next/link"

import { AuthHero } from "@/components/auth/auth-hero"
import { BrandWordmark } from "@/components/brand/logo"

const footerLinks = [
  "Trung tâm Trợ giúp",
  "Quyền riêng tư & Bảo mật",
  "Liên hệ Quản trị viên",
]

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col auth-backdrop">
      <header className="px-6 pt-6 lg:px-10">
        <Link
          href="/login"
          className="inline-flex rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <BrandWordmark />
        </Link>
      </header>

      <main className="flex flex-1 items-center">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,480px)] lg:gap-16 lg:px-10">
          <AuthHero className="hidden lg:flex" />
          <div className="mx-auto w-full max-w-120 lg:mx-0">{children}</div>
        </div>
      </main>

      <footer className="mx-4 border-t border-border/80 py-5 sm:mx-6 lg:mx-10">
        <nav
          aria-label="Liên kết hỗ trợ"
          className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm text-outline sm:justify-end"
        >
          {footerLinks.map((label, index) => (
            <span key={label} className="flex items-center gap-3">
              {index > 0 && <span aria-hidden>•</span>}
              <a href="#" className="hover:text-foreground hover:underline">
                {label}
              </a>
            </span>
          ))}
        </nav>
      </footer>
    </div>
  )
}
