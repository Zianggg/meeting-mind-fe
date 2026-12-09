import { PageSkeleton } from "@/components/shared/page-skeleton"

/**
 * Hiện ngay khi chuyển giữa các trang trong app (nằm trong AppShell nên sidebar,
 * topbar vẫn tương tác được) trong lúc máy chủ trả phần trang mới.
 */
export default function AppLoading() {
  return <PageSkeleton />
}
