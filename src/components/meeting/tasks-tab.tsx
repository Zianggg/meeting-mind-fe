"use client"

import { useUi } from "@/components/providers/ui-store"
import { useWorkspace } from "@/components/providers/workspace-store"
import { EmptyState } from "@/components/shared/empty-state"
import { DueDate, TaskStatusBadge } from "@/components/shared/labels"
import { Panel } from "@/components/shared/panel"
import { PersonInline } from "@/components/shared/person"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ReviewCard } from "@/components/work/review-card"
import type { Meeting } from "@/lib/data/types"

export function TasksTab({ meeting }: { meeting: Meeting }) {
  const { reviews, tasks } = useWorkspace()
  const { openTask } = useUi()
  const proposals = reviews.filter((r) => r.meetingId === meeting.id)
  const official = tasks.filter((t) => t.meetingId === meeting.id)

  if (proposals.length) {
    return (
      <Panel>
        {proposals.map((r) => (
          <ReviewCard key={r.id} review={r} />
        ))}
      </Panel>
    )
  }

  if (!official.length) {
    return (
      <Panel>
        <EmptyState title="Chưa có task từ cuộc họp này" className="py-8" />
      </Panel>
    )
  }

  return (
    <Panel>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Task</TableHead>
            <TableHead>Người thực hiện</TableHead>
            <TableHead>Deadline</TableHead>
            <TableHead>Trạng thái</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {official.map((t) => (
            <TableRow key={t.id} className="cursor-pointer" onClick={() => openTask(t.id)}>
              <TableCell className="min-w-50 font-semibold whitespace-normal">{t.title}</TableCell>
              <TableCell>
                <PersonInline id={t.assigneeId} />
              </TableCell>
              <TableCell>
                <DueDate task={t} />
              </TableCell>
              <TableCell>
                <TaskStatusBadge status={t.status} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Panel>
  )
}
