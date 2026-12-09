"use client"

import { useState } from "react"
import { CircleCheck } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"

import { useUi } from "@/components/providers/ui-store"
import { useWorkspace } from "@/components/providers/workspace-store"
import { EmptyState } from "@/components/shared/empty-state"
import { DateTile, DueDate, PriorityBadge, ProjectTag, TaskStatusBadge } from "@/components/shared/labels"
import { PageHeader, Toolbar } from "@/components/shared/page-header"
import { CountChip, Panel, PanelHeader, RowList, RowTitle, rowLinkClass } from "@/components/shared/panel"
import { PersonAvatar, PersonInline } from "@/components/shared/person"
import { ProjectPicker, inSelection } from "@/components/shared/project-picker"
import { RiskIcon, riskIconClass } from "@/components/shared/rows"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { ReviewCard } from "@/components/work/review-card"
import { useViews } from "@/hooks/use-views"
import { TODAY } from "@/lib/data/meetings"
import { ME, getPerson } from "@/lib/data/people"
import { projects } from "@/lib/data/projects"
import { taskStatusMeta, taskStatuses } from "@/lib/data/tasks"
import type { ActionItem, RiskType, TaskStatus } from "@/lib/data/types"
import { daysBetween, shortDate } from "@/lib/format"
import { isOverdue, riskRules } from "@/lib/risks"
import { matchesSearch } from "@/lib/text"

export type WorkView = "review" | "board" | "backlog" | "alerts"

export function WorkPage({ view }: { view: WorkView }) {
  const { access, reviews, setReviewStatus, meetings } = useWorkspace()
  const [query, setQuery] = useState("")
  const [selected, setSelected] = useState<string[]>([])
  // Thành viên mặc định chỉ xem việc của mình, vẫn bỏ lọc được để xem việc của cả project (§13.6).
  const [mineOnly, setMineOnly] = useState(!access.canReview)

  const title = {
    review: "Task cần duyệt",
    board: access.canReview ? "Task board" : "Việc của tôi",
    backlog: "Task tồn",
    alerts: "Cảnh báo",
  }[view]

  const approveReady = () => {
    const ready = reviews.filter((r) => {
      const m = meetings.find((x) => x.id === r.meetingId)
      return (
        r.status === "pending" &&
        !r.missing &&
        !!r.assigneeId &&
        !!r.deadline &&
        !r.possibleDuplicate &&
        !!m &&
        access.canReviewMeeting(m)
      )
    })
    ready.forEach((r) => setReviewStatus(r.id, "approved"))
    toast(ready.length ? `Đã duyệt ${ready.length} task` : "Không còn task đủ thông tin")
  }

  const actions =
    view === "review" ? (
      <Button variant="soft" onClick={approveReady}>
        Duyệt task đủ thông tin
      </Button>
    ) : view === "board" && access.canReview ? (
      <>
        <Button variant="soft" onClick={() => toast.success("Đã đẩy 3 task đã duyệt sang Jira")}>
          Đẩy sang Jira
        </Button>
        <Button onClick={() => toast("Mở form tạo task")}>+ Tạo task</Button>
      </>
    ) : null

  const filter = (t: ActionItem) =>
    inSelection(selected, t.projectId) && (!mineOnly || t.assigneeId === ME) && matchesSearch(query, t.title)

  return (
    <>
      <PageHeader title={title} actions={actions} />
      <Toolbar>
        {view !== "alerts" && view !== "review" && (
          <Input className="max-w-65" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm task…" aria-label="Tìm task" />
        )}
        <ProjectPicker options={access.visibleProjectIds} value={selected} onChange={setSelected} />
        {(view === "board" || view === "backlog") && (
          <label className="flex h-8 cursor-pointer items-center gap-1.75 rounded-full border bg-card px-3.25 text-[13px] font-medium text-muted-foreground">
            <Checkbox checked={mineOnly} onCheckedChange={(c) => setMineOnly(!!c)} /> Chỉ việc của tôi
          </label>
        )}
      </Toolbar>
      {view === "review" && <ReviewQueue selected={selected} />}
      {view === "board" && <TaskBoard filter={filter} />}
      {view === "backlog" && <Backlog filter={filter} />}
      {view === "alerts" && <Alerts selected={selected} />}
    </>
  )
}

/* ---------- Duyệt đề xuất AI ---------- */

