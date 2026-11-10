import type { Metadata } from "next"

import { LoginForm } from "@/components/auth/login-form"

export const metadata: Metadata = { title: "Đăng nhập" }

/** `?invite=` từ link mời trong email: đăng nhập / đăng ký xong thì vào workspace được mời. */
export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { invite } = await searchParams
  return <LoginForm invite={typeof invite === "string" ? invite : undefined} />
}
