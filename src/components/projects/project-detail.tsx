"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { CalendarDays, CircleCheck, Clock, Users } from "lucide-react"
import { toast } from "sonner"

import { ProgressRing } from "@/components/charts/charts"
import { DeadlinePanel, MeetingsTrendPanel, TaskStatusPanel, WorkloadPanel } from "@/components/charts/widgets"
import { ProjectMembers } from "@/components/projects/project-members"
import { TaskBoard } from "@/components/work/work-view"
import { ProjectSquare, projectStats } from "@/components/projects/projects-list"
import { useUi } from "@/components/providers/ui-store"
import { useWorkspace } from "@/components/providers/workspace-store"
import { EmptyState } from "@/components/shared/empty-state"
import { NoAccess } from "@/components/shared/guard"
import { KpiCard } from "@/components/shared/kpi-card"
import { DateCell, DueDate, PhaseBadge, PriorityBadge, TaskStatusBadge } from "@/components/shared/labels"
import { Panel, PanelBody, PanelHeader, RowList, RowTitle, rowLinkClass } from "@/components/shared/panel"
import { PersonAvatar, PersonInline } from "@/components/shared/person"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useViews } from "@/hooks/use-views"
import { TODAY, sourceLabel } from "@/lib/data/meetings"
import { ME } from "@/lib/data/people"
import { getProject, minutesTemplates, projectStatusLabel } from "@/lib/data/projects"
import { shortDate } from "@/lib/format"

