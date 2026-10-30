"use client"

import Link from "next/link"
import { CalendarDays, CircleCheck, Clock, Folder, Plug, Star, Users } from "lucide-react"

import { useWorkspace } from "@/components/providers/workspace-store"
import { KpiCard } from "@/components/shared/kpi-card"
import { PhaseBadge } from "@/components/shared/labels"
import { ListPanel, Panel, PanelBody, PanelHeader, RowTitle, rowClass, rowLinkClass } from "@/components/shared/panel"
import { AvatarStack, PersonAvatar } from "@/components/shared/person"
import { MeetingRow, RiskRow, TaskRow } from "@/components/shared/rows"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useViews } from "@/hooks/use-views"
import { DEMO_TODAY, sourceLabel } from "@/lib/data/meetings"
import { ME, getPerson } from "@/lib/data/people"
import { getProject, projects } from "@/lib/data/projects"
import { taskStatusMeta, taskStatuses } from "@/lib/data/tasks"
import { integrations, storageUsage, syncHistory, workspaceMembers } from "@/lib/data/workspace"
import { addDays, longDate, relativeDay, shortDate, weekday } from "@/lib/format"
import { demoRoles } from "@/lib/permissions"
import { isOverdue } from "@/lib/risks"

const WEEK_START = "2026-10-05"
const WEEK_END = "2026-10-11"

export function DashboardView() {
  const { role, audit } = useWorkspace()
  const v = useViews()
  const next = v.upcoming.find((m) => role !== "member" || m.participants.some((p) => p.userId === ME))

  const summary =
    role === "admin"
      ? [`${workspaceMembers.filter((m) => m.role !== "GUEST").length} thành viên`, `${projects.length} dự án`, `${v.pendingVoice.length} mẫu giọng chờ xác nhận`]
      : role === "member"
        ? [`${v.myTasks.filter((t) => t.status !== "done").length} việc đang mở`, `${v.myTasks.filter(isOverdue).length} quá hạn`]
        : [
            `${v.pendingReviews.length + v.pendingMinutes.length} việc chờ duyệt`,
            `${v.risks.length} cảnh báo`,
            `${v.meetings.filter((m) => m.date === DEMO_TODAY).length} cuộc họp hôm nay`,
          ]

  return (
    <div className="flex flex-col gap-4.5">
      <div className="grid gap-4.5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="flex flex-col justify-center gap-2.5 rounded-[20px] border bg-linear-135 from-primary-pastel via-primary-soft via-45% to-card px-6.5 py-6">
          <Badge variant="info">{demoRoles[role].label}</Badge>
          <h1 className="text-[28px] font-bold tracking-tight">Chào {getPerson(ME).name} 👋</h1>
          <span className="font-semibold text-muted-foreground">
            {weekday(DEMO_TODAY)}, {longDate(DEMO_TODAY)}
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

      {role === "admin" ? <AdminBlocks audit={audit} /> : role === "member" ? <MemberBlocks /> : <PmBlocks />}
    </div>
  )
}

const grid4 = "grid gap-4.5 grid-cols-2 xl:grid-cols-4"
const grid3 = "grid gap-4.5 md:grid-cols-2 xl:grid-cols-3"

