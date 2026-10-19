import type { LucideIcon } from "lucide-react"
import { cn } from "cn"

export function EmptyState({
  icon: Icon,
  title,
  description,
  children,
  className,
}: {
  icon?: LucideIcon
  title: string
  description?: React.ReactNode
  children?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("grid place-items-center gap-2.5 px-5 py-11 text-center text-muted-foreground", className)}>
      {Icon && (
        <span className="grid size-13 place-items-center rounded-2xl bg-primary-soft text-primary-text">
          <Icon className="size-6" />
        </span>
      )}
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      {description && <p className="max-w-md text-[13px]">{description}</p>}
      {children && <div className="flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  )
}
