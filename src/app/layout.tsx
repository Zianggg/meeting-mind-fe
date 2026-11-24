import type { Metadata } from "next"
import { Be_Vietnam_Pro, JetBrains_Mono } from "next/font/google"

import { ThemeProvider } from "@/components/providers/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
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

export const metadata: Metadata = {
  title: {
    default: "MeetingMind",
    template: "%s · MeetingMind",
  },
  description:
    "Trợ lý cuộc họp AI: phiên âm tiếng Việt, biên bản, đầu việc có nguồn và hỏi đáp trên dữ liệu cuộc họp.",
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
