import { cn } from "cn"

export function PageHeader({
  title,
  accent = false,
  badge,
  actions,
  eyebrow,
  className,
}: {
  title: string
  /** Vạch màu chính bên trái tiêu đề. */
  accent?: boolean
  badge?: React.ReactNode
  actions?: React.ReactNode
  eyebrow?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between",
        className
      )}
    >
      <div className="min-w-0 space-y-1.5">
        {eyebrow}
        <div className="flex flex-wrap items-center gap-3">
          {accent && (
            <span aria-hidden className="h-8 w-1.5 rounded-full bg-primary" />
          )}
          <h1 className="font-heading text-[28px] leading-tight font-bold tracking-tight sm:text-[32px]">
            {title}
          </h1>
          {badge}
        </div>
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </div>
  )
}

export function SectionHeading({
  title,
  badge,
  action,
  className,
}: {
  title: string
  badge?: React.ReactNode
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-x-4 gap-y-2",
        className
      )}
    >
      <div className="flex items-center gap-3">
        <span aria-hidden className="h-6 w-1.5 rounded-full bg-primary" />
        <h2 className="font-heading text-xl font-semibold tracking-tight">
          {title}
        </h2>
        {badge}
      </div>
      {action}
    </div>
  )
}
