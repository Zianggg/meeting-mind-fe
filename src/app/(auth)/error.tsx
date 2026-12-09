"use client" // Error boundary phải là Client Component.

import { ErrorContent } from "@/components/shared/error-content"

/** Lỗi ở trang đăng nhập / đăng ký / lời mời: giữ khung trang auth, cho thử lại. */
export default function AuthError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <div className="rounded-[22px] border bg-card shadow-card">
      <ErrorContent error={error} retry={retry} homeHref="/login" homeLabel="Về trang đăng nhập" />
    </div>
  )
}
