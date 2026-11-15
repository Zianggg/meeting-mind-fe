"use client"

import { Info } from "lucide-react"
import type * as React from "react"
import { cn } from "cn"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

/**
 * Biểu tượng (i): di chuột (hoặc focus bằng bàn phím) vào thì hiện chú thích,
 * thay cho dòng chú thích luôn hiện dưới ô nhập.
 */
export function InfoHint({
  children,
  label = "Giải thích",
  className,
}: {
  children: React.ReactNode
  label?: string
  className?: string
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          // Nằm trong <label> của ô chọn: bấm vào (i) không được mở ô chọn.
          onClick={(e) => e.preventDefault()}
          className={cn(
            "inline-flex size-4 shrink-0 cursor-help items-center justify-center rounded-full text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
            className
          )}
        >
          <Info className="size-3.5" aria-hidden />
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs leading-relaxed text-pretty">
        {children}
      </TooltipContent>
    </Tooltip>
  )
}
