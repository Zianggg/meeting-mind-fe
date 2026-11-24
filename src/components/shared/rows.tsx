"use client"

import Link from "next/link"
import { cn } from "cn"

import { useUi } from "@/components/providers/ui-store"
import { DateTile, DueDate, PhaseBadge } from "@/components/shared/labels"
import { RowTitle, rowLinkClass } from "@/components/shared/panel"
import { PersonAvatar } from "@/components/shared/person"
import { Button } from "@/components/ui/button"
import { getProject } from "@/lib/data/projects"
import type { ActionItem, Meeting, RiskFlag } from "@/lib/data/types"
import { riskRules } from "@/lib/risks"

export function MeetingRow({ meeting }: { meeting: Meeting }) {
  return (
    <Link href={`/meetings/${meeting.id}`} className={rowLinkClass}>
      <DateTile date={meeting.date} />
      <RowTitle>
        {meeting.title}
        <span className="block font-mono text-xs font-normal text-muted-foreground">
          {meeting.time} · {getProject(meeting.projectId)?.name ?? "Cá nhân"}
        </span>
      </RowTitle>
      <PhaseBadge phase={meeting.phase} meeting={meeting} />
    </Link>
  )
}

export function TaskRow({ task, children }: { task: ActionItem; children?: React.ReactNode }) {
  const { openTask } = useUi()
  return (
    <button type="button" className={cn(rowLinkClass, "w-full")} onClick={() => openTask(task.id)}>
      <RowTitle>{task.title}</RowTitle>
      {children}
      {task.assigneeId && <PersonAvatar id={task.assigneeId} size="sm" />}
      <DueDate task={task} />
    </button>
  )
}

export const riskIconClass = {
  bad: "bg-bad-soft text-bad",
  warn: "bg-warn-soft text-warn",
  info: "bg-primary-soft text-primary-text",
} as const

export function RiskIcon({ type, className }: { type: RiskFlag["type"]; className?: string }) {
  const rule = riskRules[type]
  return (
    <span
      aria-hidden
      className={cn("grid size-7.5 shrink-0 place-items-center rounded-[9px] text-[13px] font-bold", riskIconClass[rule.tone], className)}
    >
      {rule.icon}
    </span>
  )
}

export function RiskRow({ risk }: { risk: RiskFlag }) {
  const { openTask } = useUi()
  const rule = riskRules[risk.type]
  return (
    <div className="flex flex-wrap items-center gap-3 px-4.5 py-3">
      <RiskIcon type={risk.type} />
      <div className="min-w-45 flex-1">
        <b>{rule.label}:</b> {risk.title}
      </div>
      {risk.userId && <PersonAvatar id={risk.userId} size="sm" />}
      {risk.taskId && (
        <Button variant="soft" size="sm" onClick={() => openTask(risk.taskId!)}>
          {rule.action}
        </Button>
      )}
    </div>
  )
}
