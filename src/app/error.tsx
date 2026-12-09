"use client" // Error boundary phải là Client Component.

import { ErrorContent } from "@/components/shared/error-content"

/**
 * Lỗi ở tầng ngoài cùng dưới root layout, kể cả khi layout của nhóm (app) hay
 * (auth) hỏng (vd. AppShell lỗi): error.tsx trong nhóm không bắt được lỗi của
 * chính layout cùng cấp. Nền giống trang 404 gốc.
 */
export default function RootError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <main className="flex min-h-svh flex-col auth-backdrop">
      <ErrorContent error={error} retry={retry} homeHref="/dashboard" homeLabel="Về Tổng quan" />
    </main>
  )
}
