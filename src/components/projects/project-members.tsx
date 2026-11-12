"use client"

import { useState } from "react"
import { Trash2 } from "lucide-react"
import { toast } from "sonner"

import { useWorkspace } from "@/components/providers/workspace-store"
import { PersonAvatar } from "@/components/shared/person"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { NativeSelect } from "@/components/ui/native-select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import * as live from "@/lib/api/live"
import { getPerson } from "@/lib/data/people"
import { disciplineLabel } from "@/lib/data/projects"
import type { ActionItem, Discipline, Project, ProjectRole } from "@/lib/data/types"

const roles: ProjectRole[] = ["PM", "MEMBER", "VIEWER"]

/**
 * Bảng thành viên dự án. Người tạo dự án (và Owner/Admin workspace) đổi được
 * quyền, vai trò chuyên môn và xoá thành viên; người khác chỉ xem.
 */
export function ProjectMembers({ project, tasks, canEdit }: { project: Project; tasks: ActionItem[]; canEdit: boolean }) {
  const { reloadWorkspace } = useWorkspace()
  const [pending, setPending] = useState<string | null>(null)
  // Xoá cần bấm hai lần: lần đầu hỏi lại ngay tại dòng.
  const [confirming, setConfirming] = useState<string | null>(null)

  const run = (userId: string, action: Promise<unknown>, done: string) => {
    setPending(userId)
    action
      .then(async () => {
        await reloadWorkspace()
        toast.success(done)
      })
      .catch((err) => toast.error("Chưa lưu được", { description: err instanceof Error ? err.message : String(err) }))
      .finally(() => {
        setPending(null)
        setConfirming(null)
      })
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Thành viên</TableHead>
          <TableHead>Vai trò chuyên môn</TableHead>
          <TableHead>Quyền</TableHead>
          <TableHead>Task đang mở</TableHead>
          {canEdit && <TableHead className="w-28" />}
        </TableRow>
      </TableHeader>
      <TableBody>
        {project.members.map((m) => {
          const name = getPerson(m.userId).fullName
          // Người tạo dự án luôn giữ quyền quản lý dự án của mình.
          const creator = m.userId === project.createdById
          const editable = canEdit && !creator
          const busy = pending === m.userId
          return (
            <TableRow key={m.userId}>
              <TableCell>
                <span className="inline-flex items-center gap-2.5 font-semibold">
                  <PersonAvatar id={m.userId} />
                  {name}
                  {creator && (
                    <Badge variant="default" dot={false}>
                      Người tạo
                    </Badge>
                  )}
                </span>
              </TableCell>
              <TableCell>
                {canEdit ? (
                  <NativeSelect
                    className="h-8 w-36 text-[13px]"
                    value={m.discipline ?? ""}
                    disabled={busy}
                    aria-label={`Vai trò chuyên môn của ${name}`}
                    onChange={(e) =>
                      run(
                        m.userId,
                        live.updateProjectMember(project.id, m.userId, { discipline: (e.target.value || null) as Discipline | null }),
                        `Đã đổi vai trò chuyên môn của ${name}`
                      )
                    }
                  >
                    <option value="">Chưa chọn</option>
                    {(Object.keys(disciplineLabel) as Discipline[]).map((d) => (
                      <option key={d} value={d}>
                        {disciplineLabel[d]}
                      </option>
                    ))}
                  </NativeSelect>
                ) : m.discipline ? (
                  disciplineLabel[m.discipline]
                ) : (
                  "—"
                )}
              </TableCell>
              <TableCell>
                {editable ? (
                  <NativeSelect
                    className="h-8 w-28 text-[13px]"
                    value={m.role}
                    disabled={busy}
                    aria-label={`Quyền của ${name}`}
                    onChange={(e) =>
                      run(
                        m.userId,
                        live.updateProjectMember(project.id, m.userId, { role: e.target.value as ProjectRole }),
                        `Đã đổi quyền của ${name} thành ${e.target.value}`
                      )
                    }
                  >
                    {roles.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </NativeSelect>
                ) : (
                  <Badge variant={m.role === "PM" ? "info" : "default"}>{m.role}</Badge>
                )}
              </TableCell>
              <TableCell>{tasks.filter((t) => t.assigneeId === m.userId && t.status !== "done").length}</TableCell>
              {canEdit && (
                <TableCell className="text-right">
                  {editable &&
                    (confirming === m.userId ? (
                      <span className="inline-flex gap-1.5">
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={busy}
                          onClick={() => run(m.userId, live.removeProjectMember(project.id, m.userId), `Đã xoá ${name} khỏi dự án`)}
                        >
                          Xoá
                        </Button>
                        <Button size="sm" variant="ghost" disabled={busy} onClick={() => setConfirming(null)}>
                          Huỷ
                        </Button>
                      </span>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Xoá ${name} khỏi dự án`}
                        title="Xoá khỏi dự án"
                        onClick={() => setConfirming(m.userId)}
                      >
                        <Trash2 />
                      </Button>
                    ))}
                </TableCell>
              )}
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
