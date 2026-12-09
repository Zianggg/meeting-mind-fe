import type { Metadata } from "next"
import Link from "next/link"
import {
  Bot,
  CircleCheck,
  FileText,
  KanbanSquare,
  Mic,
  Quote,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react"

import { Logo } from "@/components/brand/logo"
import { LandingCta } from "@/components/landing/landing-cta"
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, SITE_URL } from "@/lib/site"

/**
 * "/" — trang giới thiệu công khai, dựng tĩnh lúc build (SSG): nội dung không phụ
 * thuộc người xem nên máy tìm kiếm đọc được đầy đủ, tải nhanh, cache được ở CDN.
 * Phần duy nhất đổi theo phiên đăng nhập là nút hành động (LandingCta, phía client).
 */
export const metadata: Metadata = {
  title: { absolute: `${SITE_NAME} · ${SITE_TAGLINE}` },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: SITE_NAME,
    url: "/",
    title: `${SITE_NAME} · ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
  },
}

const features = [
  {
    icon: Mic,
    title: "Ghi âm hoặc mời Bot vào Google Meet",
    body: "Ghi ngay trên trình duyệt, tải tệp có sẵn, hoặc hẹn Bot tự vào phòng Google Meet để ghi lại cuộc họp.",
  },
  {
    icon: Users,
    title: "Phiên âm tiếng Việt, tách người nói",
    body: "Chuyển giọng nói thành văn bản theo từng người, gợi ý tên nhờ mẫu giọng, phát lại đúng từng câu.",
  },
  {
    icon: FileText,
    title: "Biên bản tự động có quy trình duyệt",
    body: "AI tóm tắt nội dung, quyết định và vấn đề còn mở theo mẫu của dự án; thư ký sửa, quản lý duyệt rồi mới chốt.",
  },
  {
    icon: Quote,
    title: "Đầu việc có nguồn kiểm chứng",
    body: "Mỗi việc AI đề xuất đi kèm câu nói gốc và thời điểm trong cuộc họp, người duyệt xem lại trước khi tạo task.",
  },
  {
    icon: KanbanSquare,
    title: "Kanban, hạn chót và cảnh báo rủi ro",
    body: "Việc đã duyệt lên bảng Kanban, đồng bộ Trello và báo qua Telegram; tự cảnh báo việc quá hạn, dồn hạn, bị chặn.",
  },
  {
    icon: Search,
    title: "Hỏi đáp trên dữ liệu cuộc họp",
    body: "Hỏi \"ai phụ trách việc gì, hạn khi nào\" và nhận câu trả lời có trích dẫn, chỉ từ những cuộc họp bạn được xem.",
  },
]

const steps = [
  { title: "Ghi nhận cuộc họp", body: "Ghi âm trên web, tải tệp hoặc để Bot vào Google Meet." },
  { title: "AI phiên âm và phân tích", body: "Văn bản theo người nói, bản nháp biên bản và danh sách việc đề xuất." },
  { title: "Người duyệt xác nhận", body: "Sửa, duyệt hoặc yêu cầu làm rõ từng việc, đặt người phụ trách và hạn." },
  { title: "Theo dõi đến khi xong", body: "Kanban, Trello, Telegram và cảnh báo rủi ro giữ tiến độ cho cả nhóm." },
]

const faqs = [
  {
    q: "MeetingMind là gì?",
    a: "MeetingMind là trợ lý cuộc họp AI cho tiếng Việt: ghi âm, phiên âm theo người nói, tạo biên bản và trích xuất đầu việc có nguồn kiểm chứng, rồi theo dõi việc trên bảng Kanban.",
  },
  {
    q: "MeetingMind hỗ trợ những nền tảng họp nào?",
    a: "Bạn có thể ghi âm trực tiếp trên trình duyệt, tải lên tệp ghi âm có sẵn, hoặc mời Bot tự vào phòng họp Google Meet.",
  },
  {
    q: "Việc AI đề xuất có được tạo tự động không?",
    a: "Không. Mỗi đề xuất được đặt cạnh câu nói gốc; quản lý dự án hoặc người duyệt xem lại, sửa và bấm duyệt thì mới thành task.",
  },
  {
    q: "Ai được xem nội dung cuộc họp?",
    a: "Quyền xem theo vai trò trong workspace, vai trò trong từng dự án và danh sách người tham dự. Hỏi đáp AI cũng chỉ tìm trong những cuộc họp bạn có quyền xem.",
  },
  {
    q: "MeetingMind kết nối với công cụ nào?",
    a: "Việc đã duyệt đồng bộ hai chiều với Trello và được thông báo qua Telegram.",
  },
]

/** Dữ liệu có cấu trúc: mô tả ứng dụng và phần câu hỏi thường gặp hiển thị trên trang. */
const jsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SITE_NAME,
    url: SITE_URL,
    description: SITE_DESCRIPTION,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    inLanguage: "vi",
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  },
]

export default function HomePage() {
  return (
    <div className="flex min-h-svh flex-col auth-backdrop">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />

      <header className="sticky top-0 z-10 border-b border-transparent bg-background/70 backdrop-blur supports-backdrop-filter:bg-background/60">
        <div className="mx-auto flex max-w-295 items-center justify-between gap-4 px-4 py-3.5 sm:px-7">
          <Link href="/" className="inline-flex rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <Logo />
          </Link>
          <nav aria-label="Mục trên trang" className="hidden items-center gap-6 text-[13.5px] font-semibold text-muted-foreground md:flex">
            <a href="#tinh-nang" className="hover:text-foreground">Tính năng</a>
            <a href="#cach-hoat-dong" className="hover:text-foreground">Cách hoạt động</a>
            <a href="#cau-hoi" className="hover:text-foreground">Câu hỏi</a>
          </nav>
          <LandingCta variant="header" />
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto grid max-w-295 items-center gap-12 px-4 pt-12 pb-16 sm:px-7 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:pt-20">
          <div className="flex flex-col gap-5">
            <span className="inline-flex w-max items-center gap-1.5 rounded-full border bg-card px-3 py-1.5 text-[12.5px] font-semibold text-primary-text">
              ✦ {SITE_TAGLINE}
            </span>
            <h1 className="text-[36px] leading-[1.1] font-bold tracking-tight sm:text-[48px]">
              Họp xong là có biên bản
              <br />
              <span className="text-primary">và danh sách việc cần làm.</span>
            </h1>
            <p className="max-w-130 text-base leading-relaxed text-muted-foreground sm:text-[17px]">
              MeetingMind ghi lại cuộc họp, phiên âm tiếng Việt theo từng người nói, soạn biên bản và đề xuất đầu việc
              kèm câu nói gốc. Người quản lý duyệt trong vài phút, cả nhóm theo dõi tiến độ trên một bảng.
            </p>
            <LandingCta variant="hero" />
            <p className="text-[12.5px] text-muted-foreground">Kết nối Google Meet · Trello · Telegram</p>
          </div>

          {/* Minh hoạ sản phẩm bằng HTML: nhẹ hơn ảnh chụp, không ảnh hưởng LCP. */}
          <div aria-hidden className="flex flex-col gap-3 rounded-[22px] border bg-card p-4 shadow-card sm:p-5">
            <div className="flex items-center gap-2.5">
              <span className="grid size-8.5 place-items-center rounded-lg bg-primary-soft text-primary-text">
                <Bot className="size-4.5" />
              </span>
              <div className="flex-1 leading-tight">
                <b className="text-[14px]">Sprint review · Mobile App</b>
                <br />
                <span className="font-mono text-xs text-muted-foreground">Bot đang ghi · 00:12:35</span>
              </div>
              <span className="rounded-full bg-ok-soft px-2.5 py-0.75 text-xs font-semibold text-ok">Live</span>
            </div>
            {[
              ["Lan", "00:11:58", "Bản thiết kế màn thanh toán đã xong, chiều nay mình gửi lên nhóm."],
              ["Nam", "00:12:20", "Mình phụ trách API đăng nhập, thứ Sáu gửi bản đầu tiên để Lan kiểm thử."],
            ].map(([who, at, text]) => (
              <div key={at} className="rounded-xl bg-muted px-3 py-2.5 text-[13px] leading-relaxed">
                <span className="font-bold">{who}</span>{" "}
                <span className="font-mono text-[11px] text-muted-foreground">{at}</span>
                <br />
                {text}
              </div>
            ))}
            <div className="flex flex-col gap-1.5 rounded-xl border border-ok/25 bg-ok-soft px-3 py-2.5 text-[13px]">
              <span className="flex items-center gap-1.5 font-semibold text-ok">
                <CircleCheck className="size-4" /> Việc đề xuất: API đăng nhập
              </span>
              <span className="text-muted-foreground">Nam · hạn thứ Sáu · nguồn 00:12:20 · chờ PM duyệt</span>
            </div>
          </div>
        </section>

        {/* Tính năng */}
        <section id="tinh-nang" className="scroll-mt-20 border-y bg-card/60">
          <div className="mx-auto max-w-295 px-4 py-16 sm:px-7">
            <h2 className="text-[28px] font-bold tracking-tight sm:text-[32px]">Từ cuộc họp đến việc được làm xong</h2>
            <p className="mt-2 max-w-160 text-muted-foreground">
              Một nơi cho cả chuỗi: ghi nhận, biên bản, đầu việc, theo dõi và tra cứu lại.
            </p>
            <ul className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((f) => (
                <li key={f.title} className="flex flex-col gap-2.5 rounded-[18px] border bg-card p-5 shadow-card">
                  <span className="grid size-9.5 place-items-center rounded-xl bg-primary-soft text-primary-text">
                    <f.icon className="size-5" />
                  </span>
                  <h3 className="text-[15.5px] font-bold">{f.title}</h3>
                  <p className="text-[13.5px] leading-relaxed text-muted-foreground">{f.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Cách hoạt động */}
        <section id="cach-hoat-dong" className="mx-auto max-w-295 scroll-mt-20 px-4 py-16 sm:px-7">
          <h2 className="text-[28px] font-bold tracking-tight sm:text-[32px]">Cách hoạt động</h2>
          <ol className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <li key={s.title} className="flex flex-col gap-2 rounded-[18px] border bg-card p-5">
                <span className="font-mono text-[13px] font-semibold text-primary-text">Bước {i + 1}</span>
                <h3 className="text-[15.5px] font-bold">{s.title}</h3>
                <p className="text-[13.5px] leading-relaxed text-muted-foreground">{s.body}</p>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex items-start gap-3 rounded-[18px] border bg-primary-soft/60 p-5">
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary-text" />
            <p className="text-[13.5px] leading-relaxed">
              <b>Đúng người, đúng quyền.</b> Quyền xem và duyệt theo vai trò trong workspace và trong từng dự án; ghi âm
              cá nhân chỉ người tạo xem được; hỏi đáp AI chỉ tìm trong cuộc họp bạn được phép xem.
            </p>
          </div>
        </section>

        {/* Câu hỏi thường gặp */}
        <section id="cau-hoi" className="scroll-mt-20 border-t bg-card/60">
          <div className="mx-auto max-w-200 px-4 py-16 sm:px-7">
            <h2 className="text-[28px] font-bold tracking-tight sm:text-[32px]">Câu hỏi thường gặp</h2>
            <div className="mt-7 flex flex-col gap-3">
              {faqs.map((f) => (
                <details key={f.q} className="group rounded-[14px] border bg-card px-5 py-4">
                  <summary className="cursor-pointer list-none font-semibold marker:hidden">
                    <span className="mr-2 inline-block text-primary transition-transform group-open:rotate-90">›</span>
                    {f.q}
                  </summary>
                  <p className="mt-2.5 text-[13.5px] leading-relaxed text-muted-foreground">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Kêu gọi cuối trang */}
        <section className="mx-auto flex max-w-295 flex-col items-center gap-4 px-4 py-16 text-center sm:px-7">
          <h2 className="text-[26px] font-bold tracking-tight sm:text-[30px]">Thử với cuộc họp tiếp theo của nhóm bạn</h2>
          <p className="max-w-140 text-muted-foreground">
            Tạo workspace, mời thành viên và để MeetingMind lo phần ghi chép.
          </p>
          <LandingCta variant="hero" />
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-295 flex-wrap items-center justify-between gap-4 px-4 py-6 text-[12.5px] text-muted-foreground sm:px-7">
          <Logo textClassName="text-[14px]" />
          <nav aria-label="Liên kết cuối trang" className="flex gap-5">
            <Link href="/login" className="hover:text-foreground">Đăng nhập</Link>
            <Link href="/register" className="hover:text-foreground">Tạo workspace</Link>
          </nav>
          <span>© 2026 {SITE_NAME}</span>
        </div>
      </footer>
    </div>
  )
}
