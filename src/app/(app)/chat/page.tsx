import type { Metadata } from "next"
import { MessagesSquare } from "lucide-react"

import { ComingSoon } from "@/components/shared/coming-soon"

export const metadata: Metadata = { title: "Hỏi đáp AI" }

export default function ChatPage() {
  return (
    <ComingSoon
      title="Hỏi đáp AI"
      icon={MessagesSquare}
      description="RAG Chat trả lời kèm trích dẫn nguồn và mốc thời gian, lọc quyền trước khi truy xuất; thiếu nguồn thì trả lời “chưa đủ thông tin”."
    />
  )
}
