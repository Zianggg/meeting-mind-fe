import type { Metadata } from "next"

import { RegisterForm } from "@/components/auth/register-form"

export const metadata: Metadata = {
  title: "Đăng ký",
  description:
    "Tạo tài khoản MeetingMind miễn phí để ghi âm cuộc họp, nhận biên bản tự động và danh sách việc cần làm có nguồn.",
  alternates: { canonical: "/register" },
}

/** `?invite=` từ link mời trong email: đăng nhập / đăng ký xong thì vào workspace được mời. */
export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const { invite, email } = await searchParams
  return <RegisterForm invite={typeof invite === "string" ? invite : undefined} email={typeof email === "string" ? email : undefined} />
}
