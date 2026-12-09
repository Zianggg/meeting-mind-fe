"use client"

import Link from "next/link"
import { CalendarDays, CircleAlert, CircleCheck, Clock, Folder, Star, Users } from "lucide-react"

import {
  DeadlinePanel,
  MeetingsTrendPanel,
  MinutesPipelinePanel,
  ProjectMeetingsPanel,
  SourcePanel,
  TaskStatusPanel,
  WorkloadPanel,
} from "@/components/charts/widgets"
import { useWorkspaceStore } from "@/components/providers/workspace-store"
import { KpiCard } from "@/components/shared/kpi-card"
import { ListPanel, RowTitle, rowLinkClass } from "@/components/shared/panel"
import { AvatarStack } from "@/components/shared/person"
import { MeetingRow, RiskRow, TaskRow } from "@/components/shared/rows"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useViews } from "@/hooks/use-views"
import { TODAY, sourceLabel } from "@/lib/data/meetings"
import { ME, getPerson } from "@/lib/data/people"
import { getProject, projects } from "@/lib/data/projects"
import { workspaceMembers } from "@/lib/data/workspace"
import { addDays, longDate, nowTime, relativeDay, shortDate, weekday } from "@/lib/format"
import { roleProfiles } from "@/lib/permissions"
import { isOverdue } from "@/lib/risks"

/** Thứ Hai và Chủ nhật của tuần chứa TODAY. */
function currentWeek() {
  const sinceMonday = (new Date(`${TODAY}T00:00:00Z`).getUTCDay() + 6) % 7
  const start = addDays(TODAY, -sinceMonday)
  return [start, addDays(start, 6)] as const
}

