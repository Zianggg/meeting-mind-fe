import { cn } from "cn"

import { Card } from "@/components/ui/card"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { weeklyActivity } from "@/lib/data/projects"
import { ToastButton } from "@/components/shared/toast-button"

const CHART_HEIGHT = 56

export function WeeklyActivityCard() {
  const days = weeklyActivity.meetingsPerDay
  const max = Math.max(...days.map((day) => day.value))

  return (
    <Card className="gap-0 p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-heading text-[15px] font-semibold">Hoạt động tuần qua</h2>
        <ToastButton
          variant="link"
          size="xs"
          className="h-auto px-0 font-semibold"
          tone="info"
          message="Báo cáo hoạt động tuần"
          description="Luồng này chưa có màn hình trong bản mockup."
        >
          Xem chi tiết
        </ToastButton>
      </div>

      <dl className="mt-4 space-y-2.5 text-[13px]">
        {weeklyActivity.stats.map((stat) => (
          <div key={stat.label} className="flex items-center justify-between gap-3">
            <dt className="text-on-surface-variant">{stat.label}</dt>
            <dd className="font-semibold">{stat.value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-5">
        <p className="mb-2 text-xs text-outline">Số cuộc họp mỗi ngày</p>
        <div
          role="group"
          aria-label="Số cuộc họp mỗi ngày trong tuần qua"
          className="grid grid-cols-6 items-end gap-2 border-b border-border"
          style={{ height: CHART_HEIGHT + 16 }}
        >
          {days.map((day) => (
            <Tooltip key={day.day}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label={`${day.day}: ${day.value} cuộc họp`}
                  className="group flex h-full flex-col items-center justify-end gap-1 rounded-t-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {day.peak && (
                    <span className="text-[11px] leading-none font-semibold text-foreground">
                      {day.value}
                    </span>
                  )}
                  <span
                    className={cn(
                      "w-full max-w-6 rounded-t-[4px] transition-colors",
                      day.peak
                        ? "bg-primary group-hover:bg-primary/85"
                        : "bg-surface-high group-hover:bg-surface-highest"
                    )}
                    style={{ height: (day.value / max) * CHART_HEIGHT }}
                  />
                </button>
              </TooltipTrigger>
              <TooltipContent side="top">
                <span className="font-semibold">{day.value} cuộc họp</span>
                <span className="opacity-80"> · {day.day}</span>
              </TooltipContent>
            </Tooltip>
          ))}
        </div>
        <div aria-hidden className="mt-1.5 grid grid-cols-6 gap-2 text-center text-[11px] font-medium text-outline">
          {days.map((day) => (
            <span key={day.day} className={cn(day.peak && "font-semibold text-foreground")}>
              {day.day}
            </span>
          ))}
        </div>
      </div>
    </Card>
  )
}
