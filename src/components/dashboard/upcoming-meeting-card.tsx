import Link from "next/link"
import { ArrowRight, Clock, ListChecks, Users, Video } from "lucide-react"

import { AvatarStack } from "@/components/shared/user-avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { upcomingMeeting as meeting } from "@/lib/data/meetings"

export function UpcomingMeetingCard() {
  const hidden = meeting.participantCount - meeting.participants.length

  return (
    <Card className="gap-0 p-5 ring-outline-variant/50 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="danger" className="h-6 gap-1.5 px-2.5 font-semibold">
              <span className="size-1.5 animate-pulse rounded-full bg-destructive" />
              {meeting.startsIn}
            </Badge>
            <Badge variant="neutral" className="h-6 rounded-md px-2.5">
              {meeting.projectName}
            </Badge>
          </div>
          <p className="flex items-center gap-1.5 font-mono text-[13px] text-outline">
            <Video className="size-4" />
            {meeting.platform}
          </p>
          <h3 className="font-heading text-lg font-semibold tracking-tight text-balance">
            {meeting.title}
          </h3>
        </div>

        <div className="flex shrink-0 flex-row-reverse items-center justify-between gap-4 sm:flex-col sm:items-end">
          <AvatarStack people={meeting.participants} extra={hidden} size="md" />
          <Button asChild size="xl" className="rounded-xl">
            <Link href={`/meetings/${meeting.id}`}>
              Tham gia & Ghi âm
              <ArrowRight data-icon="inline-end" />
            </Link>
          </Button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <span className="flex items-center gap-1.5 font-medium">
          <Clock className="size-4 text-outline" />
          {meeting.time}
        </span>
        <span className="flex items-center gap-1.5 text-on-surface-variant">
          <Users className="size-4" />
          {meeting.participantCount} người tham gia
        </span>
      </div>

      <div className="mt-5 flex items-center gap-3 rounded-xl bg-surface-low px-4 py-3 text-sm text-on-surface-variant">
        <ListChecks className="size-4 shrink-0 text-primary" />
        <p className="truncate">Mục tiêu: {meeting.goal}</p>
      </div>
    </Card>
  )
}