function PmBlocks() {
  const v = useViews()
  const week = v.meetings.filter((m) => m.date >= WEEK_START && m.date <= WEEK_END).length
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
  const recent = v.meetings.filter((m) => m.date <= DEMO_TODAY && m.phase !== "scheduled" && m.phase !== "bot_scheduled")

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
        <ListPanel title="Cuộc họp gần đây" href="/meetings/completed">
          {recent.slice(0, 3).map((m) => (
            <MeetingRow key={m.id} meeting={m} />
          ))}
        </ListPanel>
        <TaskStatusPanel />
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

function TaskStatusPanel() {
  const { tasks } = useViews()
  const total = tasks.length || 1
  return (
    <Panel>
      <PanelHeader title="Task theo trạng thái">
        <Button asChild variant="ghost" size="sm">
          <Link href="/work/board">Task board</Link>
        </Button>
      </PanelHeader>
      <PanelBody>
        <div className="flex h-3 gap-0.5 overflow-hidden rounded-md" role="img" aria-label="Tỷ lệ task theo trạng thái">
          {taskStatuses.map((s) => (
            <i
              key={s}
              className="block"
              style={{ width: `${(tasks.filter((t) => t.status === s).length / total) * 100}%`, background: taskStatusMeta[s].color }}
            />
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-x-3.5 gap-y-2.5 text-[13px]">
          {taskStatuses.map((s) => (
            <span key={s} className="flex items-center gap-2">
              <i className="size-2.25 rounded-[3px]" style={{ background: taskStatusMeta[s].color }} />
              {taskStatusMeta[s].label}
              <b className="ml-auto tabular-nums">{tasks.filter((t) => t.status === s).length}</b>
            </span>
          ))}
        </div>
      </PanelBody>
    </Panel>
  )
}

function MemberBlocks() {
  const v = useViews()
  const mine = v.myTasks.filter((t) => t.status !== "done")
  const myMeetings = v.upcoming.filter((m) => m.participants.some((p) => p.userId === ME))
  const weekEnd = addDays(DEMO_TODAY, 6)
  return (
    <>
      <div className={grid4}>
        <KpiCard label="Việc của tôi" value={mine.length} icon={CircleCheck} />
        <KpiCard
          label="Đến hạn 7 ngày tới"
          value={mine.filter((t) => t.deadline && t.deadline >= DEMO_TODAY && t.deadline <= weekEnd).length}
          icon={CalendarDays}
          tone="warn"
        />
        <KpiCard label="Quá hạn" value={mine.filter(isOverdue).length} icon={Clock} tone="bad" />
        <KpiCard label="Cuộc họp sắp tới" value={myMeetings.length} icon={CalendarDays} tone="ai" />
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

function AdminBlocks({ audit }: { audit: ReturnType<typeof useWorkspace>["audit"] }) {
  const v = useViews()
  const byProject = projects
    .map((p) => [p, v.meetings.filter((m) => m.projectId === p.id && m.date >= "2026-10-01").length] as const)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
  const max = Math.max(1, ...byProject.map(([, n]) => n))
  const inPipeline = v.meetings.filter((m) => m.phase === "failed" || m.phase === "processing")

  return (
    <>
      <div className={grid4}>
        <KpiCard label="Thành viên" value={workspaceMembers.filter((m) => m.role !== "GUEST").length} icon={Users} />
        <KpiCard label="Dự án" value={projects.length} icon={Folder} tone="ok" />
        <KpiCard label="Cuộc họp tháng 10" value={v.meetings.filter((m) => m.date >= "2026-10-01").length} icon={CalendarDays} tone="ai" />
        <KpiCard label="Lỗi tích hợp" value={syncHistory.filter((s) => s.status === "failed").length} icon={Plug} tone="bad" />
      </div>
      <div className={grid3}>
        <Panel>
          <PanelHeader title="Cuộc họp theo dự án">
            <Button asChild variant="ghost" size="sm">
              <Link href="/projects">Xem tất cả</Link>
            </Button>
          </PanelHeader>
          <PanelBody className="flex flex-col gap-3">
            {byProject.map(([p, n]) => (
              <div key={p.id} className="grid grid-cols-[110px_1fr_34px] items-center gap-2.5 text-[13px]">
                <span className="truncate">{p.name}</span>
                <span className="h-2.5 overflow-hidden rounded-[5px] bg-muted">
                  <i className="block h-full rounded-[5px]" style={{ width: `${(n / max) * 100}%`, background: p.color }} />
                </span>
                <span className="text-right font-semibold tabular-nums">{n}</span>
              </div>
            ))}
          </PanelBody>
        </Panel>
        <ListPanel title="Mẫu giọng chờ xác nhận" href="/settings/voice" count={v.pendingVoice.length}>
          {v.pendingVoice.slice(0, 3).map((s) => (
            <Link key={s.id} href="/settings/voice" className={rowLinkClass}>
              <PersonAvatar id={s.userId} size="sm" />
              <RowTitle>{getPerson(s.userId).name}</RowTitle>
              <span className="font-mono text-xs text-muted-foreground">{s.length}</span>
              <Badge variant="warn">Chờ</Badge>
            </Link>
          ))}
        </ListPanel>
        <ListPanel title="Tích hợp" href="/settings/integrations">
          {integrations.slice(0, 3).map((i) => (
            <div key={i.id} className={rowClass}>
              <span className="grid size-7 place-items-center rounded-lg text-xs font-bold text-white" style={{ background: i.color }}>
                {i.letter}
              </span>
              <RowTitle>{i.name}</RowTitle>
              <Badge variant={i.status === "connected" ? "ok" : i.status === "error" ? "warn" : "default"}>{i.statusLabel}</Badge>
            </div>
          ))}
        </ListPanel>
      </div>
      <div className={grid3}>
        <ListPanel title="Nhật ký gần đây" href="/settings/audit">
          {audit.slice(0, 3).map((a) => (
            <div key={`${a.at}${a.target}`} className={rowClass}>
              <PersonAvatar id={a.actorId} size="sm" />
              <RowTitle>
                {a.action} · <span className="font-medium">{a.target}</span>
              </RowTitle>
              <span className="font-mono text-xs text-muted-foreground">{a.at}</span>
            </div>
          ))}
        </ListPanel>
        <Panel>
          <PanelHeader title="Dung lượng">
            <Button asChild variant="ghost" size="sm">
              <Link href="/settings/storage">Cấu hình</Link>
            </Button>
          </PanelHeader>
          <PanelBody>
            <StorageBars />
          </PanelBody>
        </Panel>
        <ListPanel title="Bản ghi đang xử lý / lỗi" href="/meetings/processing" count={inPipeline.length}>
          {inPipeline.slice(0, 3).map((m) => (
            <Link key={m.id} href={`/meetings/${m.id}`} className={rowLinkClass}>
              <RowTitle>{m.title}</RowTitle>
              <PhaseBadge phase={m.phase} />
            </Link>
          ))}
        </ListPanel>
      </div>
    </>
  )
}

export function StorageBars() {
  return (
    <div className="flex flex-col gap-3">
      {storageUsage.map((s) => (
        <div key={s.label} className="grid grid-cols-[110px_1fr_40px] items-center gap-2.5 text-[13px]">
          <span>{s.label}</span>
          <span className="h-2.5 overflow-hidden rounded-[5px] bg-muted">
            <i className="block h-full rounded-[5px]" style={{ width: `${s.pct}%`, background: s.color }} />
          </span>
          <span className="text-right font-semibold tabular-nums">{s.pct}%</span>
        </div>
      ))}
    </div>
  )
}
