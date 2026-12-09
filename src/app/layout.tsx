import type { Metadata } from "next"
import { Be_Vietnam_Pro, JetBrains_Mono } from "next/font/google"

import { ThemeProvider } from "@/components/providers/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { GOOGLE_SITE_VERIFICATION, SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, SITE_URL } from "@/lib/site"
import "./globals.css"

const beVietnam = Be_Vietnam_Pro({
  variable: "--font-be-vietnam",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
})

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500"],
})

/**
 * Metadata mặc định cho mọi trang; trang con chỉ cần đặt `title` (ghép theo
 * template). metadataBase để URL tương đối (canonical, og:url, ảnh chia sẻ)
 * thành URL tuyệt đối theo tên miền thật. Không đặt canonical ở đây vì trang con
 * sẽ thừa hưởng, khiến mọi trang trỏ canonical về "/". Ảnh chia sẻ lấy từ
 * opengraph-image.tsx cùng thư mục.
 */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} · ${SITE_TAGLINE}`,
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    "trợ lý cuộc họp",
    "biên bản cuộc họp",
    "phiên âm tiếng Việt",
    "ghi âm cuộc họp",
    "phân tách người nói",
    "quản lý công việc",
    "MeetingMind",
  ],
  // Không đặt title / description ở openGraph và twitter: Next tự lấy theo title,
  // description của từng trang, nên link chia sẻ trang nào hiện đúng tên trang đó.
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: SITE_NAME,
  },
  twitter: {
    card: "summary_large_image",
  },
  // Thẻ xác minh Search Console chỉ xuất hiện khi build có cấu hình mã.
  ...(GOOGLE_SITE_VERIFICATION && { verification: { google: GOOGLE_SITE_VERIFICATION } }),
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${beVietnam.variable} ${jetbrainsMono.variable} h-full`}
    >
      <body className="min-h-full">
        <ThemeProvider>
          <TooltipProvider>{children}</TooltipProvider>
          {/* Chừa chỗ cho bot linh vật ở góc phải dưới. */}
          <Toaster position="bottom-right" offset={{ bottom: 120, right: 24 }} />
        </ThemeProvider>
      </body>
    </html>
  )
}
