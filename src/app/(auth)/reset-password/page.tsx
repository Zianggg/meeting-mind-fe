import type { Metadata } from "next"

import { ResetPasswordForm } from "@/components/auth/reset-password-form"

/** Trang tiện ích, link trong email mang token: không lập chỉ mục. */
export const metadata: Metadata = { title: "Đặt lại mật khẩu", robots: { index: false, follow: false } }

/** Không có `?token=`: nhập email để nhận link. Có token (link trong email): đặt mật khẩu mới. */
export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token } = await searchParams
  return <ResetPasswordForm token={typeof token === "string" ? token : undefined} />
}
