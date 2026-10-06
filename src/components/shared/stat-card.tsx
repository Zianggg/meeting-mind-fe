import type { LucideIcon } from "lucide-react"
import { cn } from "cn"

import { IconTile, type IconTileTone } from "@/components/shared/icon-tile"
import { Card } from "@/components/ui/card"

export function StatCard({
  label,
  icon,
  iconTone = "muted",
  children,
  className,
}: {
  label: string
  icon: LucideIcon
  iconTone?: IconTileTone
  children: React.ReactNode
  className?: string
}) {
  return (
    <Card className={cn("gap-0 p-5 lg:p-6", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="pt-2 text-sm font-medium text-on-surface-variant">
          {label}
        </p>
        <IconTile icon={icon} tone={iconTone} />
      </div>
      <div className="mt-3 flex flex-1 flex-col gap-3">{children}</div>
    </Card>
  )
}

export function StatValue({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "font-heading text-[32px] leading-none font-bold tracking-tight",
        className
      )}
      {...props}
    />
  )
}
