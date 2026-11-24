import { cn } from "cn"

import { Badge } from "@/components/ui/badge"
import { TODAY, phaseMeta, isPastDue, pastDueMeta } from "@/lib/data/meetings"
import { getProject, personalProject } from "@/lib/data/projects"
import { priorityMeta, taskStatusMeta } from "@/lib/data/tasks"
import type { ActionItem, Meeting, MeetingPhase, Priority, TaskStatus } from "@/lib/data/types"
import { addMinutes, isNearDay, relativeDay, shortDate } from "@/lib/format"
import { isOverdue } from "@/lib/risks"

/** Ô lịch nhỏ: tháng ở dải trên, ngày ở dưới. Hôm nay tô màu chính. */
export function DateTile({ date, size = "md" }: { date: string; size?: "md" | "lg" }) {
  const today = date === TODAY
  return (
    <span
      className={cn(
        "shrink-0 overflow-hidden rounded-lg border bg-card text-center leading-tight",
        size === "lg" ? "w-13" : "w-10.5"
      )}
      aria-label={shortDate(date)}
    >
      <i
        className={cn(
          "block py-0.5 text-[10px] font-bold tracking-wide not-italic uppercase",
          today ? "bg-primary text-primary-foreground" : "bg-primary-soft text-primary-text"
        )}
      >
        Th{Number(date.slice(5, 7))}
      </i>
      <b className={cn("block pt-0.5 pb-1", size === "lg" ? "text-xl" : "text-base")}>{date.slice(8, 10)}</b>
    </span>
  )
}

/** Ngày tương đối + khung giờ của cuộc họp. */
export function DateCell({ meeting }: { meeting: Meeting }) {
  return (
    <div className="flex items-center gap-2.5">
      <DateTile date={meeting.date} />
      <span>
        <span className={cn("block text-[13px] font-semibold", isNearDay(meeting.date) && "text-primary-text")}>
          {relativeDay(meeting.date)}
        </span>
        <span className="font-mono text-xs text-muted-foreground">
          {meeting.time} – {addMinutes(meeting.time, meeting.durationMin)}
        </span>
      </span>
    </div>
  )
}

export function ProjectTag({ projectId, className }: { projectId: string | null; className?: string }) {
  const project = getProject(projectId) ?? personalProject
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[12.5px] whitespace-nowrap text-muted-foreground", className)}>
      <i className="size-2 shrink-0 rounded-[3px]" style={{ background: project.color }} />
      {project.name}
    </span>
  )
}

/** Nhãn trạng thái cuộc họp; có `meeting` thì cuộc họp lên lịch đã qua giờ hiện "Quá giờ". */
export function PhaseBadge({ phase, meeting }: { phase: MeetingPhase; meeting?: Meeting }) {
  const meta = meeting && isPastDue(meeting) ? pastDueMeta : phaseMeta[phase]
  return <Badge variant={meta.tone}>{meta.label}</Badge>
}

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  const meta = taskStatusMeta[status]
  return <Badge variant={meta.tone}>{meta.label}</Badge>
}

export function PriorityBadge({ priority, className }: { priority: Priority; className?: string }) {
  const meta = priorityMeta[priority]
  return (
    <Badge variant={meta.tone} className={className}>
      {meta.label}
    </Badge>
  )
}

export function DueDate({ task }: { task: ActionItem }) {
  if (!task.deadline) return <span className="text-muted-foreground">—</span>
  return (
    <span className={cn("font-mono text-[12.5px]", isOverdue(task) && "font-semibold text-bad")}>
      {shortDate(task.deadline)}
    </span>
  )
}

export function AiMark({ children = "AI sinh", className }: { children?: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 text-[11.5px] font-bold text-ai", className)}>
      <span aria-hidden>✦</span>
      {children}
    </span>
  )
}

/** Mốc thời gian trong bản ghi, bấm để mở đúng đoạn. */
export function SourceStamp({ children, className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "rounded-md bg-primary-soft px-1.5 py-px font-mono text-[11.5px] whitespace-nowrap text-primary-text",
        className
      )}
      {...props}
    >
      {children}
    </span>
  )
}
