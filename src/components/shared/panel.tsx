import Link from "next/link"
import { cn } from "cn"

/** Thẻ trắng có viền, phần đầu và thân tách bằng đường kẻ — `.card` trong mockup. */
export function Panel({ className, ...props }: React.ComponentProps<"section">) {
  return (
    <section
      className={cn(
        "min-w-0 overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-card",
        className
      )}
      {...props}
    />
  )
}

export function PanelHeader({
  title,
  count,
  children,
  className,
}: {
  title: React.ReactNode
  count?: number
  /** Nội dung căn phải: nút, liên kết, nhãn. */
  children?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex flex-wrap items-center gap-2.5 border-b px-4.5 py-3.5", className)}>
      {typeof title === "string" ? <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2> : title}
      {count !== undefined && <CountChip>{count}</CountChip>}
      {children && <div className="ml-auto flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}

export function PanelBody({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("px-4.5 py-4", className)} {...props} />
}

export function CountChip({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "rounded-full bg-muted px-2 py-px text-[11px] font-bold text-muted-foreground tabular-nums",
        className
      )}
      {...props}
    />
  )
}

/** Danh sách hàng có kẻ ngang giữa các hàng. */
export function RowList({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("flex flex-col divide-y", className)} {...props} />
}

export const rowClass =
  "flex min-w-0 items-center gap-3 px-4.5 py-3 text-left outline-none focus-visible:bg-muted"

export const rowLinkClass = cn(rowClass, "transition-colors hover:bg-muted")

export function RowTitle({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("min-w-0 flex-1 truncate font-semibold", className)} {...props} />
}

/** Thẻ tóm tắt trên dashboard: tiêu đề, "Xem tất cả" và tối đa vài hàng. */
export function ListPanel({
  title,
  href,
  count,
  empty = "Không có mục nào",
  children,
}: {
  title: string
  href?: string
  count?: number
  empty?: string
  children: React.ReactNode
}) {
  const hasRows = Array.isArray(children) ? children.length > 0 : !!children
  return (
    <Panel>
      <PanelHeader title={title} count={count}>
        {href && (
          <Link
            href={href}
            className="rounded-md px-2 py-1 text-[12.5px] font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            Xem tất cả
          </Link>
        )}
      </PanelHeader>
      <RowList>{hasRows ? children : <p className="px-4.5 py-3 text-muted-foreground">{empty}</p>}</RowList>
    </Panel>
  )
}
