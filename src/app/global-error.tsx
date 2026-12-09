"use client" // Error boundary phải là Client Component.

import "./globals.css"

/**
 * Chỉ hiện khi chính root layout (layout.tsx gốc: font, ThemeProvider…) lỗi.
 * Thay cả root layout nên tự có <html>, <body> và CSS; không dùng `metadata`
 * được nên đặt tiêu đề bằng thẻ <title> của React. Liên kết dùng <a> để tải lại
 * hẳn trang thay vì điều hướng phía client trong một cây đã hỏng.
 */
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="vi">
      <body className="min-h-full">
        <title>Đã có lỗi xảy ra · MeetingMind</title>
        <main
          role="alert"
          className="flex min-h-svh flex-col items-center justify-center gap-4 px-6 py-20 text-center auth-backdrop"
        >
          <h1 className="text-2xl font-bold tracking-tight">Đã có lỗi xảy ra</h1>
          <p className="max-w-sm text-sm text-muted-foreground">
            MeetingMind chưa tải được. Bạn thử lại, nếu vẫn lỗi thì tải lại trang sau ít phút.
          </p>
          {error.digest && <p className="font-mono text-xs text-faint">Mã lỗi: {error.digest}</p>}
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => retry()}
              className="h-10 rounded-lg bg-primary px-4 text-[13px] font-semibold text-primary-foreground"
            >
              Thử lại
            </button>
            <a
              href="/dashboard"
              className="inline-flex h-10 items-center rounded-lg bg-primary-soft px-4 text-[13px] font-semibold text-primary-text"
            >
              Về Tổng quan
            </a>
          </div>
        </main>
      </body>
    </html>
  )
}
