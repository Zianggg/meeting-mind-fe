import type { Metadata } from "next"
import { BookOpen } from "lucide-react"

import { ComingSoon } from "@/components/shared/coming-soon"

export const metadata: Metadata = { title: "Notebook" }

export default function NotebookPage() {
  return (
    <ComingSoon
      title="Notebook"
      icon={BookOpen}
      description="Kho ghi chú và biên bản theo workspace, dự án, cuộc họp và tag — tìm theo nội dung, người nói, quyết định."
    />
  )
}
