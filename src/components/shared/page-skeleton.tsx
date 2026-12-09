import { Skeleton } from "@/components/ui/skeleton"

/*
 * Khung chờ cho loading.tsx: hiện ngay khi chuyển trang (Next nạp trước phần này
 * khi prefetch) trong lúc máy chủ trả phần còn lại của route. Không dùng hook
 * nên là Server Component, không thêm JS phía trình duyệt.
 */

/** Trang danh sách: tiêu đề, hàng bộ lọc, một thẻ nhiều hàng. */
export function PageSkeleton() {
  return (
    <div aria-busy aria-label="Đang tải trang" className="flex flex-col gap-4.5">
      <Skeleton className="h-8 w-56" />
      <div className="flex gap-2">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-9 w-28" />
      </div>
      <div className="rounded-2xl border bg-card p-4.5 shadow-card">
        <div className="flex flex-col gap-3.5">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="size-9 shrink-0 rounded-[10px]" />
              <div className="flex flex-1 flex-col gap-1.5">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/** Trang chi tiết (cuộc họp, dự án): ô ngày + tiêu đề, dải tab, thân thẻ. */
export function DetailSkeleton() {
  return (
    <div aria-busy aria-label="Đang tải trang" className="flex flex-col gap-4.5">
      <div className="flex items-center gap-3.5">
        <Skeleton className="size-14 rounded-2xl" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-7 w-2/3 max-w-md" />
          <Skeleton className="h-4 w-1/2 max-w-xs" />
        </div>
      </div>
      <Skeleton className="h-10 w-full max-w-lg rounded-xl" />
      <div className="grid gap-4.5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-3 rounded-2xl border bg-card p-4.5 shadow-card">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-4 w-full" />
          ))}
        </div>
        <div className="flex flex-col gap-3 rounded-2xl border bg-card p-4.5 shadow-card">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </div>
      </div>
    </div>
  )
}
