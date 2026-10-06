"use client"

import { useState } from "react"
import Link from "next/link"
import { CircleCheck } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"

import type { RiskAlert } from "@/lib/data/risks"

type AlertState = "open" | "acknowledged" | "dismissed"

export function RiskAlertItem({
  alert,
  className,
}: {
  alert: RiskAlert
  className?: string
}) {
  const [state, setState] = useState<AlertState>("open")

  return (
    <div
      className={cn(
        "rounded-xl p-4 text-sm leading-relaxed",
        alert.severity === "danger" ? "bg-live-container" : "bg-warning-container",
        className
      )}
    >
      <p
        className={cn(
          "font-semibold",
          alert.severity === "danger" ? "text-destructive" : "text-warning"
        )}
      >
        {alert.title}
      </p>
      <p className="mt-1">Quy tắc: {alert.rule}</p>
      <p>Dữ liệu: {alert.data}</p>

      {state === "open" ? (
        <div className="mt-3 flex flex-wrap items-center gap-x-1.5 text-[13px] font-semibold text-primary">
          <span>PM:</span>
          <button
            type="button"
            className="rounded-sm hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            onClick={() => {
              setState("acknowledged")
              toast.success("Đã xác nhận cảnh báo", { description: alert.data })
            }}
          >
            Xác nhận
          </button>
          <span aria-hidden>·</span>
          <button
            type="button"
            className="rounded-sm hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            onClick={() => {
              setState("dismissed")
              toast("Đã bỏ qua cảnh báo", {
                action: { label: "Hoàn tác", onClick: () => setState("open") },
              })
            }}
          >
            Bỏ qua
          </button>
          <span aria-hidden>·</span>
          <Link
            href="/tasks"
            className="rounded-sm hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            Điều chỉnh
          </Link>
        </div>
      ) : (
        <p className="mt-3 flex items-center gap-1.5 text-[13px] font-semibold text-on-surface-variant">
          {state === "acknowledged" ? (
            <>
              <CircleCheck className="size-4 text-success" />
              PM đã xác nhận — đang theo dõi
            </>
          ) : (
            <>
              Đã bỏ qua ·{" "}
              <button
                type="button"
                className="text-primary hover:underline"
                onClick={() => setState("open")}
              >
                Hoàn tác
              </button>
            </>
          )}
        </p>
      )}
    </div>
  )
}