function ReviewQueue({ selected }: { selected: string[] }) {
  const { reviews, meetingById } = useViews()
  const meetingIds = [...new Set(reviews.map((r) => r.meetingId))].filter((id) => inSelection(selected, meetingById.get(id)!.projectId))

  if (!meetingIds.length) {
    return (
      <Panel>
        <EmptyState icon={CircleCheck} title="Không có task cần duyệt" />
      </Panel>
    )
  }

  return (
    <div className="flex flex-col gap-4.5">
      {meetingIds.map((id) => {
        const m = meetingById.get(id)!
        const items = reviews.filter((r) => r.meetingId === id)
        return (
          <Panel key={id}>
            <PanelHeader
              title={
                <span className="flex items-center gap-2.5">
                  <DateTile date={m.date} />
                  <h2 className="text-[15px] font-semibold">{m.title}</h2>
                  <ProjectTag projectId={m.projectId} />
                </span>
              }
            >
              <Badge variant="ai">{items.filter((r) => r.status === "pending").length} chờ duyệt</Badge>
            </PanelHeader>
            {items.map((r) => (
              <ReviewCard key={r.id} review={r} />
            ))}
          </Panel>
        )
      })}
    </div>
  )
}

/* ---------- Task board ---------- */

/** Bảng Kanban kéo-thả; `hideProject` khi đã nằm trong trang của một dự án. */
export function TaskBoard({ filter, hideProject = false }: { filter: (t: ActionItem) => boolean; hideProject?: boolean }) {
  const { access, moveTask } = useWorkspace()
  const { openTask, openDialog } = useUi()
  const { tasks } = useViews()
  const [dragId, setDragId] = useState<string | null>(null)
  const [over, setOver] = useState<TaskStatus | null>(null)

  const drop = (status: TaskStatus) => {
    const task = tasks.find((t) => t.id === dragId)
    setDragId(null)
    setOver(null)
    if (!task || task.status === status) return
    if (!access.canUpdateTaskStatus(task)) return toast.error("Bạn chỉ đổi được trạng thái task của mình")
    if (status === "blocked") return openDialog({ kind: "block-reason", taskId: task.id })
    moveTask(task.id, status)
    toast(`Đã chuyển “${task.title}” sang ${taskStatusMeta[status].label}`)
  }

  return (
    <div className="grid grid-cols-[repeat(4,minmax(230px,1fr))] gap-3.5 overflow-x-auto pb-1.5">
      {taskStatuses.map((status) => {
        const list = tasks.filter((t) => t.status === status && filter(t))
        return (
          <section
            key={status}
            aria-label={taskStatusMeta[status].label}
            onDragOver={(e) => {
              if (!dragId) return
              e.preventDefault()
              setOver(status)
            }}
            onDragLeave={() => setOver((o) => (o === status ? null : o))}
            onDrop={(e) => {
              e.preventDefault()
              drop(status)
            }}
            className={cn(
              "flex min-w-0 flex-col gap-2 rounded-2xl bg-muted p-2.5",
              over === status && "bg-primary-soft outline-2 -outline-offset-4 outline-primary-pastel outline-dashed"
            )}
          >
            <h3 className="mx-1.5 my-1 flex items-center gap-2 text-[13px] font-bold">
              <i className="size-2 rounded-full" style={{ background: taskStatusMeta[status].color }} />
              {taskStatusMeta[status].label}
              <CountChip className="bg-card">{list.length}</CountChip>
            </h3>
            {list.map((t) => (
              <button
                key={t.id}
                type="button"
                draggable={access.canUpdateTaskStatus(t)}
                onDragStart={(e) => {
                  setDragId(t.id)
                  e.dataTransfer.effectAllowed = "move"
                }}
                onDragEnd={() => {
                  setDragId(null)
                  setOver(null)
                }}
                onClick={() => openTask(t.id)}
                className={cn(
                  "flex flex-col gap-2 rounded-xl border bg-card px-3 py-2.75 text-left text-[13px] shadow-card focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                  access.canUpdateTaskStatus(t) && "cursor-grab",
                  isOverdue(t) && "shadow-[inset_3px_0_0_var(--bad),var(--shadow-card-value)]",
                  dragId === t.id && "opacity-40"
                )}
              >
                <b className="font-semibold">{t.title}</b>
                {t.blockedReason && <span className="rounded-lg bg-bad-soft px-2 py-1 text-[12.5px] text-bad">{t.blockedReason}</span>}
                <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  {!hideProject && <ProjectTag projectId={t.projectId} />}
                  <PriorityBadge priority={t.priority} className="text-[11px]" />
                  {!t.assigneeId && (
                    <Badge variant="warn" className="text-[11px]">
                      Chưa giao
                    </Badge>
                  )}
                  {t.needsReviewReason && (
                    <Badge variant="warn" className="text-[11px]">
                      Cần rà soát
                    </Badge>
                  )}
                  {t.comments.length > 0 && <span>💬 {t.comments.length}</span>}
                </span>
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  {t.assigneeId && (
                    <>
                      <PersonAvatar id={t.assigneeId} size="xs" />
                      {t.assigneeId === ME ? "Bạn" : getPerson(t.assigneeId).name}
                    </>
                  )}
                  <span className="ml-auto">
                    <DueDate task={t} />
                  </span>
                </span>
              </button>
            ))}
            {list.length === 0 && <p className="py-3.5 text-center text-[12.5px] text-faint">Kéo task vào đây</p>}
          </section>
        )
      })}
    </div>
  )
}

