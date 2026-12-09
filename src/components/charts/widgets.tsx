"use client"

import Link from "next/link"

import { BarList, ChartEmpty, ColumnChart, DonutChart, StackedBarList } from "@/components/charts/charts"
import { Panel, PanelBody, PanelHeader } from "@/components/shared/panel"
import { Button } from "@/components/ui/button"
import { sourceLabel } from "@/lib/data/meetings"
import { getPerson } from "@/lib/data/people"
import { projects } from "@/lib/data/projects"
import { taskStatusMeta, taskStatuses } from "@/lib/data/tasks"
import type { ActionItem, Meeting, TaskStatus } from "@/lib/data/types"
import { countBy, deadlinesAhead, meetingsPerWeek, minutesStages, sourceTypes, workloadByAssignee } from "@/lib/stats"

function ChartPanel({
  title,
  href,
  linkLabel = "Xem tất cả",
  className,
  children,
}: {
  title: string
  href?: string
  linkLabel?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <Panel className={className}>
      <PanelHeader title={title}>
        {href && (
          <Button asChild variant="ghost" size="sm">
            <Link href={href}>{linkLabel}</Link>
          </Button>
        )}
      </PanelHeader>
      <PanelBody>{children}</PanelBody>
    </Panel>
  )
}

export function MeetingsTrendPanel({ meetings, href, className }: { meetings: Meeting[]; href?: string; className?: string }) {
  const weeks = meetingsPerWeek(meetings, 8)
  return (
    <ChartPanel title="Cuộc họp 8 tuần gần đây" href={href} className={className}>
      <ColumnChart columns={weeks} caption="Số cuộc họp mỗi tuần" unit="cuộc họp" />
    </ChartPanel>
  )
}

// Quanh vòng: Blocked (đỏ) và Done (xanh lá) đối nhau để người mù màu đỏ-lục vẫn tách được.
const DONUT_ORDER: TaskStatus[] = ["blocked", "todo", "done", "in_progress"]

export function TaskStatusPanel({ tasks, href = "/work/board", title = "Task theo trạng thái" }: { tasks: ActionItem[]; href?: string; title?: string }) {
  const counts = countBy(tasks, (t) => t.status, taskStatuses)
  return (
    <ChartPanel title={title} href={href} linkLabel="Task board">
      {tasks.length ? (
        <DonutChart
          slices={DONUT_ORDER.map((s) => ({ key: s, label: taskStatusMeta[s].label, value: counts[s], color: taskStatusMeta[s].color }))}
          legendOrder={[...taskStatuses]}
          caption="Task theo trạng thái"
          unit="task"
          centerLabel="task"
        />
      ) : (
        <ChartEmpty>Chưa có task</ChartEmpty>
      )}
    </ChartPanel>
  )
}

export function DeadlinePanel({ tasks, href = "/work/board", className }: { tasks: ActionItem[]; href?: string; className?: string }) {
  const { overdue, days } = deadlinesAhead(tasks, 14)
  const columns = [{ key: "overdue", label: "Trễ", value: overdue, hint: "Đã quá hạn", color: "var(--bad)" }, ...days]
  return (
    <ChartPanel title="Hạn chót 14 ngày tới" href={href} linkLabel="Task board" className={className}>
      {columns.some((c) => c.value) ? (
        <ColumnChart columns={columns} caption="Task chưa xong theo hạn chót" unit="task" />
      ) : (
        <ChartEmpty>Không có task nào đến hạn trong 14 ngày tới</ChartEmpty>
      )}
    </ChartPanel>
  )
}

// Thứ tự trong thanh: không để Done (xanh lá) cạnh Blocked (đỏ).
const STACK_ORDER: TaskStatus[] = ["done", "in_progress", "todo", "blocked"]

export function WorkloadPanel({ tasks, title = "Khối lượng việc theo người", className }: { tasks: ActionItem[]; title?: string; className?: string }) {
  const rows = workloadByAssignee(tasks, 6)
  return (
    <ChartPanel title={title} className={className}>
      {rows.length ? (
        <StackedBarList
          series={STACK_ORDER.map((s) => ({ key: s, label: taskStatusMeta[s].label, color: taskStatusMeta[s].color }))}
          rows={rows.map((r) => {
            const name = r.id ? getPerson(r.id).name : "Chưa giao"
            return { key: r.id || "none", name, label: name, parts: r.parts, note: r.overdue ? `${r.overdue} trễ` : undefined }
          })}
          caption="Task theo người thực hiện và trạng thái"
          unit="task"
        />
      ) : (
        <ChartEmpty>Chưa có task</ChartEmpty>
      )}
    </ChartPanel>
  )
}

export function SourcePanel({ meetings }: { meetings: Meeting[] }) {
  const counts = countBy(meetings, (m) => m.sourceType, sourceTypes)
  return (
    <ChartPanel title="Cách ghi cuộc họp" href="/meetings">
      {meetings.length ? (
        <BarList
          rows={sourceTypes.map((s) => ({ key: s, label: sourceLabel[s], value: counts[s] }))}
          caption="Số cuộc họp theo cách ghi"
          unit="cuộc họp"
          labelWidth={128}
        />
      ) : (
        <ChartEmpty />
      )}
    </ChartPanel>
  )
}

/** Cuộc họp đã họp xong đang ở chặng nào của biên bản; bản ghi lỗi tô màu cảnh báo. */
export function MinutesPipelinePanel({ meetings }: { meetings: Meeting[] }) {
  const failed = meetings.filter((m) => m.phase === "failed").length
  const rows = [
    ...minutesStages.map((s) => ({
      key: s.label,
      label: s.label,
      value: meetings.filter((m) => s.phases.includes(m.phase)).length,
      href: s.phases.includes("processing")
        ? "/meetings/processing"
        : s.phases.includes("completed")
          ? "/meetings/completed"
          : "/meetings/pending",
    })),
    { key: "failed", label: "Lỗi xử lý", value: failed, color: "var(--bad)", href: "/meetings/processing" },
  ]
  return (
    <ChartPanel title="Tiến trình biên bản" href="/meetings/processing">
      <BarList rows={rows} caption="Cuộc họp theo chặng biên bản" unit="cuộc họp" labelWidth={104} />
    </ChartPanel>
  )
}

export function ProjectMeetingsPanel({ meetings, since }: { meetings: Meeting[]; since: string }) {
  const rows = projects
    .map((p) => ({
      key: p.id,
      label: p.name,
      value: meetings.filter((m) => m.projectId === p.id && m.date >= since).length,
      color: p.color,
      href: `/projects/${p.id}`,
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5)
  return (
    <ChartPanel title="Cuộc họp tháng này theo dự án" href="/projects">
      {rows.length ? <BarList rows={rows} caption="Cuộc họp tháng này theo dự án" unit="cuộc họp" /> : <ChartEmpty>Chưa có dự án</ChartEmpty>}
    </ChartPanel>
  )
}
