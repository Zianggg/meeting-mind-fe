"use client"

import { useState } from "react"
import Link from "next/link"
import { CircleCheck, ClipboardCheck, Sparkles } from "lucide-react"
import { toast } from "sonner"

import { UserAvatar } from "@/components/shared/user-avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { people } from "@/lib/data/people"

const suggestion = {
  title: "Hoàn thiện tài liệu API SAML SSO",
  assignee: people.myHoang,
}

export function AiQueueCard() {
  const [approved, setApproved] = useState(false)

  return (
    <Card className="gap-0 p-5 sm:p-6">
      <div className="flex items-center gap-2.5">
        <Sparkles className="size-5 shrink-0 text-primary" />
        <h2 className="font-heading text-lg font-semibold tracking-tight">
          Hàng đợi AI cần duyệt gấp
        </h2>
        <Badge variant="secondary" className="size-6 rounded-full p-0 font-semibold">
          3
        </Badge>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-on-surface-variant">
        AI đã phát hiện các hành động cam kết và phân tích ngữ cảnh từ cuộc họp
        sáng nay.
      </p>

      <div className="mt-4 rounded-xl bg-surface-low p-4">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
          <ClipboardCheck className="size-4" />
          Đề xuất Task
        </p>
        <p className="mt-2 font-heading text-[15px] font-semibold">
          {suggestion.title}
        </p>
        <p className="mt-2 flex items-center gap-2 text-sm text-on-surface-variant">
          <UserAvatar person={suggestion.assignee} size="xs" />
          Phân công: {suggestion.assignee.name}
        </p>

        {approved ? (
          <p className="mt-4 flex items-center gap-1.5 text-sm font-semibold text-success">
            <CircleCheck className="size-4" />
            Đã chấp thuận — task đã lên Task Board
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
            <Button
              size="lg"
              onClick={() => {
                setApproved(true)
                toast.success("Đã tạo task chính thức", {
                  description: suggestion.title,
                })
              }}
            >
              Chấp thuận
            </Button>
            <Button
              asChild
              size="lg"
              variant="tonal"
              className="bg-surface-highest px-4 text-on-surface-variant hover:bg-surface-high"
            >
              <Link href="/review">Chỉnh sửa</Link>
            </Button>
          </div>
        )}
      </div>

      <Button asChild variant="tonal" size="xl" className="mt-4 h-11 w-full rounded-xl">
        <Link href="/review">Xem toàn bộ 3 đề xuất</Link>
      </Button>
    </Card>
  )
}
