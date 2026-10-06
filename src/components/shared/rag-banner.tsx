import Link from "next/link"
import { Bot } from "lucide-react"

import { IconTile } from "@/components/shared/icon-tile"
import { Button } from "@/components/ui/button"

export function RagBanner() {
  return (
    <section className="flex flex-col gap-4 rounded-2xl bg-surface-low p-5 sm:flex-row sm:items-center lg:px-6">
      <IconTile icon={Bot} tone="solid" size="lg" />
      <div className="min-w-0 flex-1 space-y-1">
        <h2 className="font-heading text-[15px] font-semibold">
          Bạn muốn hỏi đáp kiến thức xuyên suốt các cuộc họp?
        </h2>
        <p className="text-sm text-on-surface-variant">
          MeetingMind RAG Engine cho phép đặt câu hỏi ngữ nghĩa: &ldquo;Ai chịu
          trách nhiệm phần bảo mật SOC2 trong tháng 5?&rdquo; và nhận trích dẫn
          chính xác kèm timestamp.
        </p>
      </div>
      <Button asChild size="xl" className="shrink-0">
        <Link href="/chat">Mở RAG Chat Assistant</Link>
      </Button>
    </section>
  )
}
