import type { Metadata } from "next"
import Link from "next/link"

import { AuthCard } from "@/components/auth/auth-card"
import { RegisterForm } from "@/components/auth/register-form"

export const metadata: Metadata = { title: "Đăng ký" }

export default function RegisterPage() {
  return (
    <AuthCard
      mode="register"
      eyebrow="Tạo tài khoản mới"
      title="Đăng ký"
      footer={
        <>
          Đã có tài khoản?{" "}
          <Link href="/login" className="font-semibold text-brand hover:underline">
            Đăng nhập ngay
          </Link>
        </>
      }
    >
      <RegisterForm />
    </AuthCard>
  )
}
