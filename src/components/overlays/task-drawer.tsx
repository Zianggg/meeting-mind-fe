"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Paperclip } from "lucide-react"
import { toast } from "sonner"

import { useUi } from "@/components/providers/ui-store"
import { useWorkspace } from "@/components/providers/workspace-store"
import { DueDate, PriorityBadge, ProjectTag, SourceStamp, TaskStatusBadge } from "@/components/shared/labels"
import { PersonAvatar, PersonInline } from "@/components/shared/person"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { getPerson } from "@/lib/data/people"
import { getProject, personalProject, projectPm } from "@/lib/data/projects"
import { priorityMeta, taskStatusMeta, taskStatuses } from "@/lib/data/tasks"
import type { ActionItem, Priority, Project, TaskStatus } from "@/lib/data/types"
import { workspaceMembers } from "@/lib/data/workspace"
import { shortDate } from "@/lib/format"
import { isOverdue } from "@/lib/risks"

export function TaskDrawer() {
  const { taskId, closeTask } = useUi()
  const task = useWorkspace().tasks.find((t) => t.id === taskId)

  return (
    <Sheet open={!!task} onOpenChange={(open) => !open && closeTask()}>
      <SheetContent className="w-full gap-0 p-0 sm:max-w-135">
        {task && <TaskDetail key={task.id} task={task} onClose={closeTask} />}
      </SheetContent>
    </Sheet>
  )
}

/**
 * Task của cuộc họp không thuộc dự án (chỉ có ở dữ liệu backend): giao cho
 * thành viên workspace, không có PM dự án.
 */
function standaloneProject(): Project {
  return {
    id: "",
    name: personalProject.name,
    key: personalProject.key,
    status: "active",
    color: personalProject.color,
    members: workspaceMembers.filter((m) => m.status === "active").map((m) => ({ userId: m.userId, role: "MEMBER" as const })),
    minutesTemplate: "",
  }
}

