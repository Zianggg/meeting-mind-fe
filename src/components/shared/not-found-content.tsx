import Link from "next/link"
import { SearchX } from "lucide-react"

import { Button } from "@/components/ui/button"

export function NotFoundContent() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-20 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-primary-soft text-primary-text">
        <SearchX className="size-7" />
      </span>
      <p className="font-mono text-sm font-semibold text-faint">404</p>
      <h1 className="text-2xl font-bold tracking-tight">Không tìm thấy trang</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        Đường dẫn không tồn tại hoặc bạn không có quyền xem nội dung này.
      </p>
      <Button asChild size="lg">
        <Link href="/dashboard">Về Tổng quan</Link>
      </Button>
    </div>
  )
}
