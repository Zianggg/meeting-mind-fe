"use client"

import { FileText } from "lucide-react"
import { toast } from "sonner"

import { MeetingDocumentsPanel } from "@/components/knowledge/meeting-documents"
import { useUi } from "@/components/providers/ui-store"
import { useWorkspace } from "@/components/providers/workspace-store"
import { TaskStatusBadge } from "@/components/shared/labels"
import { Panel, PanelHeader, RowList, RowTitle, rowClass, rowLinkClass } from "@/components/shared/panel"
import { PersonAvatar } from "@/components/shared/person"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { agendaByMeeting, defaultAgenda, documentsByMeeting, participantRoleLabel } from "@/lib/data/meetings"
import { getPerson } from "@/lib/data/people"
import { disciplineLabel, getProject } from "@/lib/data/projects"
import type { Meeting } from "@/lib/data/types"

export function OverviewTab({ meeting }: { meeting: Meeting }) {
  const { access, tasks, agendas } = useWorkspace()
  const { openTask, openDialog } = useUi()
  // Cuộc họp thật: agenda từ backend (có thể trống); bản demo dùng agenda dựng sẵn.
  const agenda = meeting.serverChecked ? (agendas[meeting.id] ?? []) : (agendaByMeeting[meeting.id] ?? defaultAgenda)
  const carried = tasks
    .filter((t) => t.projectId === meeting.projectId && t.status !== "done" && t.meetingId !== meeting.id)
    .slice(0, 4)
  // Cuộc họp thật: tài liệu lấy từ backend trong MeetingDocumentsPanel; bản demo dùng danh sách dựng sẵn.
  const docs = meeting.serverChecked ? [] : (documentsByMeeting[meeting.id] ?? [`Agenda ${meeting.title}.docx`])
  const project = getProject(meeting.projectId)

  return (
    <div className="grid gap-4.5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-4.5">
        <Panel>
          <PanelHeader title="Agenda">
            {access.canManageMeeting(meeting) && (
              <Button variant="soft" size="sm" onClick={() => toast("Thêm mục agenda")}>
                + Thêm mục
              </Button>
            )}
          </PanelHeader>
          <RowList>
            {agenda.map((a, i) => (
              <div key={`${i}-${a.title}`} className={rowClass}>
                <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary-soft text-[13px] font-bold text-primary-text">
                  {i + 1}
                </span>
                <RowTitle>{a.title}</RowTitle>
                <span className="font-mono text-xs text-muted-foreground">{a.plannedMinutes} phút</span>
              </div>
            ))}
            {agenda.length === 0 && <p className="px-4.5 py-3 text-muted-foreground">Chưa có agenda</p>}
          </RowList>
        </Panel>
        <Panel>
          <PanelHeader title="Task tồn mang sang" count={carried.length} />
          <RowList>
            {carried.map((t) => (
              <button key={t.id} type="button" className={rowLinkClass} onClick={() => openTask(t.id)}>
                <RowTitle>{t.title}</RowTitle>
                <TaskStatusBadge status={t.status} />
                {t.assigneeId && <PersonAvatar id={t.assigneeId} size="sm" />}
              </button>
            ))}
            {carried.length === 0 && <p className="px-4.5 py-3 text-muted-foreground">Không có task tồn</p>}
          </RowList>
        </Panel>
      </div>
      <div className="flex flex-col gap-4.5">
        <Panel>
          <PanelHeader title="Người tham dự" count={meeting.participants.length} />
          <RowList>
            {meeting.participants.map((p) => {
              const discipline = project?.members.find((m) => m.userId === p.userId)?.discipline
              const label =
                p.userId === "guest"
                  ? "Khách hàng"
                  : p.role !== "participant"
                    ? participantRoleLabel[p.role]
                    : discipline
                      ? disciplineLabel[discipline]
                      : participantRoleLabel.participant
              return (
                <div key={p.userId} className={rowClass}>
                  <PersonAvatar id={p.userId} />
                  <RowTitle>{getPerson(p.userId).name}</RowTitle>
                  <Badge>{label}</Badge>
                </div>
              )
            })}
          </RowList>
        </Panel>
        {meeting.serverChecked ? (
          // Thêm/xóa ngang quyền sửa biên bản (PM/Admin hoặc người tạo cuộc họp).
          <MeetingDocumentsPanel meeting={meeting} canEdit={access.canEditTranscript(meeting)} />
        ) : (
          <Panel>
            <PanelHeader title="Tài liệu" count={docs.length} />
            <RowList>
              {docs.map((d) => (
                <div key={d} className={rowClass}>
                  <FileText className="size-4 text-muted-foreground" />
                  <RowTitle>{d}</RowTitle>
                  <Button variant="soft" size="sm" onClick={() => openDialog({ kind: "document", name: d })}>
                    Xem
                  </Button>
                </div>
              ))}
              {docs.length === 0 && <p className="px-4.5 py-3 text-muted-foreground">Chưa có tài liệu</p>}
            </RowList>
          </Panel>
        )}
      </div>
    </div>
  )
}
