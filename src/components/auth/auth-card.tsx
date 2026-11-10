import Link from "next/link"
import { cn } from "cn"


/** Khung thẻ đăng nhập/đăng ký: viền trên màu chính, tab chuyển hai form. */
export function AuthCard({
  eyebrow,
  title,
  active,
  query = "",
  children,
  ...props
}: {
  eyebrow: string
  title: string
  active: "login" | "register"
  /** Giữ tham số (vd. lời mời) khi chuyển giữa hai form. */
  query?: string
  children: React.ReactNode
} & Omit<React.ComponentProps<"form">, "title">) {
  return (
    <form
      className="flex flex-col gap-3.5 rounded-[22px] border-t-4 border-primary bg-card p-7.5 shadow-[0_30px_60px_-24px_rgb(20_30_58/0.3)]"
      {...props}
    >
      <span className="text-center text-xs font-bold tracking-widest text-primary-text uppercase">{eyebrow}</span>
      <h2 className="-mt-1.5 text-center text-[23px] font-semibold">{title}</h2>
      <nav className="flex gap-1 rounded-xl bg-muted p-1" aria-label="Chọn form">
        {(
          [
            ["login", "Đăng nhập", "/login"],
            ["register", "Đăng ký", "/register"],
          ] as const
        ).map(([key, label, href]) => (
          <Link
            key={key}
            href={`${href}${query}`}
            aria-current={active === key ? "page" : undefined}
            className={cn(
              "flex h-8.5 flex-1 items-center justify-center rounded-lg text-[13px] font-semibold text-muted-foreground",
              active === key && "bg-card text-primary-text shadow-card"
            )}
          >
            {label}
          </Link>
        ))}
      </nav>
      {children}
    </form>
  )
}
