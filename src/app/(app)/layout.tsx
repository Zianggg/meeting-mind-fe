import type { Metadata } from "next"
import { cookies } from "next/headers"

import { AppShell } from "@/components/layout/app-shell"
import { ROLE_COOKIE, parseRole } from "@/lib/session"

/**
 * Mọi trang trong app cần đăng nhập, nội dung là dữ liệu riêng của workspace:
 * không cho máy tìm kiếm lập chỉ mục (trang con không đặt `robots` nên thừa hưởng).
 */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const role = parseRole((await cookies()).get(ROLE_COOKIE)?.value) ?? "pm"
  return <AppShell initialRole={role}>{children}</AppShell>
}
