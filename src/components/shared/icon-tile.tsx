import type { LucideIcon } from "lucide-react"
import { cn } from "cn"

const toneClass = {
  muted: "bg-surface-low text-primary",
  soft: "bg-surface-high text-primary",
  info: "bg-secondary text-secondary-foreground",
  danger: "bg-danger-container text-destructive",
  solid: "bg-primary text-primary-foreground",
  brand: "bg-brand-soft text-brand",
} as const

const sizeClass = {
  sm: "size-8 rounded-lg [&_svg]:size-4",
  md: "size-10 rounded-xl [&_svg]:size-5",
  lg: "size-12 rounded-xl [&_svg]:size-6",
} as const

export type IconTileTone = keyof typeof toneClass

export function IconTile({
  icon: Icon,
  tone = "muted",
  size = "md",
  className,
}: {
  icon: LucideIcon
  tone?: IconTileTone
  size?: keyof typeof sizeClass
  className?: string
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center",
        toneClass[tone],
        sizeClass[size],
        className
      )}
    >
      <Icon />
    </span>
  )
}
