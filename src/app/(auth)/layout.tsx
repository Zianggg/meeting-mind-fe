import Link from "next/link"
import { CircleCheck, Mic, Search, Users } from "lucide-react"

import { Logo } from "@/components/brand/logo"

const features = [
  { icon: Users, label: "Phân tách người nói" },
  { icon: CircleCheck, label: "Task có nguồn" },
  { icon: Search, label: "Hỏi đáp có trích dẫn" },
]

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-svh flex-col auth-backdrop">
      <header className="px-7 pt-5.5">
        <Link href="/login" className="inline-flex rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <Logo />
        </Link>
      </header>

      <main className="mx-auto grid w-full max-w-295 flex-1 items-center gap-12 px-4 py-7.5 sm:px-7 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <section className="hidden flex-col gap-5 lg:flex">
          <span className="inline-flex w-max items-center gap-1.5 rounded-full border bg-card px-3 py-1.5 text-[12.5px] font-semibold text-primary-text">
            ✦ Trợ lý AI cuộc họp
          </span>
          <h1 className="text-[46px] leading-[1.08] font-bold tracking-tight">
            Ghi chép thông minh.
            <br />
            <span className="text-primary">Hành động tức thì.</span>
          </h1>
          <p className="max-w-120 text-base leading-relaxed text-muted-foreground">
            Tự động phân tách người nói tiếng Việt, tạo biên bản và trích xuất việc cần làm có nguồn kiểm chứng.
          </p>

          <div className="flex max-w-120 flex-col gap-2.5 rounded-[18px] border bg-card p-4 shadow-card">
            <div className="flex items-center gap-2.5">
              <span className="grid size-8.5 place-items-center rounded-lg bg-primary-soft text-primary-text">
                <Mic className="size-4.5" />
              </span>
              <div className="flex-1">
                <b>Sprint review · Mobile App</b>
                <br />
                <span className="font-mono text-xs text-muted-foreground">Đang ghi · 00:12:35</span>
              </div>
              <span className="rounded-full bg-ok-soft px-2.5 py-0.75 text-xs font-semibold text-ok">Live</span>
            </div>
            <div className="rounded-xl bg-muted px-3 py-2.5 text-[13px]">
              <b>My:</b> Nam phụ trách API đăng nhập, thứ Sáu gửi bản đầu tiên để Lan kiểm thử.
            </div>
            <div className="flex flex-wrap justify-between gap-2 rounded-xl bg-ok-soft px-3 py-2.5 text-[13px] font-semibold text-ok">
              <span>✓ Task đề xuất: API đăng nhập</span>
              <span>Nam · 09/10 · chờ PM duyệt</span>
            </div>
          </div>

          <ul className="grid max-w-120 grid-cols-3 gap-2.5">
            {features.map((f) => (
              <li
                key={f.label}
                className="flex flex-col items-center gap-2 rounded-[14px] border bg-card px-2.5 py-3.5 text-center text-[12.5px] font-bold"
              >
                <f.icon className="size-4.5 text-primary" />
                {f.label}
              </li>
            ))}
          </ul>
        </section>

        <div className="mx-auto w-full max-w-110">{children}</div>
      </main>

      <footer className="flex flex-wrap justify-center gap-5.5 px-5 pt-4 pb-6.5 text-[12.5px] text-muted-foreground">
        <span>Trung tâm trợ giúp</span>
        <span>Quyền riêng tư & bảo mật</span>
        <span>Liên hệ quản trị viên</span>
      </footer>
    </div>
  )
}
