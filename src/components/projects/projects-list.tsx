"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { cn } from "cn"

import { useUi } from "@/components/providers/ui-store"
import { useWorkspace } from "@/components/providers/workspace-store"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader, Toolbar } from "@/components/shared/page-header"
import { Panel } from "@/components/shared/panel"
import { AvatarStack, PersonAvatar, PersonInline } from "@/components/shared/person"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useViews } from "@/hooks/use-views"
import { DEMO_TODAY } from "@/lib/data/meetings"
import { getPerson } from "@/lib/data/people"
import { projectPm, projectStatusLabel, projects } from "@/lib/data/projects"
import type { ActionItem, Meeting, Project } from "@/lib/data/types"
import { shortDate } from "@/lib/format"
import { isOverdue } from "@/lib/risks"
import { matchesSearch } from "@/lib/text"

export function projectStats(project: Project, tasks: ActionItem[], meetings: Meeting[]) {
  const own = tasks.filter((t) => t.projectId === project.id)
  const done = own.filter((t) => t.status === "done").length
  const ms = meetings.filter((m) => m.projectId === project.id)
  return {
    meetings: ms.length,
    open: own.length - done,
    overdue: own.filter(isOverdue).length,
    blocked: own.filter((t) => t.status === "blocked").length,
    pct: own.length ? Math.round((done / own.length) * 100) : 0,
    lastActivity: ms.filter((m) => m.date <= DEMO_TODAY).map((m) => m.date).sort().pop() ?? "",
  }
}

export function ProjectSquare({ project, size = "md" }: { project: Project; size?: "sm" | "md" | "lg" }) {
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center font-bold text-white",
        size === "sm" && "size-7 rounded-lg text-xs",
        size === "md" && "size-10.5 rounded-xl text-base",
        size === "lg" && "size-12 rounded-[14px] text-lg"
      )}
      style={{ background: project.color }}
    >
      {project.name[0]}
    </span>
  )
}

export function ProjectsList() {
  const router = useRouter()
  const { access } = useWorkspace()
  const { openDialog } = useUi()
  const { tasks, meetings } = useViews()
  const [query, setQuery] = useState("")
  const [view, setView] = useState<"grid" | "list">("grid")

  const list = projects
    .filter((p) => access.canViewProject(p.id))
    .filter((p) => matchesSearch(query, p.name, p.key, getPerson(projectPm(p)).name))
    .map((p) => ({ p, s: projectStats(p, tasks, meetings) }))
    .sort((a, b) => (a.p.status === b.p.status ? b.s.lastActivity.localeCompare(a.s.lastActivity) : a.p.status === "active" ? -1 : 1))

  return (
    <>
      <PageHeader
        title="Dự án"
        actions={access.canCreateProject && <Button onClick={() => openDialog({ kind: "new-project" })}>+ Dự án mới</Button>}
      />
      <Toolbar>
        <Input
          className="max-w-95"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm theo tên, mã dự án hoặc PM…"
          aria-label="Tìm dự án"
        />
        <div className="ml-auto flex rounded-lg bg-muted p-0.75" role="group" aria-label="Kiểu hiển thị">
          {(
            [
              ["grid", "Thẻ"],
              ["list", "Danh sách"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={view === key}
              onClick={() => setView(key)}
              className={cn(
                "h-7.5 rounded-md px-3 text-[13px] font-semibold text-muted-foreground",
                view === key && "bg-card text-primary-text shadow-card"
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </Toolbar>

      {list.length === 0 ? (
        <Panel>
          <EmptyState title="Không tìm thấy dự án" />
        </Panel>
      ) : view === "grid" ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4.5">
          {list.map(({ p, s }) => (
            <Link
              key={p.id}
              href={`/projects/${p.id}`}
              className={cn(
                "flex flex-col gap-3.5 rounded-2xl border bg-card p-4.5 shadow-card transition hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-10px_rgb(76_124_235/0.35)] focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                p.status === "archived" && "opacity-80"
              )}
            >
              <div className="flex items-center gap-3">
                <ProjectSquare project={p} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[15.5px] font-bold">{p.name}</div>
                  <span className="font-mono text-xs text-muted-foreground">{p.key}</span>
                </div>
                {access.projectRole(p.id) && <Badge variant="info">{access.projectRole(p.id)}</Badge>}
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                {[
                  [s.meetings, "Cuộc họp"],
                  [s.open, "Task mở"],
                  [s.overdue, "Quá hạn"],
                ].map(([n, label]) => (
                  <div key={label} className="rounded-lg bg-muted px-1 py-2 text-xs text-muted-foreground">
                    <b className={cn("block text-[17px] text-foreground tabular-nums", label === "Quá hạn" && Number(n) > 0 && "text-bad")}>
                      {n}
                    </b>
                    {label}
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-2.5 text-[13px] font-semibold">
                <span className="text-muted-foreground">Tiến độ</span>
                <span className="h-2 flex-1 overflow-hidden rounded bg-muted">
                  <i className="block h-full rounded" style={{ width: `${s.pct}%`, background: p.color }} />
                </span>
                <b className="min-w-9.5 text-right tabular-nums">{s.pct}%</b>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 border-t pt-3 text-[12.5px] text-muted-foreground">
                <PersonAvatar id={projectPm(p)} size="sm" />
                {getPerson(projectPm(p)).name}
                <Badge variant={p.status === "active" ? "ok" : "default"} className="ml-auto">
                  {projectStatusLabel[p.status]}
                </Badge>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <Panel>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Dự án</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead>PM</TableHead>
                <TableHead>Thành viên</TableHead>
                <TableHead>Cuộc họp</TableHead>
                <TableHead>Task mở</TableHead>
                <TableHead>Tiến độ</TableHead>
                <TableHead>Hoạt động gần nhất</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map(({ p, s }) => (
                <TableRow key={p.id} className="cursor-pointer" onClick={() => router.push(`/projects/${p.id}`)}>
                  <TableCell>
                    <span className="inline-flex items-center gap-2.5 font-semibold">
                      <ProjectSquare project={p} size="sm" />
                      {p.name}
                      <span className="font-mono font-normal text-muted-foreground">{p.key}</span>
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge variant={p.status === "active" ? "ok" : "default"}>{projectStatusLabel[p.status]}</Badge>
                  </TableCell>
                  <TableCell>
                    <PersonInline id={projectPm(p)} />
                  </TableCell>
                  <TableCell>
                    <AvatarStack ids={p.members.map((m) => m.userId)} />
                  </TableCell>
                  <TableCell>{s.meetings}</TableCell>
                  <TableCell>
                    {s.open}
                    {s.overdue > 0 && <span className="ml-1 text-[12.5px] font-bold text-bad">· {s.overdue} quá hạn</span>}
                  </TableCell>
                  <TableCell>
                    <span className="mr-2 inline-block h-1.5 w-22.5 overflow-hidden rounded-[3px] bg-muted align-middle">
                      <i className="block h-full" style={{ width: `${s.pct}%`, background: p.color }} />
                    </span>
                    <span className="font-mono">{s.pct}%</span>
                  </TableCell>
                  <TableCell className="font-mono">{shortDate(s.lastActivity)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Panel>
      )}
    </>
  )
}
