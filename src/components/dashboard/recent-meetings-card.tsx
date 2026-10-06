import Link from "next/link"
import { cn } from "cn"

import { IconTile } from "@/components/shared/icon-tile"
import { Card } from "@/components/ui/card"
import { recentMeetings } from "@/lib/data/meetings"

export function RecentMeetingsCard() {
  return (
    <Card className="gap-0 p-2">
      <ul className="divide-y divide-border/70">
        {recentMeetings.map((meeting) => (
          <li key={meeting.id}>
            <Link
              href={`/meetings/${meeting.id}`}
              className="flex items-center gap-4 rounded-xl px-3 py-4 transition-colors outline-none hover:bg-surface-low focus-visible:ring-3 focus-visible:ring-ring/50 sm:px-4"
            >
              <IconTile
                icon={meeting.icon}
                tone={meeting.iconTone}
                className={cn(
                  meeting.processing && "motion-safe:[&_svg]:animate-spin"
                )}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-heading text-[15px] font-medium">
                  {meeting.title}
                </p>
                <p className="mt-0.5 text-xs font-semibold tracking-wide text-outline">
                  {meeting.team} • {meeting.duration}
                  {meeting.processing && (
                    <span className="sr-only"> — AI đang xử lý</span>
                  )}
                </p>
              </div>
              <span className="hidden shrink-0 font-mono text-[13px] text-on-surface-variant sm:block">
                {meeting.when}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}