/* ---------- Task tồn ---------- */

function Backlog({ filter }: { filter: (t: ActionItem) => boolean }) {
  const { access } = useWorkspace()
  const { openTask } = useUi()
  const { tasks, meetings, meetingById } = useViews()

  const groups = projects
    .filter((p) => access.canViewProject(p.id))
    .map((p) => ({
      p,
      list: tasks.filter((t) => t.projectId === p.id && t.status !== "done" && filter(t)),
      next: meetings
        .filter((m) => m.projectId === p.id && m.date >= TODAY && (m.phase === "scheduled" || m.phase === "bot_scheduled"))
        .sort((a, b) => a.date.localeCompare(b.date))[0],
    }))
    .filter((g) => g.list.length)

  if (!groups.length) {
    return (
      <Panel>
        <EmptyState icon={CircleCheck} title="Không có task tồn" />
      </Panel>
    )
  }

  return (
    <div className="flex flex-col gap-4.5">
      {groups.map(({ p, list, next }) => (
        <Panel key={p.id}>
          <PanelHeader
            title={
              <span className="flex items-center gap-2.5">
                <ProjectTag projectId={p.id} />
                <h2 className="text-[15px] font-semibold">{list.length} task chưa xong</h2>
              </span>
            }
          >
            {next && access.canManageProject(p.id) && (
              <Button size="sm" className="max-w-full" onClick={() => toast.success(`Đã đưa ${list.length} task vào agenda ${next.title} ${shortDate(next.date)}`)}>
                <span className="truncate">
                  Chuyển vào {next.title} {shortDate(next.date)}
                </span>
              </Button>
            )}
          </PanelHeader>
          <RowList>
            {list.map((t) => {
              const src = meetingById.get(t.meetingId)
              return (
                <button key={t.id} type="button" className={rowLinkClass} onClick={() => openTask(t.id)}>
                  <RowTitle>{t.title}</RowTitle>
                  {src && (
                    <span className="hidden text-[12.5px] text-muted-foreground sm:inline">
                      {src.title} {shortDate(src.date)}
                    </span>
                  )}
                  <TaskStatusBadge status={t.status} />
                  {t.assigneeId ? <PersonAvatar id={t.assigneeId} size="sm" /> : <Badge variant="warn">Chưa giao</Badge>}
                </button>
              )
            })}
          </RowList>
        </Panel>
      ))}
    </div>
  )
}

/* ---------- Cảnh báo (§6.11) ---------- */

const riskTypes = Object.keys(riskRules) as RiskType[]
/** Ô thống kê ở đầu trang: tất cả, quá hạn, bị chặn. Các loại khác vẫn nằm trong "Tất cả". */
const statTypes: RiskType[] = ["overdue", "blocked"]
const toneText = { bad: "text-bad", warn: "text-warn", info: "text-primary-text" } as const

