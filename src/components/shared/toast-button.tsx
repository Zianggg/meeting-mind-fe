"use client"

import { toast } from "sonner"

import { Button } from "@/components/ui/button"

/** Nút cho thao tác mô phỏng: hiện thông báo thay vì gọi API thật. */
export function ToastButton({
  message,
  description,
  tone = "success",
  ...props
}: React.ComponentProps<typeof Button> & {
  message: string
  description?: string
  tone?: "success" | "info"
}) {
  return (
    <Button
      {...props}
      onClick={() => toast[tone](message, { description })}
    />
  )
}
