import { cn } from "cn"

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-[10px] bg-linear-to-br from-[#8FB3FF] to-[#4C7CEB] shadow-glow",
        className
      )}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 17V7l4.5 6L12 7l3.5 6L20 7v10" />
      </svg>
    </span>
  )
}

export function Logo({ className, textClassName }: { className?: string; textClassName?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      <b className={cn("text-[16.5px] font-bold tracking-tight text-foreground", textClassName)}>MeetingMind</b>
    </span>
  )
}