function TaskDetail({ task, onClose }: { task: ActionItem; onClose: () => void }) {
  const { access, meetings, patchTask, addComment, loadTask } = useWorkspace()
  const meeting = meetings.find((m) => m.id === task.meetingId)
  const project = getProject(task.projectId) ?? standaloneProject()

  // Bình luận thật nạp khi mở drawer (chế độ demo không làm gì).
  useEffect(() => {
    void loadTask(task.id)
  }, [task.id, loadTask])
  const canStatus = access.canUpdateTaskStatus(task)
  const canPlan = access.canPlanTask(task)
  const canSeeSource = !!meeting && access.canViewMeeting(meeting)

  const [status, setStatus] = useState<TaskStatus>(task.status)
  const [reason, setReason] = useState(task.blockedReason ?? "")
  const [assignee, setAssignee] = useState(task.assigneeId ?? "")
  const [deadline, setDeadline] = useState(task.deadline ?? "")
  const [priority, setPriority] = useState<Priority>(task.priority)
  const [comment, setComment] = useState("")

  const save = () => {
    if (status === "blocked" && !reason.trim()) return toast.error("Nhập lý do bị chặn trước khi lưu")
    patchTask(task.id, {
      status,
      blockedReason: status === "blocked" ? reason.trim() : undefined,
      ...(canPlan ? { assigneeId: assignee || null, deadline: deadline || null, priority } : {}),
    })
    toast.success("Đã lưu task")
    onClose()
  }

  const history = [
    meeting && [`${meeting.title} ${shortDate(meeting.date)} · AI đề xuất`, "Hệ thống", shortDate(meeting.date)],
    meeting && [`Duyệt và giao cho ${task.assigneeId ? getPerson(task.assigneeId).name : "—"}`, getPerson(projectPm(project)).name, shortDate(meeting.date)],
    task.externalKey && [`Đẩy sang Jira ${task.externalKey}`, "Hệ thống", meeting ? shortDate(meeting.date) : ""],
    task.status !== "todo" && [`Chuyển sang ${taskStatusMeta[task.status].label}`, task.assigneeId ? getPerson(task.assigneeId).name : "—", "07/10"],
  ].filter(Boolean) as string[][]

  return (
    <>
      <div className="flex items-start gap-2.5 border-b px-5 py-4.5 pr-12">
        <SheetTitle className="flex-1 text-lg leading-snug font-semibold">{task.title}</SheetTitle>
        <SheetDescription className="sr-only">Chi tiết task</SheetDescription>
      </div>
      <div className="flex flex-col gap-5 overflow-y-auto px-5 pt-4.5 pb-7">
        <div className="flex flex-wrap gap-2">
          <ProjectTag projectId={task.projectId} />
          <TaskStatusBadge status={task.status} />
          <PriorityBadge priority={task.priority} />
          {task.externalKey && <Badge variant="info">{task.externalKey}</Badge>}
          {isOverdue(task) && <Badge variant="bad">Quá hạn</Badge>}
        </div>

        {task.needsReviewReason && (
          <div className="flex flex-wrap items-center gap-2.5 rounded-xl bg-warn-soft px-3.5 py-2.5 text-[13px] text-warn">
            <span className="min-w-50 flex-1">
              <b>Cần rà soát:</b> người nói trong đoạn nguồn vừa được gắn lại. Người thực hiện chưa bị thay đổi.
            </span>
            {canPlan && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  patchTask(task.id, { needsReviewReason: undefined })
                  toast("Đã đánh dấu đã rà soát")
                }}
              >
                Đã rà soát
              </Button>
            )}
          </div>
        )}

        <dl className="grid grid-cols-1 items-center gap-x-3 gap-y-2.5 text-[13.5px] sm:grid-cols-[130px_1fr]">
          <dt className="text-muted-foreground">Trạng thái</dt>
          <dd>
            {canStatus ? (
              <NativeSelect className="w-full max-w-65" value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)} aria-label="Trạng thái">
                {taskStatuses.map((s) => (
                  <option key={s} value={s}>
                    {taskStatusMeta[s].label}
                  </option>
                ))}
              </NativeSelect>
            ) : (
              taskStatusMeta[task.status].label
            )}
          </dd>
          {status === "blocked" && (
            <>
              <dt className="text-muted-foreground">Lý do bị chặn</dt>
              <dd>
                <Input
                  className="max-w-65"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Bắt buộc khi Blocked"
                  disabled={!canStatus}
                  aria-label="Lý do bị chặn"
                />
              </dd>
            </>
          )}
          <dt className="text-muted-foreground">Người thực hiện</dt>
          <dd>
            {canPlan ? (
              <NativeSelect className="w-full max-w-65" value={assignee} onChange={(e) => setAssignee(e.target.value)} aria-label="Người thực hiện">
                <option value="">Chưa giao</option>
                {project.members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {getPerson(m.userId).name}
                  </option>
                ))}
              </NativeSelect>
            ) : (
              <PersonInline id={task.assigneeId} />
            )}
          </dd>
          <dt className="text-muted-foreground">Deadline</dt>
          <dd>
            {canPlan ? (
              <Input className="max-w-65" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} aria-label="Deadline" />
            ) : (
              <DueDate task={task} />
            )}
          </dd>
          <dt className="text-muted-foreground">Ưu tiên</dt>
          <dd>
            {canPlan ? (
              <NativeSelect className="w-full max-w-65" value={priority} onChange={(e) => setPriority(e.target.value as Priority)} aria-label="Ưu tiên">
                {(Object.keys(priorityMeta) as Priority[]).map((p) => (
                  <option key={p} value={p}>
                    {priorityMeta[p].label}
                  </option>
                ))}
              </NativeSelect>
            ) : (
              priorityMeta[task.priority].label
            )}
          </dd>
          <dt className="text-muted-foreground">Người duyệt</dt>
          <dd>
            <PersonInline id={projectPm(project)} />
          </dd>
          {task.externalLinks && task.externalLinks.length > 0 && (
            <>
              <dt className="text-muted-foreground">Đồng bộ</dt>
              <dd className="flex flex-wrap gap-1.5">
                {task.externalLinks.map((l) => {
                  const name = l.provider === "trello" ? "Trello" : "Telegram"
                  if (l.status === "failed") {
                    return (
                      <Badge key={l.provider} variant="bad" dot title={l.error}>
                        {name}: lỗi
                      </Badge>
                    )
                  }
                  return l.url ? (
                    <a key={l.provider} href={l.url} target="_blank" rel="noreferrer">
                      <Badge variant="ok" dot>
                        {name} ↗
                      </Badge>
                    </a>
                  ) : (
                    <Badge key={l.provider} variant="ok" dot>
                      {l.provider === "telegram" ? "Đã báo Telegram" : name}
                    </Badge>
                  )
                })}
              </dd>
            </>
          )}
          {task.dependsOnId && (
            <>
              <dt className="text-muted-foreground">Phụ thuộc</dt>
              <dd>
                <DependencyBadge id={task.dependsOnId} />
              </dd>
            </>
          )}
        </dl>

        <section>
          <SectionTitle>Nguồn</SectionTitle>
          {canSeeSource ? (
            <>
              <blockquote className="rounded-r-[10px] border-l-3 border-primary-pastel bg-muted px-3 py-1.5 text-[13.5px]">
                “{task.citation?.quote ?? `Đầu việc được nhắc trong ${meeting.title}.`}”
              </blockquote>
              <Link href={`/meetings/${meeting.id}?tab=transcript`} className="mt-2 inline-block" onClick={onClose}>
                <SourceStamp>
                  ▶ {meeting.title} {shortDate(meeting.date)}
                  {task.citation ? ` · ${task.citation.at}` : ""}
                </SourceStamp>
              </Link>
            </>
          ) : (
            // Được giao task không có nghĩa là được xem transcript (§13.6).
            <p className="text-[13px] text-muted-foreground">Bạn chưa có quyền xem cuộc họp nguồn của task này.</p>
          )}
        </section>

        <section>
          <SectionTitle>Tệp đính kèm · {task.files.length}/10</SectionTitle>
          <div className="flex flex-wrap gap-2">
            {task.files.map((f) => (
              <span key={f} className="flex items-center gap-2 rounded-lg border px-2.5 py-1.75 text-[12.5px] font-semibold">
                <Paperclip className="size-3.5" /> {f}
              </span>
            ))}
            {!access.isGuest && (
              <Button variant="soft" size="sm" onClick={() => toast("Chọn tệp để đính kèm")}>
                + Đính kèm
              </Button>
            )}
          </div>
        </section>

        <section>
          <SectionTitle>Bình luận · {task.comments.length}</SectionTitle>
          <div className="flex flex-col gap-2.5">
            {task.comments.map((c, i) => (
              <div key={i} className="flex gap-2.5">
                <PersonAvatar id={c.authorId} size="sm" />
                <div className="flex-1 rounded-xl bg-muted px-3 py-2 text-[13px]">
                  <b className="text-[12.5px]">{getPerson(c.authorId).name}</b>
                  <span className="ml-1.5 font-mono text-[11.5px] text-faint">{c.at}</span>
                  <p>
                    {c.body.split(/(@\S+)/).map((part, j) =>
                      part.startsWith("@") ? (
                        <b key={j} className="text-primary-text">
                          {part}
                        </b>
                      ) : (
                        part
                      )
                    )}
                  </p>
                </div>
              </div>
            ))}
          </div>
          {!access.isGuest && (
            <form
              className="mt-2.5 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                if (!comment.trim()) return
                addComment(task.id, comment.trim())
                setComment("")
              }}
            >
              <Input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Viết bình luận, @ để nhắc tên…" aria-label="Bình luận" />
              <Button type="submit">Gửi</Button>
            </form>
          )}
        </section>

        <section>
          <SectionTitle>Lịch sử</SectionTitle>
          <ul className="flex flex-col gap-2.5 text-[13px]">
            {history.map(([what, who, when]) => (
              <li key={what} className="flex items-center gap-2.5">
                <i className="size-2 shrink-0 rounded-full bg-primary-pastel" />
                {what}
                <span className="text-muted-foreground">· {who}</span>
                <span className="ml-auto font-mono text-xs text-faint">{when}</span>
              </li>
            ))}
          </ul>
        </section>

        {(canStatus || canPlan) && (
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Đóng
            </Button>
            <Button onClick={save}>Lưu thay đổi</Button>
          </div>
        )}
      </div>
    </>
  )
}

function DependencyBadge({ id }: { id: string }) {
  const dep = useWorkspace().tasks.find((t) => t.id === id)
  if (!dep) return null
  return <Badge variant={dep.status === "done" ? "ok" : "bad"}>{dep.title}</Badge>
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-2 text-[12.5px] font-bold tracking-wide text-muted-foreground uppercase">{children}</h3>
}
