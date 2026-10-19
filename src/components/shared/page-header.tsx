import { cn } from "cn"

export function PageHeader({
  title,
  badge,
  actions,
  className,
}: {
  title: React.ReactNode
  badge?: React.ReactNode
  actions?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("mb-4.5 flex flex-wrap items-center gap-3", className)}>
      <h1 className="text-2xl font-bold tracking-tight text-balance">{title}</h1>
      {badge}
      {actions && <div className="ml-auto flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

/** Hàng bộ lọc phía trên bảng. */
export function Toolbar({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("mb-3.5 flex flex-wrap items-center gap-2", className)} {...props} />
}
