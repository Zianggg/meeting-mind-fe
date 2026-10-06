import type { Metadata } from "next"
import { SlidersHorizontal } from "lucide-react"

import { ComingSoon } from "@/components/shared/coming-soon"

export const metadata: Metadata = { title: "Cài đặt & Tích hợp" }

export default function SettingsPage() {
  return (
    <ComingSoon
      title="Cài đặt & Tích hợp"
      icon={SlidersHorizontal}
      description="Kết nối Calendar, đồng bộ một chiều Jira hoặc Trello, mapping dự án và quy tắc lưu trữ của workspace."
    />
  )
}
