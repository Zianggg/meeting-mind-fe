import * as React from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "cn"

/** `<select>` gốc của trình duyệt, dùng cho bộ lọc và form ngắn. */
function NativeSelect({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <span data-slot="native-select-wrapper" className={cn("relative inline-flex min-w-0", className)}>
      <select
        data-slot="native-select"
        className="h-9 w-full min-w-0 appearance-none rounded-lg border border-input bg-card py-0 pr-8 pl-3 text-[13px] font-semibold outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
        {...props}
      />
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
      />
    </span>
  )
}

export { NativeSelect }
