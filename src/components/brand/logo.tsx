import { AudioLines } from "lucide-react"
import { cn } from "cn"

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-primary-container to-primary text-primary-foreground shadow-sm",
        className
      )}
    >
      <AudioLines className="size-5" strokeWidth={2.25} />
    </span>
  )
}

/** Logo trên trang đăng nhập/đăng ký: chữ "Mind" tô màu thương hiệu. */
export function BrandWordmark({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <LogoMark className="size-9 from-tertiary to-brand" />
      <span className="font-heading text-lg font-bold tracking-tight text-foreground">
        Meeting<span className="text-brand">Mind</span>
      </span>
    </span>
  )
}

/** Logo trong sidebar ứng dụng. */
export function WorkspaceLogo({
  className,
  textClassName,
}: {
  className?: string
  textClassName?: string
}) {
  return (
    <span className={cn("flex items-center gap-3", className)}>
      <LogoMark />
      <span className={cn("flex min-w-0 flex-col leading-tight", textClassName)}>
        <span className="font-heading text-[17px] font-bold tracking-tight text-foreground">
          MeetingMind
        </span>
        <span className="text-xs font-semibold text-primary">AI Workspace</span>
      </span>
    </span>
  )
}
