"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Sparkles, SquareKanban, TriangleAlert } from "lucide-react"
import { cn } from "cn"

import { useReview } from "@/components/review/review-provider"
import { riskAlerts } from "@/lib/data/risks"

export function ReviewTabs() {
  const pathname = usePathname()
  const { pending, boardTotal } = useReview()

  const tabs = [
    {
      href: "/review",
      label: "Hàng đợi AI cần duyệt",
      icon: Sparkles,
      count: pending.length,
      countClass: "bg-tertiary text-foreground",
    },
    {
      href: "/tasks",
      label: "Task Board (Kanban theo dõi)",
      icon: SquareKanban,
      count: boardTotal,
      countClass: "bg-surface-high text-on-surface-variant",
    },
    {
      href: "/risks",
      label: "Cảnh báo rủi ro & Chặn",
      icon: TriangleAlert,
      count: riskAlerts.length,
      countClass: "bg-danger-container text-on-danger-container",
      iconClass: "text-destructive",
    },
  ]

  return (
    <nav
      aria-label="Duyệt & công việc"
      className="grid gap-1.5 rounded-2xl bg-surface-low p-1.5 md:grid-cols-3"
    >
      {tabs.map((tab) => {
        const active = pathname === tab.href
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-12 items-center justify-center gap-2.5 rounded-xl px-3 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              active
                ? "bg-card font-semibold text-primary shadow-sm"
                : "bg-surface-container/60 font-medium text-on-surface-variant hover:bg-surface-container"
            )}
          >
            <tab.icon className={cn("size-4.5 shrink-0", tab.iconClass)} />
            <span className="truncate">{tab.label}</span>
            <span
              className={cn(
                "flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-semibold tabular-nums",
                tab.countClass
              )}
            >
              {tab.count}
            </span>
          </Link>
        )
      })}
    </nav>
  )
}
