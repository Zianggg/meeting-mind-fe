import type { Metadata } from "next"
import Link from "next/link"
import {
  ChevronRight,
  CircleCheck,
  ClipboardClock,
  Clock,
  Sparkles,
  SquareArrowOutUpRight,
  TrendingUp,
  TriangleAlert,
} from "lucide-react"

import { AiQueueCard } from "@/components/dashboard/ai-queue-card"
import { RecentMeetingsCard } from "@/components/dashboard/recent-meetings-card"
import { UpcomingMeetingCard } from "@/components/dashboard/upcoming-meeting-card"
import { RiskAlertItem } from "@/components/risks/risk-alert-item"
import { PageHeader, SectionHeading } from "@/components/shared/page-header"
import { RagBanner } from "@/components/shared/rag-banner"
import { StatCard, StatValue } from "@/components/shared/stat-card"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { riskAlerts } from "@/lib/data/risks"

export const metadata: Metadata = { title: "Dashboard" }

const linkClass =
  "flex items-center gap-1 rounded-sm text-sm font-semibold text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"

export default function DashboardPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Dashboard" />

      <div className="grid gap-6 md:grid-cols-3">
        <StatCard label="Tổng thời lượng họp" icon={Clock}>
          <StatValue>14h 30m</StatValue>
          <p className="flex items-center gap-1.5 text-xs text-outline">
            <span className="flex items-center gap-1 font-semibold text-primary">
              <TrendingUp className="size-4" />
              +12%
            </span>
            so với tuần trước
          </p>
        </StatCard>

        <StatCard label="Tỷ lệ hoàn thành task" icon={CircleCheck}>
          <div className="flex items-end justify-between gap-2">
            <StatValue>84.6%</StatValue>
            <span className="text-xs text-on-surface-variant tabular-nums">
              22/26 task
            </span>
          </div>
          <Progress
            value={84.6}
            aria-label="Tỷ lệ hoàn thành task"
            className="h-2 bg-surface-container"
          />
        </StatCard>

        <StatCard label="Đề xuất AI chờ duyệt" icon={Sparkles}>
          <div className="flex items-center gap-2.5">
            <StatValue className="text-primary">3 mục</StatValue>
            <Badge variant="secondary" className="font-semibold">
              Cần xử lý
            </Badge>
          </div>
          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            2 tasks • 1 kiến trúc
            <ClipboardClock className="size-4.5 text-primary" />
          </div>
        </StatCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(300px,340px)]">
        <div className="flex min-w-0 flex-col gap-6">
          <section className="flex flex-col gap-4">
            <SectionHeading
              title="Cuộc họp sắp tới"
              badge={<Badge variant="soft">1 phiên họp</Badge>}
              action={
                <Link href="/meetings" className={linkClass}>
                  Mở Lịch họp
                  <ChevronRight className="size-4" />
                </Link>
              }
            />
            <UpcomingMeetingCard />
          </section>

          <section className="flex flex-col gap-4">
            <SectionHeading
              title="Cuộc họp vừa xử lý gần đây"
              action={
                <Link href="/meetings" className={linkClass}>
                  Toàn bộ kho lưu trữ
                  <SquareArrowOutUpRight className="size-4" />
                </Link>
              }
            />
            <RecentMeetingsCard />
          </section>
        </div>

        <div className="grid content-start gap-6 md:grid-cols-2 xl:grid-cols-1">
          <AiQueueCard />

          <Card className="gap-0 p-5 ring-danger-container sm:p-6">
            <h2 className="flex items-center gap-2 font-heading text-lg font-semibold tracking-tight text-destructive">
              <TriangleAlert className="size-5" />
              Cảnh báo rủi ro & Tiến độ
            </h2>
            <RiskAlertItem alert={riskAlerts[0]} className="mt-4" />
          </Card>
        </div>
      </div>

      <RagBanner />
    </div>
  )
}
