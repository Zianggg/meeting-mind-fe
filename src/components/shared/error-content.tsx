"use client"

import { useEffect } from "react"
import Link from "next/link"
import { RotateCcw, TriangleAlert } from "lucide-react"

import { Button } from "@/components/ui/button"

/**
 * Nội dung chung của các trang lỗi (error.tsx): cùng bố cục với NotFoundContent.
 * `retry` do Next truyền vào error boundary: tải lại dữ liệu của đoạn route lỗi
 * rồi vẽ lại, không phải tải lại cả trang.
 */
export function ErrorContent({
  error,
  retry,
  homeHref,
  homeLabel,
}: {
  error: Error & { digest?: string }
  retry: () => void
  homeHref: string
  homeLabel: string
}) {
  useEffect(() => {
    // Ghi ra console để còn dò lỗi; bản production chỉ có digest khớp với log máy chủ.
    console.error(error)
  }, [error])

  return (
    <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-20 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-bad-soft text-bad">
        <TriangleAlert className="size-7" />
      </span>
      <h1 className="text-2xl font-bold tracking-tight">Đã có lỗi xảy ra</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        Trang chưa hiển thị được. Bạn thử lại, nếu vẫn lỗi thì quay về trang chính hoặc báo quản trị viên.
      </p>
      {error.digest && <p className="font-mono text-xs text-faint">Mã lỗi: {error.digest}</p>}
      <div className="flex flex-wrap justify-center gap-2">
        <Button size="lg" onClick={() => retry()}>
          <RotateCcw /> Thử lại
        </Button>
        <Button asChild size="lg" variant="soft">
          <Link href={homeHref}>{homeLabel}</Link>
        </Button>
      </div>
    </div>
  )
}
