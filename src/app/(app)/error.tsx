"use client" // Error boundary phải là Client Component.

import { ErrorContent } from "@/components/shared/error-content"

/**
 * Lỗi khi vẽ một trang trong app: chỉ thay phần nội dung, sidebar và topbar
 * (AppShell trong layout) vẫn dùng được để đi trang khác.
 */
export default function AppError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <ErrorContent error={error} retry={retry} homeHref="/dashboard" homeLabel="Về Tổng quan" />
}
