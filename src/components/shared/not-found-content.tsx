import Link from "next/link"
import { SearchX } from "lucide-react"

import { Button } from "@/components/ui/button"

export function NotFoundContent() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-20 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-surface-high text-primary">
        <SearchX className="size-7" />
      </span>
      <p className="font-mono text-sm font-semibold text-outline">404</p>
      <h1 className="font-heading text-2xl font-bold tracking-tight">Không tìm thấy trang</h1>
      <p className="max-w-sm text-sm text-on-surface-variant">
        Đường dẫn không tồn tại hoặc bạn không có quyền xem nội dung này.
      </p>
      <Button asChild size="lg">
        <Link href="/dashboard">Về Dashboard</Link>
      </Button>
    </div>
  )
}
