import type { LucideIcon } from "lucide-react"
import { cn } from "cn"

import { CountUp } from "@/components/charts/charts"
import { Panel } from "@/components/shared/panel"

export type Tone = "primary" | "ai" | "ok" | "warn" | "bad"

export const toneSoftClass: Record<Tone, string> = {
  primary: "bg-primary-soft text-primary-text",
  ai: "bg-ai-soft text-ai",
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
}

export function KpiCard({
  label,
  value,
  icon: Icon,
  tone = "primary",
}: {
  label: string
  value: React.ReactNode
  icon: LucideIcon
  tone?: Tone
}) {
  return (
    <Panel className="flex items-center gap-3.5 px-4 py-3.5">
      <span className={cn("grid size-8.5 shrink-0 place-items-center rounded-lg", toneSoftClass[tone])}>
        <Icon className="size-4.5" />
      </span>
      <span>
        <span className="block text-[12.5px] font-medium text-muted-foreground">{label}</span>
        <span className="block text-2xl leading-tight font-bold tracking-tight tabular-nums">
          {typeof value === "number" ? <CountUp value={value} /> : value}
        </span>
      </span>
    </Panel>
  )
}