export function DashboardView() {
  const role = useWorkspaceStore((s) => s.role)
  const v = useViews()
  const next = v.upcoming.find((m) => role !== "member" || m.participants.some((p) => p.userId === ME))

  const summary =
    role === "admin"
      ? [
          `${workspaceMembers.filter((m) => m.role !== "GUEST").length} thành viên`,
          `${projects.length} dự án`,
          `${v.pendingReviews.length + v.pendingMinutes.length} việc chờ duyệt`,
        ]
      : role === "member"
        ? [`${v.myTasks.filter((t) => t.status !== "done").length} việc đang mở`, `${v.myTasks.filter(isOverdue).length} quá hạn`]
        : [
            `${v.pendingReviews.length + v.pendingMinutes.length} việc chờ duyệt`,
            `${v.risks.length} cảnh báo`,
            `${v.meetings.filter((m) => m.date === TODAY).length} cuộc họp hôm nay`,
          ]

  return (
    <div className="flex flex-col gap-4.5">
      <div className="grid gap-4.5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="flex flex-col justify-center gap-2.5 rounded-[20px] border bg-linear-135 from-primary-pastel via-primary-soft via-45% to-card px-6.5 py-6">
          <Badge variant="info">{roleProfiles[role].label}</Badge>
          <h1 className="text-[28px] font-bold tracking-tight">Chào {getPerson(ME).shortName ?? getPerson(ME).name} 👋</h1>
          <span className="font-semibold text-muted-foreground">
            {weekday(TODAY)}, {longDate(TODAY)}
          </span>
          <div className="flex flex-wrap gap-2">
            {summary.map((s) => (
              <Badge key={s}>{s}</Badge>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-2.5 rounded-[20px] bg-linear-150 from-[#6E95F2] to-[#4C7CEB] px-5.5 py-5 text-white shadow-glow">
          {next ? (
            <>
              <span className="text-[11.5px] font-bold tracking-widest uppercase opacity-85">Cuộc họp tiếp theo</span>
              <b className="text-[19px] tracking-tight">{next.title}</b>
              <div className="flex flex-wrap items-center gap-3 text-[13px] font-semibold">
                <span>
                  {relativeDay(next.date)} · {next.time}
                  {next.date === TODAY && next.time < nowTime() && " · đã tới giờ"}
                </span>
                <span>{getProject(next.projectId)?.name}</span>
                <span>{sourceLabel[next.sourceType]}</span>
              </div>
              <AvatarStack ids={next.participants.map((p) => p.userId)} />
              <div className="mt-auto">
                <Button asChild size="sm" className="bg-white/20 shadow-none hover:bg-white/30">
                  <Link href={`/meetings/${next.id}`}>Xem chi tiết →</Link>
                </Button>
              </div>
            </>
          ) : (
            <span className="text-[11.5px] font-bold tracking-widest uppercase opacity-85">Không có cuộc họp sắp tới</span>
          )}
        </div>
      </div>

      {role === "admin" ? <AdminBlocks /> : role === "member" ? <MemberBlocks /> : <PmBlocks />}
    </div>
  )
}

const grid4 = "grid gap-4.5 grid-cols-2 xl:grid-cols-4"
const grid3 = "grid gap-4.5 md:grid-cols-2 xl:grid-cols-3"
/** Biểu đồ rộng chiếm 2/3 hàng, biểu đồ kèm theo 1/3. */
const wide = "md:col-span-2"

function PmBlocks() {
  const v = useViews()
  const [weekStart, weekEnd] = currentWeek()
  const week = v.meetings.filter((m) => m.date >= weekStart && m.date <= weekEnd).length
  const reviewByMeeting = [...new Set(v.pendingReviews.map((r) => r.meetingId))]
  const pending = [
    ...reviewByMeeting.map((id) => {
      const m = v.meetingById.get(id)!
      return (
        <Link key={`r-${id}`} href="/work/review" className={rowLinkClass}>
          <Badge variant="ai">{v.pendingReviews.filter((r) => r.meetingId === id).length} task</Badge>
          <RowTitle>
            {m.title} · {shortDate(m.date)}
          </RowTitle>
        </Link>
      )
    }),
    ...v.pendingMinutes.map((m) => (
      <Link key={`m-${m.id}`} href={`/meetings/${m.id}?tab=minutes`} className={rowLinkClass}>
        <Badge variant="warn">Biên bản</Badge>
        <RowTitle>
          {m.title} · {shortDate(m.date)}
        </RowTitle>
      </Link>
    )),
  ]
  const recent = v.meetings.filter((m) => m.date <= TODAY && m.phase !== "scheduled" && m.phase !== "bot_scheduled")

  return (
    <>
      <div className={grid4}>
        <KpiCard label="Cuộc họp tuần này" value={week} icon={CalendarDays} />
        <KpiCard label="Chờ bạn duyệt" value={v.pendingReviews.length + v.pendingMinutes.length} icon={Star} tone="ai" />
        <KpiCard label="Task đang mở" value={v.openTasks.length} icon={CircleCheck} tone="ok" />
        <KpiCard label="Quá hạn" value={v.tasks.filter(isOverdue).length} icon={Clock} tone="bad" />
      </div>
      <div className={grid3}>
        <ListPanel title="Lịch họp sắp tới" href="/meetings/upcoming">
          {v.upcoming.slice(0, 3).map((m) => (
            <MeetingRow key={m.id} meeting={m} />
          ))}
        </ListPanel>
        <ListPanel title="Chờ bạn duyệt" href="/work/review" count={pending.length}>
          {pending.slice(0, 3)}
        </ListPanel>
        <ListPanel title="Cảnh báo" href="/work/alerts" count={v.risks.length}>
          {v.risks.slice(0, 3).map((r) => (
            <RiskRow key={r.key} risk={r} />
          ))}
        </ListPanel>
      </div>
      <div className={grid3}>
        <MeetingsTrendPanel meetings={v.meetings} href="/meetings" className={wide} />
        <TaskStatusPanel tasks={v.tasks} />
      </div>
      <div className={grid3}>
        <DeadlinePanel tasks={v.tasks} className={wide} />
        <WorkloadPanel tasks={v.tasks} />
      </div>
      <div className="grid gap-4.5 md:grid-cols-2">
        <ListPanel title="Cuộc họp gần đây" href="/meetings/completed">
          {recent.slice(0, 3).map((m) => (
            <MeetingRow key={m.id} meeting={m} />
          ))}
        </ListPanel>
        <ListPanel title="Việc của tôi" href="/work/board">
          {v.myTasks
            .filter((t) => t.status !== "done")
            .slice(0, 3)
            .map((t) => (
              <TaskRow key={t.id} task={t} />
            ))}
        </ListPanel>
      </div>
    </>
  )
}

function MemberBlocks() {
  const v = useViews()
  const mine = v.myTasks.filter((t) => t.status !== "done")
  const myMeetings = v.upcoming.filter((m) => m.participants.some((p) => p.userId === ME))
  const weekEnd = addDays(TODAY, 6)
  return (
    <>
      <div className={grid4}>
        <KpiCard label="Việc của tôi" value={mine.length} icon={CircleCheck} />
        <KpiCard
          label="Đến hạn 7 ngày tới"
          value={mine.filter((t) => t.deadline && t.deadline >= TODAY && t.deadline <= weekEnd).length}
          icon={CalendarDays}
          tone="warn"
        />
        <KpiCard label="Quá hạn" value={mine.filter(isOverdue).length} icon={Clock} tone="bad" />
        <KpiCard label="Cuộc họp sắp tới" value={myMeetings.length} icon={CalendarDays} tone="ai" />
      </div>
      <div className={grid3}>
        <DeadlinePanel tasks={v.myTasks} className={wide} />
        <TaskStatusPanel tasks={v.myTasks} title="Việc của tôi theo trạng thái" />
      </div>
      <div className={grid3}>
        <ListPanel title="Việc của tôi" href="/work/board">
          {mine.slice(0, 3).map((t) => (
            <TaskRow key={t.id} task={t} />
          ))}
        </ListPanel>
        <ListPanel title="Lịch họp của tôi" href="/meetings/upcoming">
          {myMeetings.slice(0, 3).map((m) => (
            <MeetingRow key={m.id} meeting={m} />
          ))}
        </ListPanel>
        <ListPanel title="Cuộc họp gần đây" href="/meetings/completed">
          {v.meetings
            .filter((m) => m.phase === "completed")
            .slice(0, 3)
            .map((m) => (
              <MeetingRow key={m.id} meeting={m} />
            ))}
        </ListPanel>
      </div>
    </>
  )
}

function AdminBlocks() {
  const v = useViews()
  const monthStart = `${TODAY.slice(0, 7)}-01`

  return (
    <>
      <div className={grid4}>
        <KpiCard label="Thành viên" value={workspaceMembers.filter((m) => m.role !== "GUEST").length} icon={Users} />
        <KpiCard label="Dự án" value={projects.length} icon={Folder} tone="ok" />
        <KpiCard label="Cuộc họp tháng này" value={v.meetings.filter((m) => m.date >= monthStart).length} icon={CalendarDays} tone="ai" />
        <KpiCard label="Bản ghi lỗi" value={v.meetings.filter((m) => m.phase === "failed").length} icon={CircleAlert} tone="bad" />
      </div>
      <div className={grid3}>
        <MeetingsTrendPanel meetings={v.meetings} href="/meetings" className={wide} />
        <TaskStatusPanel tasks={v.tasks} />
      </div>
      <div className={grid3}>
        <ProjectMeetingsPanel meetings={v.meetings} since={monthStart} />
        <SourcePanel meetings={v.meetings} />
        <MinutesPipelinePanel meetings={v.meetings} />
      </div>
    </>
  )
}
