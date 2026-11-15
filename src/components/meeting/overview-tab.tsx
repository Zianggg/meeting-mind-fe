"use client"

import { toast } from "sonner"

import { MeetingDocumentsPanel } from "@/components/knowledge/meeting-documents"
import { useUi } from "@/components/providers/ui-store"
import { useWorkspace } from "@/components/providers/workspace-store"
import { TaskStatusBadge } from "@/components/shared/labels"
import { Panel, PanelHeader, RowList, RowTitle, rowClass, rowLinkClass } from "@/components/shared/panel"
import { PersonAvatar } from "@/components/shared/person"
import { Badge } from "@/components/ui/badge"
import { InfoHint } from "@/components/ui/info-hint"
import { NativeSelect } from "@/components/ui/native-select"
import { participantRoleLabel } from "@/lib/data/meetings"
import { ME, getPerson } from "@/lib/data/people"
import { disciplineLabel, getProject } from "@/lib/data/projects"
import type { Meeting } from "@/lib/data/types"

const RECORDER_HINT =
  "Transcript của thư ký mọi người tham dự xem được sau khi PM duyệt; bản ghi của mỗi người chỉ người đó xem."
const APPROVER_HINT =
  "Người này duyệt biên bản và các task AI đề xuất của cuộc họp, bên cạnh PM. Dự án chưa có PM mà không chọn ai thì người tạo cuộc họp duyệt."

export function OverviewTab({ meeting }: { meeting: Meeting }) {
  const { access, tasks, agendas, setRecorder, setApprover } = useWorkspace()
  const { openTask } = useUi()
  const agenda = agendas[meeting.id] ?? []
  const carried = tasks
    .filter((t) => t.projectId === meeting.projectId && t.status !== "done" && t.meetingId !== meeting.id)
    .slice(0, 4)
  const project = getProject(meeting.projectId)

  const secretaryId = meeting.participants.find((p) => p.role === "secretary")?.userId
  // Backend cho người quản lý dự án và người tạo cuộc họp đổi thư ký.
  const canSetRecorder = access.canManageMeeting(meeting) || meeting.createdById === ME

  return (
    <div className="grid gap-4.5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-4.5">
        <Panel>
          <PanelHeader title="Agenda" />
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
                p.role !== "participant"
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
          {/* Thư ký: transcript của người này ai tham dự cũng xem được sau khi duyệt. Ai xem
              cuộc họp cũng thấy thư ký là ai; người quản lý và người tạo cuộc họp đổi được. */}
          {meeting.serverChecked && meeting.sourceType !== "meeting_link" && !canSetRecorder && (
            <div className="flex items-center justify-between gap-3 border-t px-4.5 py-3 text-[13px]">
              <span className="flex items-center gap-1.5 font-semibold">
                Thư ký ghi âm cuộc họp
                <InfoHint label="Giải thích: thư ký ghi âm">{RECORDER_HINT}</InfoHint>
              </span>
              <span className={secretaryId ? "font-medium" : "text-muted-foreground"}>
                {secretaryId ? getPerson(secretaryId).name : "Chưa chỉ định"}
              </span>
            </div>
          )}
          {meeting.serverChecked && canSetRecorder && meeting.sourceType !== "meeting_link" && (
            <div className="flex flex-col gap-1.5 border-t px-4.5 py-3 text-[13px]">
              <span className="flex items-center gap-1.5 font-semibold">
                Thư ký ghi âm cuộc họp
                <InfoHint label="Giải thích: thư ký ghi âm">{RECORDER_HINT}</InfoHint>
              </span>
              <NativeSelect
                value={secretaryId ?? ""}
                onChange={(e) => {
                  setRecorder(meeting.id, e.target.value || null)
                  toast.success(e.target.value ? `Đã chỉ định ${getPerson(e.target.value).name} ghi âm chính` : "Đã bỏ chỉ định thư ký")
                }}
                aria-label="Người ghi âm chính"
              >
                <option value="">Không chỉ định</option>
                {meeting.participants.map((p) => (
                  <option key={p.userId} value={p.userId}>
                    {getPerson(p.userId).name}
                  </option>
                ))}
              </NativeSelect>
            </div>
          )}
          {/* Người duyệt: duyệt biên bản và task AI đề xuất của cuộc họp, bên cạnh PM. */}
          {meeting.serverChecked && meeting.projectId && (access.canManageMeeting(meeting) || meeting.createdById === ME) && (
            <div className="flex flex-col gap-1.5 border-t px-4.5 py-3 text-[13px]">
              <span className="flex items-center gap-1.5 font-semibold">
                Người duyệt biên bản và task
                <InfoHint label="Giải thích: người duyệt">{APPROVER_HINT}</InfoHint>
              </span>
              <NativeSelect
                value={meeting.approverId ?? ""}
                onChange={(e) => {
                  setApprover(meeting.id, e.target.value || null)
                  toast.success(e.target.value ? `Đã chọn ${getPerson(e.target.value).name} làm người duyệt` : "Đã bỏ chọn người duyệt")
                }}
                aria-label="Người duyệt biên bản và task"
              >
                <option value="">PM dự án (mặc định)</option>
                {meeting.participants.map((p) => (
                  <option key={p.userId} value={p.userId}>
                    {getPerson(p.userId).name}
                  </option>
                ))}
              </NativeSelect>
            </div>
          )}
        </Panel>
        {/* Thêm/xóa ngang quyền sửa biên bản (PM/Admin hoặc người tạo cuộc họp). */}
        <MeetingDocumentsPanel meeting={meeting} canEdit={access.canEditTranscript(meeting)} />
      </div>
    </div>
  )
}
