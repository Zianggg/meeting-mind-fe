import type { Metadata } from "next"

import { ResetPasswordForm } from "@/components/auth/reset-password-form"

export const metadata: Metadata = { title: "Đặt lại mật khẩu" }

/** Không có `?token=`: nhập email để nhận link. Có token (link trong email): đặt mật khẩu mới. */
export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token } = await searchParams
  return <ResetPasswordForm token={typeof token === "string" ? token : undefined} />
}
