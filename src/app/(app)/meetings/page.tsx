import type { Metadata } from "next"
import { ChartPie, CircleCheck, ListChecks, TrendingUp, Video } from "lucide-react"

import { MeetingsTable } from "@/components/meetings/meetings-table"
import { PageHeader } from "@/components/shared/page-header"
import { RagBanner } from "@/components/shared/rag-banner"
import { StatCard, StatValue } from "@/components/shared/stat-card"
import { Progress } from "@/components/ui/progress"
import { meetingStats as stats } from "@/lib/data/meetings"

export const metadata: Metadata = { title: "Danh sách cuộc họp" }

export default function MeetingsPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Danh sách cuộc họp" />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Tổng số phiên ghi" icon={Video}>
          <p className="flex items-baseline gap-2">
            <StatValue>{stats.sessions.value}</StatValue>
            <span className="flex items-center gap-1 text-xs font-semibold text-primary">
              <TrendingUp className="size-3.5" />
              {stats.sessions.delta}
            </span>
          </p>
          <Progress
            value={stats.sessions.progress}
            aria-label="Tỷ lệ phiên ghi so với mục tiêu"
            className="h-1.5 bg-surface-container"
          />
        </StatCard>

        <StatCard label="Đã lập biên bản AI" icon={CircleCheck} iconTone="info">
          <p className="flex items-baseline gap-2">
            <StatValue>{stats.minutes.value}</StatValue>
            <span className="text-xs font-semibold text-on-surface-variant">
              / {stats.minutes.total} hoàn tất
            </span>
          </p>
          <Progress
            value={stats.minutes.progress}
            aria-label="Tỷ lệ cuộc họp đã có biên bản"
            className="h-1.5 bg-surface-container"
            indicatorClassName="bg-tertiary"
          />
        </StatCard>

        <StatCard label="Action Items trích xuất" icon={ListChecks} iconTone="info">
          <p className="flex items-baseline gap-2">
            <StatValue>{stats.actionItems.value}</StatValue>
            <span className="text-xs font-semibold text-primary">
              {stats.actionItems.pending} việc cần duyệt
            </span>
          </p>
          <Progress
            value={stats.actionItems.progress}
            aria-label="Tỷ lệ action item đã duyệt"
            className="h-1.5 bg-surface-container"
          />
        </StatCard>

        <StatCard label="Tổng giờ họp ghi nhận" icon={ChartPie} iconTone="info">
          <p className="flex items-baseline gap-2">
            <StatValue>{stats.hours.value}</StatValue>
            <span className="text-xs leading-tight font-semibold text-on-surface-variant">
              Độ chính xác: {stats.hours.accuracy}
            </span>
          </p>
          <Progress
            value={stats.hours.progress}
            aria-label="Độ chính xác nhận dạng"
            className="h-1.5 bg-surface-container"
          />
        </StatCard>
      </div>

      <MeetingsTable />

      <RagBanner />
    </div>
  )
}
