import { Skeleton } from "@/components/ui/skeleton"

/** Khung thẻ form (đăng nhập, đăng ký, mật khẩu, lời mời) trong lúc trang tải. */
export default function AuthLoading() {
  return (
    <div
      aria-busy
      aria-label="Đang tải"
      className="flex flex-col gap-3.5 rounded-[22px] border-t-4 border-primary bg-card p-7.5 shadow-[0_30px_60px_-24px_rgb(20_30_58/0.3)]"
    >
      <Skeleton className="mx-auto h-3 w-32" />
      <Skeleton className="mx-auto h-7 w-40" />
      <Skeleton className="h-10.5 w-full rounded-xl" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
    </div>
  )
}
