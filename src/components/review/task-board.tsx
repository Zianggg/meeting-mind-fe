"use client"

import { useState } from "react"
import {
  BadgeCheck,
  Calendar,
  CalendarX2,
  CircleCheck,
  Clock,
  Ellipsis,
  ListFilter,
  Mic,
  Plus,
  UserRound,
} from "lucide-react"
import { cn } from "cn"

import { AddTaskDialog } from "@/components/review/review-actions"
import { useReview } from "@/components/review/review-provider"
import { UserAvatar } from "@/components/shared/user-avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { currentUser } from "@/lib/data/people"
import { boardColumns, boardTasks, type BoardTask } from "@/lib/data/review"
import { notInMockup } from "@/lib/mockup"

export function TaskBoard() {
  const { tasks, columnTotal } = useReview()
  const [scope, setScope] = useState<"all" | "mine">("all")

  const mine = tasks.filter((task) => task.assignee?.id === currentUser.id)
  const visible = scope === "mine" ? mine : tasks

  return (
    <section aria-labelledby="board-heading" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span aria-hidden className="size-2 rounded-full bg-primary" />
          <h2 id="board-heading" className="font-heading text-xl font-semibold tracking-tight">
            Task Board (Kanban theo dõi thực thi)
          </h2>
          <Badge variant="neutral" className="h-6 rounded-md px-2.5">
            Sprint 23 • Q3
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          <ToggleGroup
            type="single"
            value={scope}
            onValueChange={(value) => value && setScope(value as "all" | "mine")}
            aria-label="Lọc theo người thực hiện"
            spacing={0}
            className="rounded-lg bg-surface-low p-1"
          >
            <ToggleGroupItem
              value="all"
              size="sm"
              className="rounded-md! px-3 text-xs font-semibold text-on-surface-variant data-[state=on]:bg-card data-[state=on]:text-primary data-[state=on]:shadow-sm"
            >
              Tất cả người làm
            </ToggleGroupItem>
            <ToggleGroupItem
              value="mine"
              size="sm"
              className="rounded-md! px-3 text-xs font-semibold text-on-surface-variant data-[state=on]:bg-card data-[state=on]:text-primary data-[state=on]:shadow-sm"
            >
              Của tôi ({mine.length})
            </ToggleGroupItem>
          </ToggleGroup>
          <Button
            variant="tonal"
            size="icon-lg"
            className="bg-surface-low text-on-surface-variant hover:bg-surface-container"
            aria-label="Bộ lọc nâng cao"
            onClick={() => notInMockup("Bộ lọc nâng cao cho Task Board")}
          >
            <ListFilter />
          </Button>
        </div>
      </div>

      <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0 md:grid md:grid-cols-3 md:overflow-visible md:pb-0">
        {boardColumns.map((column) => {
          const cards = visible.filter((task) => task.column === column.id)
          const hidden =
            scope === "all"
              ? column.total - boardTasks.filter((task) => task.column === column.id).length
              : 0

          return (
            <div
              key={column.id}
              className="flex w-[85%] shrink-0 snap-start flex-col gap-3 self-start rounded-2xl bg-surface-low p-3 md:w-auto"
            >
              <div className="flex items-center gap-2 px-1 pt-1">
                <span aria-hidden className={cn("size-2.5 rounded-full", column.dot)} />
                <h3 className="font-heading text-[15px] font-semibold">{column.title}</h3>
                <span
                  className={cn(
                    "flex h-5.5 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-semibold tabular-nums",
                    column.countClass
                  )}
                >
                  {columnTotal(column.id)}
                </span>
                <ColumnAction columnId={column.id} />
              </div>

              {cards.map((task) => (
                <TaskCard key={task.id} task={task} />
              ))}

              {cards.length === 0 && (
                <p className="rounded-xl border border-dashed border-outline-variant px-3 py-6 text-center text-xs text-outline">
                  Không có task trong cột này
                </p>
              )}

              {hidden > 0 && (
                <button
                  type="button"
                  className="rounded-lg py-1 text-xs font-medium text-on-surface-variant hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  onClick={() => notInMockup("Xem toàn bộ task của cột")}
                >
                  + {hidden} task khác
                </button>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

function ColumnAction({ columnId }: { columnId: BoardTask["column"] }) {
  const className = "ml-auto size-7 text-on-surface-variant hover:bg-surface-container"

  if (columnId === "todo")
    return (
      <AddTaskDialog
        trigger={
          <Button variant="ghost" size="icon-sm" className={className} aria-label="Thêm task vào cột Cần làm">
            <Plus />
          </Button>
        }
      />
    )
  if (columnId === "in_progress")
    return (
      <Button
        variant="ghost"
        size="icon-sm"
        className={className}
        aria-label="Tùy chọn cột Đang thực hiện"
        onClick={() => notInMockup("Tùy chọn cột")}
      >
        <Ellipsis />
      </Button>
    )
  return (
    <span className="ml-auto flex size-7 items-center justify-center text-on-surface-variant">
      <CircleCheck className="size-4" />
      <span className="sr-only">Cột hoàn thành</span>
    </span>
  )
}

function TaskCard({ task }: { task: BoardTask }) {
  const done = !!task.verified

  return (
    <article className="rounded-xl bg-card p-4 shadow-card ring-1 ring-border/60 transition-shadow hover:shadow-float">
      <div className="flex items-center justify-between gap-2">
        <Badge variant={task.tag.tone} className="rounded-md px-2 font-semibold">
          {task.tag.label}
        </Badge>
        {done ? (
          <BadgeCheck className="size-4.5 text-primary" aria-label="Đã nghiệm thu" />
        ) : (
          <span className="font-mono text-xs text-outline">{task.code}</span>
        )}
      </div>

      <h4
        className={cn(
          "mt-2.5 font-heading text-[15px] leading-snug font-semibold",
          done && "text-outline line-through decoration-outline/70"
        )}
      >
        {task.title}
      </h4>

      {task.source && (
        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-outline">
          <Mic className="size-3.5" />
          Nguồn: {task.source}
        </p>
      )}

      {task.progress && (
        <div className="mt-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-on-surface-variant">{task.progress.label}</span>
            <span className="font-semibold text-primary">{task.progress.value}%</span>
          </div>
          <Progress
            value={task.progress.value}
            aria-label={task.progress.label}
            className="mt-1.5 h-1.5 bg-surface-container"
          />
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-2">
        {done ? (
          <Badge variant="soft" className="rounded-md px-2 font-semibold">
            {task.verified?.label}
          </Badge>
        ) : task.assignee ? (
          <span className="flex min-w-0 items-center gap-2 text-xs font-semibold">
            <UserAvatar person={task.assignee} size="sm" />
            <span className="truncate">{task.assignee.name}</span>
          </span>
        ) : (
          <span className="flex items-center gap-1.5 text-xs font-semibold text-warning">
            <span className="flex size-7 items-center justify-center rounded-full border border-dashed border-warning-border">
              <UserRound className="size-3.5" />
            </span>
            Chưa giao
          </span>
        )}
        {done ? (
          <span className="font-mono text-xs text-outline">{task.verified?.note}</span>
        ) : (
          task.meta && <TaskMeta meta={task.meta} />
        )}
      </div>
    </article>
  )
}

function TaskMeta({ meta }: { meta: NonNullable<BoardTask["meta"]> }) {
  if (meta.kind === "deadline") {
    const Icon = meta.overdue ? CalendarX2 : Calendar
    return (
      <span
        className={cn(
          "flex shrink-0 items-center gap-1 text-xs font-medium",
          meta.overdue ? "text-destructive" : "text-on-surface-variant"
        )}
      >
        <Icon className="size-3.5" />
        {meta.label}
      </span>
    )
  }
  if (meta.kind === "sprint")
    return <span className="shrink-0 text-xs font-semibold text-primary">{meta.label}</span>
  if (meta.kind === "updated")
    return (
      <span className="flex shrink-0 items-center gap-1 text-xs text-outline">
        <Clock className="size-3.5" />
        {meta.label}
      </span>
    )
  return <span className="shrink-0 font-mono text-xs text-outline">{meta.label}</span>
}
