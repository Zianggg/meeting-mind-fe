import type { Metadata } from "next"
import Link from "next/link"

import { AuthCard } from "@/components/auth/auth-card"
import { LoginForm } from "@/components/auth/login-form"

export const metadata: Metadata = { title: "Đăng nhập" }

export default function LoginPage() {
  return (
    <AuthCard
      mode="login"
      eyebrow="Chào mừng trở lại"
      title="Đăng nhập"
      footer={
        <>
          Chưa có tài khoản?{" "}
          <Link href="/register" className="font-semibold text-brand hover:underline">
            Đăng ký miễn phí ngay
          </Link>
        </>
      }
    >
      <LoginForm />
    </AuthCard>
  )
}