function Alerts({ selected }: { selected: string[] }) {
  const { access } = useWorkspace()
  const { openTask, openDialog } = useUi()
  const { risks } = useViews()
  const [type, setType] = useState<RiskType | "">("")
  const all = risks.filter((r) => !r.projectId || inSelection(selected, r.projectId))

  return (
    <>
      <div className="mb-4.5 grid grid-cols-3 gap-3">
        {[["" as const, "Tất cả", "Σ", "info" as const] as const, ...statTypes.map((t) => [t, riskRules[t].label, riskRules[t].icon, riskRules[t].tone] as const)].map(
          ([key, label, icon, tone]) => (
            <button
              key={key || "all"}
              type="button"
              aria-pressed={type === key}
              onClick={() => setType(key)}
              className={cn(
                "flex flex-col gap-2 rounded-2xl border bg-card px-4 py-3.5 text-left shadow-card transition-colors hover:border-primary-pastel",
                type === key && "border-primary ring-3 ring-primary-soft"
              )}
            >
              <span className="flex items-center gap-2 text-[12.5px] font-semibold text-muted-foreground">
                <span className={cn("grid size-6.5 place-items-center rounded-lg text-xs font-bold", riskIconClass[tone])}>{icon}</span>
                {label}
              </span>
              <span className={cn("text-[26px] leading-none font-bold tracking-tight", key && toneText[tone])}>
                {key ? all.filter((r) => r.type === key).length : all.length}
              </span>
            </button>
          )
        )}
      </div>

      {riskTypes
        .filter((t) => !type || t === type)
        .map((t) => {
          const list = all.filter((r) => r.type === t)
          if (!list.length) return null
          const rule = riskRules[t]
          return (
            <Panel key={t} className="mb-4.5">
              <div className="flex flex-wrap items-center gap-2.5 border-b px-4.5 py-3.5">
                <RiskIcon type={t} className="size-8 rounded-[10px]" />
                <h2 className="text-[15px] font-semibold">{rule.label}</h2>
                <CountChip>{list.length}</CountChip>
                <span className="ml-auto rounded-lg bg-muted px-2.5 py-1 text-xs text-muted-foreground">Quy tắc: {rule.rule}</span>
              </div>
              <div className="hidden grid-cols-[minmax(0,1fr)_170px_120px_150px_170px] gap-3.5 border-b bg-muted px-4.5 py-2.25 text-xs font-semibold text-muted-foreground xl:grid">
                <span>Task</span>
                <span>Dự án</span>
                <span>Phụ trách</span>
                <span>Hạn</span>
                <span />
              </div>
              <div className="divide-y">
                {list.map((r) => {
                  const canHandle = r.projectId ? access.canManageProject(r.projectId) : access.canReview
                  return (
                    <div
                      key={r.key}
                      className="grid items-center gap-2 px-4.5 py-3 hover:bg-muted xl:grid-cols-[minmax(0,1fr)_170px_120px_150px_170px] xl:gap-3.5"
                    >
                      <div className="flex min-w-0 flex-col items-start gap-1.5 font-semibold">
                        {r.title}
                        {r.reason && (
                          <Badge variant={rule.tone === "info" ? "info" : "bad"} className="h-auto max-w-full shrink whitespace-normal text-left">
                            {r.reason}
                          </Badge>
                        )}
                      </div>
                      <div>
                        {/* Cảnh báo về một task: dự án của task (task cá nhân ghi "Cá nhân"); dồn deadline thì gộp nhiều dự án. */}
                        {r.taskId || r.projectId ? (
                          <ProjectTag projectId={r.projectId || null} />
                        ) : (
                          <span className="text-muted-foreground">Nhiều dự án</span>
                        )}
                      </div>
                      <div>
                        <PersonInline id={r.userId} />
                      </div>
                      <div>
                        {r.deadline ? (
                          <>
                            <span className="font-mono">{shortDate(r.deadline)}</span>
                            {t === "overdue" && (
                              <span className="text-[12.5px] font-bold text-bad"> · trễ {daysBetween(r.deadline, TODAY)} ngày</span>
                            )}
                          </>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </div>
                      <div className="flex justify-end gap-1.5">
                        {r.taskId && (
                          <Button variant="soft" size="sm" onClick={() => openTask(r.taskId!)}>
                            {canHandle ? rule.action : "Xem"}
                          </Button>
                        )}
                        {canHandle && (
                          <Button variant="ghost" size="sm" onClick={() => openDialog({ kind: "ignore-risk", riskKey: r.key, title: r.title })}>
                            Bỏ qua
                          </Button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </Panel>
          )
        })}
      {all.filter((r) => !type || r.type === type).length === 0 && (
        <Panel>
          <EmptyState icon={CircleCheck} title="Không có cảnh báo" />
        </Panel>
      )}
      {!type && all.some((r) => r.type === "deadline_conflict") && (
        <p className="text-xs text-muted-foreground">
          Nhiều deadline dồn vào một người chỉ là dấu hiệu cần rà soát; hệ thống chưa kết luận quá tải khi chưa có dữ liệu effort.
        </p>
      )}
    </>
  )
}