export function ProjectDetail({ id }: { id: string }) {
  const router = useRouter()
  const { access } = useWorkspace()
  const { openTask, openDialog } = useUi()
  const { tasks, meetings, meetingById } = useViews()
  const project = getProject(id)

  if (!project) {
    return (
      <Panel>
        <EmptyState title="Không tìm thấy dự án">
          <Button asChild variant="soft">
            <Link href="/projects">Tất cả dự án</Link>
          </Button>
        </EmptyState>
      </Panel>
    )
  }
  // Người không thuộc project không xem được project, trừ Owner/Admin (§13.3).
  if (!access.canViewProject(project.id)) {
    return <NoAccess title="Bạn không thuộc dự án này" description="Nhờ PM hoặc Admin thêm bạn vào dự án." />
  }

  const manage = access.canManageProject(project.id)
  const s = projectStats(project, tasks, meetings)
  const ptasks = tasks.filter((t) => t.projectId === project.id)
  const pmeetings = meetings.filter((m) => m.projectId === project.id)
  const backlog = ptasks.filter((t) => t.status !== "done")
  const next = pmeetings
    .filter((m) => m.date >= TODAY && (m.phase === "scheduled" || m.phase === "bot_scheduled"))
    .sort((a, b) => a.date.localeCompare(b.date))[0]

  return (
    <>
      <div className="mb-4.5 flex flex-wrap items-center gap-3.5">
        <ProjectSquare project={project} size="lg" />
        <div className="min-w-0 flex-1 basis-48">
          <h1 className="text-2xl font-bold tracking-tight">{project.name}</h1>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
            <span className="font-mono">{project.key}</span>
            <Badge variant={project.status === "active" ? "ok" : "default"}>{projectStatusLabel[project.status]}</Badge>
            {access.projectRole(project.id) && <Badge variant="info">Bạn là {access.projectRole(project.id)}</Badge>}
          </div>
        </div>
        <Button asChild variant="soft" className="ml-auto">
          <Link href="/projects">← Tất cả dự án</Link>
        </Button>
      </div>

      <div className="mb-4.5 grid grid-cols-2 gap-4.5 xl:grid-cols-4">
        <KpiCard label="Cuộc họp" value={s.meetings} icon={CalendarDays} />
        <KpiCard label="Task mở" value={s.open} icon={CircleCheck} tone="ok" />
        <KpiCard label="Quá hạn" value={s.overdue} icon={Clock} tone="bad" />
        <KpiCard label="Thành viên" value={project.members.length} icon={Users} tone="ai" />
      </div>

      <Tabs defaultValue="overview" className="gap-4.5">
        <TabsList>
          <TabsTrigger value="overview">Tổng quan</TabsTrigger>
          <TabsTrigger value="meetings">Cuộc họp</TabsTrigger>
          <TabsTrigger value="tasks">Công việc</TabsTrigger>
          <TabsTrigger value="backlog">Task tồn</TabsTrigger>
          <TabsTrigger value="members">Thành viên</TabsTrigger>
          {manage && <TabsTrigger value="settings">Cấu hình</TabsTrigger>}
        </TabsList>

        <TabsContent value="overview" className="flex flex-col gap-4.5">
          <div className="grid gap-4.5 md:grid-cols-2 xl:grid-cols-3">
            <Panel>
              <PanelHeader title="Tiến độ dự án" />
              <PanelBody className="flex flex-wrap items-center gap-5">
                <ProgressRing pct={s.pct} label="hoàn thành" />
                <dl className="grid min-w-36 flex-1 gap-2 text-[13px]">
                  <ProgressFact label="Task đã xong" value={`${ptasks.length - s.open}/${ptasks.length}`} />
                  <ProgressFact label="Đang bị chặn" value={s.blocked} />
                  <ProgressFact label="Quá hạn" value={s.overdue} />
                  <ProgressFact label="Họp gần nhất" value={s.lastActivity ? shortDate(s.lastActivity) : "—"} />
                </dl>
              </PanelBody>
            </Panel>
            <TaskStatusPanel tasks={ptasks} title="Task theo trạng thái" />
            <WorkloadPanel tasks={ptasks} title="Việc theo thành viên" className="md:col-span-2 xl:col-span-1" />
          </div>
          <div className="grid gap-4.5 md:grid-cols-2">
            <MeetingsTrendPanel meetings={pmeetings} />
            <DeadlinePanel tasks={ptasks} />
          </div>
          <section aria-labelledby="project-board" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="project-board" className="text-base font-bold tracking-tight">
                Task board của dự án
              </h2>
              <span className="text-[12.5px] text-muted-foreground">Kéo thẻ sang cột khác để đổi trạng thái, bấm để xem chi tiết</span>
              <Button asChild variant="ghost" size="sm" className="ml-auto">
                <Link href="/work/board">Mở Task board đầy đủ</Link>
              </Button>
            </div>
            {ptasks.length ? (
              <TaskBoard filter={(t) => t.projectId === project.id} hideProject />
            ) : (
              <Panel>
                <EmptyState title="Dự án chưa có task" className="py-8" />
              </Panel>
            )}
          </section>
        </TabsContent>

        <TabsContent value="meetings">
          <Panel>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Cuộc họp</TableHead>
                  <TableHead>Thời gian</TableHead>
                  <TableHead>Hình thức</TableHead>
                  <TableHead>Trạng thái</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pmeetings.map((m) => (
                  <TableRow key={m.id} className="cursor-pointer" onClick={() => router.push(`/meetings/${m.id}`)}>
                    <TableCell className="font-semibold">{m.title}</TableCell>
                    <TableCell>
                      <DateCell meeting={m} />
                    </TableCell>
                    <TableCell>{sourceLabel[m.sourceType]}</TableCell>
                    <TableCell>
                      <PhaseBadge phase={m.phase} meeting={m} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {pmeetings.length === 0 && <EmptyState title="Chưa có cuộc họp" className="py-8" />}
          </Panel>
        </TabsContent>

        <TabsContent value="tasks">
          <Panel>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Task</TableHead>
                  <TableHead>Người thực hiện</TableHead>
                  <TableHead>Deadline</TableHead>
                  <TableHead>Ưu tiên</TableHead>
                  <TableHead>Trạng thái</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ptasks.map((t) => (
                  <TableRow key={t.id} className="cursor-pointer" onClick={() => openTask(t.id)}>
                    <TableCell className="min-w-50 font-semibold whitespace-normal">{t.title}</TableCell>
                    <TableCell>
                      <PersonInline id={t.assigneeId} />
                    </TableCell>
                    <TableCell>
                      <DueDate task={t} />
                    </TableCell>
                    <TableCell>
                      <PriorityBadge priority={t.priority} />
                    </TableCell>
                    <TableCell>
                      <TaskStatusBadge status={t.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {ptasks.length === 0 && <EmptyState title="Chưa có task" className="py-8" />}
          </Panel>
        </TabsContent>

        <TabsContent value="backlog">
          <Panel>
            <PanelHeader title="Task chưa xong" count={backlog.length}>
              {manage && next && (
                <Button size="sm" onClick={() => toast.success(`Đã đưa ${backlog.length} task vào agenda ${next.title} ${shortDate(next.date)}`)}>
                  Chuyển vào cuộc họp tiếp theo
                </Button>
              )}
            </PanelHeader>
            <RowList>
              {backlog.map((t) => {
                const src = meetingById.get(t.meetingId)
                return (
                  <button key={t.id} type="button" className={rowLinkClass} onClick={() => openTask(t.id)}>
                    <RowTitle>{t.title}</RowTitle>
                    {src && (
                      <span className="text-[12.5px] text-muted-foreground">
                        {src.title} {shortDate(src.date)}
                      </span>
                    )}
                    <TaskStatusBadge status={t.status} />
                    {t.assigneeId ? <PersonAvatar id={t.assigneeId} size="sm" /> : <Badge variant="warn">Chưa giao</Badge>}
                  </button>
                )
              })}
              {backlog.length === 0 && <p className="px-4.5 py-3 text-muted-foreground">Không có task tồn</p>}
            </RowList>
          </Panel>
        </TabsContent>

        <TabsContent value="members">
          <Panel>
            <PanelHeader title="Thành viên dự án">
              {manage && (
                <Button size="sm" onClick={() => openDialog({ kind: "project-member", projectId: project.id })}>
                  + Thêm thành viên
                </Button>
              )}
            </PanelHeader>
            <ProjectMembers
              project={project}
              tasks={ptasks}
              canEdit={project.createdById === ME || access.isAdmin}
            />
            <p className="border-t px-4.5 py-3 text-xs text-muted-foreground">
              Quyền và vai trò chuyên môn là hai trục riêng. AI có thể gợi ý vai trò chuyên môn nhưng không bao giờ đổi quyền. Chỉ
              người tạo dự án (và Owner/Admin) sửa hoặc xoá được thành viên.
            </p>
          </Panel>
        </TabsContent>

        {manage && (
          <TabsContent value="settings">
            <Panel>
              <PanelBody className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
                <SettingField label="Múi giờ">
                  <NativeSelect className="w-full">
                    <option>GMT+7 · Asia/Ho_Chi_Minh</option>
                  </NativeSelect>
                </SettingField>
                <SettingField label="Ngôn ngữ">
                  <NativeSelect className="w-full">
                    <option>Tiếng Việt</option>
                  </NativeSelect>
                </SettingField>
                <SettingField label="Mẫu biên bản mặc định">
                  <NativeSelect className="w-full" defaultValue={project.minutesTemplate}>
                    {minutesTemplates.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </NativeSelect>
                </SettingField>
                <SettingField label="Nhắc việc">
                  <NativeSelect className="w-full">
                    <option>Trước hạn 1 ngày</option>
                    <option>Trước hạn 2 ngày</option>
                  </NativeSelect>
                </SettingField>
                <SettingField label="Jira project">
                  <Input defaultValue={project.jiraKey ?? ""} placeholder="Chưa map" />
                </SettingField>
              </PanelBody>
              <div className="flex justify-end border-t px-4.5 py-3">
                <Button onClick={() => toast.success("Đã lưu cấu hình dự án")}>Lưu</Button>
              </div>
            </Panel>
          </TabsContent>
        )}
      </Tabs>
    </>
  )
}

function ProgressFact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-dashed pb-1.5 last:border-0 last:pb-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  )
}

function SettingField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-[13px]">
      <span className="text-[12.5px] font-semibold text-muted-foreground">{label}</span>
      {children}
    </label>
  )
}
