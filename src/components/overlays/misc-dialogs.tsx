"use client"

import { useState } from "react"
import { Ban, FileText, Folder, Share2, Users, X } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"

import { DocumentContent } from "@/components/overlays/document-content"
import { FieldRow, FormField, InfoCard, Modal, Segmented } from "@/components/overlays/modal"
import { useWorkspace } from "@/components/providers/workspace-store"
import { DateTile } from "@/components/shared/labels"
import { PersonAvatar } from "@/components/shared/person"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import * as live from "@/lib/api/live"
import { getPerson } from "@/lib/data/people"
import { disciplineLabel, getProject, projects } from "@/lib/data/projects"
import type { Discipline } from "@/lib/data/types"
import { workspaceMembers } from "@/lib/data/workspace"

type Close = () => void

const cancel = (onClose: Close, label = "Hủy") => (
  <Button variant="outline" onClick={onClose}>
    {label}
  </Button>
)

/* ---------- Dự án mới: chỉ Owner/Admin (§13.3) ---------- */

export function NewProjectDialog({ onClose }: { onClose: Close }) {
  const { isLive, reloadWorkspace } = useWorkspace()
  const [name, setName] = useState("")
  const [key, setKey] = useState("")
  const [description, setDescription] = useState("")
  const pmCandidates = workspaceMembers.filter((m) => m.role === "MEMBER" && m.status === "active")

  return (
    <Modal
      onOpenChange={onClose}
      icon={Folder}
      title="Dự án mới"
      footer={
        <>
          {cancel(onClose)}
          <Button
            onClick={() => {
              if (!name.trim() || !key.trim()) return toast.error("Nhập tên và mã dự án")
              if (isLive) {
                // Backend chưa có cột mã dự án; mã chỉ dùng hiển thị (tạo từ tên).
                return live
                  .createProject({ name: name.trim(), description: description.trim() })
                  .then(async () => {
                    await reloadWorkspace()
                    toast.success(`Đã tạo dự án ${name.trim()}`)
                    onClose()
                  })
                  .catch((err) => toast.error("Không tạo được dự án", { description: err instanceof Error ? err.message : String(err) }))
              }
              toast.success(`Đã tạo dự án ${name.trim()}`)
              onClose()
            }}
          >
            Tạo dự án
          </Button>
        </>
      }
    >
      <FormField label="Tên dự án">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tên dự án" autoFocus />
      </FormField>
      <FieldRow>
        <FormField label="Mã dự án">
          <Input value={key} onChange={(e) => setKey(e.target.value.toUpperCase())} placeholder="VD: APP" maxLength={6} />
        </FormField>
        <FormField label="Bổ nhiệm PM">
          <NativeSelect defaultValue="my">
            {pmCandidates.map((m) => (
              <option key={m.userId} value={m.userId}>
                {getPerson(m.userId).fullName}
              </option>
            ))}
          </NativeSelect>
        </FormField>
      </FieldRow>
      <FormField label="Mô tả">
        <Input placeholder="Mô tả ngắn" value={description} onChange={(e) => setDescription(e.target.value)} />
      </FormField>
    </Modal>
  )
}

/* ---------- Mời thành viên (§13.2: Owner/Admin mời Member/Viewer) ---------- */

export function InviteDialog({ projectId, onClose }: { projectId?: string; onClose: Close }) {
  const { isLive, reloadWorkspace } = useWorkspace()
  const [emails, setEmails] = useState<string[]>(isLive ? [] : ["an.nguyen@congty.vn"])
  const [draft, setDraft] = useState("")
  const [role, setRole] = useState("MEMBER")
  const [selected, setSelected] = useState<string[]>(projectId ? [projectId] : [])

  const addEmail = () => {
    const v = draft.trim()
    if (!v) return
    if (!/^\S+@\S+\.\S+$/.test(v)) return toast.error("Email chưa đúng định dạng")
    setEmails((e) => (e.includes(v) ? e : [...e, v]))
    setDraft("")
  }

  return (
    <Modal
      onOpenChange={onClose}
      icon={Users}
      title="Mời thành viên"
      description="Người được mời ở trạng thái “Đã mời”, chưa có quyền cho tới khi chấp nhận."
      footer={
        <>
          {cancel(onClose)}
          <Button
            onClick={() => {
              if (!emails.length) return toast.error("Thêm ít nhất một email")
              if (isLive) {
                // Khách mời được cấp quyền theo từng cuộc họp (meeting_access), không có vai trò workspace.
                if (role === "GUEST") return toast.error("Mời khách theo cuộc họp chưa hỗ trợ", { description: "Chọn Member hoặc Viewer." })
                // Chưa có luồng gửi mail mời: chỉ thêm được người đã có tài khoản.
                const workspaceRole = role === "VIEWER" ? "VIEWER" : "MEMBER"
                return Promise.allSettled(emails.map((e) => live.inviteMember(e, workspaceRole))).then(async (results) => {
                  const failed = emails.filter((_, i) => results[i].status === "rejected")
                  const added = emails.length - failed.length
                  if (added) toast.success(`Đã thêm ${added} thành viên`)
                  if (failed.length) toast.error(`Chưa thêm được: ${failed.join(", ")}`, { description: "Người này cần đăng ký tài khoản trước." })
                  await reloadWorkspace()
                  if (!failed.length) onClose()
                })
              }
              toast.success(`Đã gửi ${emails.length} lời mời`)
              onClose()
            }}
          >
            Gửi lời mời
          </Button>
        </>
      }
    >
      <FormField label="Email" htmlFor="iv-mail">
        <div className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-xl border border-input px-2 py-1.5 focus-within:border-primary focus-within:ring-3 focus-within:ring-primary-soft">
          {emails.map((e) => (
            <span key={e} className="inline-flex items-center gap-1.5 rounded-lg bg-primary-soft px-2 py-1 text-[12.5px] font-semibold text-primary-text">
              {e}
              <button type="button" aria-label={`Xóa ${e}`} onClick={() => setEmails(emails.filter((x) => x !== e))}>
                <X className="size-3" />
              </button>
            </span>
          ))}
          <input
            id="iv-mail"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                addEmail()
              }
            }}
            onBlur={addEmail}
            placeholder="Nhập email rồi Enter"
            className="h-7.5 min-w-35 flex-1 bg-transparent outline-none"
          />
        </div>
      </FormField>
      <FormField label="Quyền workspace">
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Quyền workspace">
          {[
            ["MEMBER", "Member", "bg-[#DFF3EA] text-[#1F8F5E]"],
            ["VIEWER", "Viewer", "bg-[#E3ECFF] text-[#2E5DCC]"],
            ["GUEST", "Khách mời", "bg-[#FFF1DA] text-[#B26A0A]"],
          ].map(([value, label, tone]) => (
            <label
              key={value}
              className={cn(
                "flex cursor-pointer items-center gap-2.5 rounded-xl border border-input px-3 py-2.5 text-[13px] font-semibold has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                role === value && "border-primary bg-primary-soft text-primary-text"
              )}
            >
              <input type="radio" name="iv-role" className="sr-only" checked={role === value} onChange={() => setRole(value)} />
              <span className={cn("grid size-7 place-items-center rounded-lg text-xs font-bold", tone)}>{label[0]}</span>
              {label}
            </label>
          ))}
        </div>
      </FormField>
      <FormField label="Thêm vào dự án">
        <div className="max-h-42 overflow-auto rounded-xl border border-input p-1.5">
          {projects
            .filter((p) => p.status === "active")
            .map((p) => (
              <label key={p.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.75 text-[13px] font-medium hover:bg-muted">
                <Checkbox
                  checked={selected.includes(p.id)}
                  onCheckedChange={(c) => setSelected(c ? [...selected, p.id] : selected.filter((x) => x !== p.id))}
                />
                <i className="size-2.5 rounded-[3px]" style={{ background: p.color }} />
                {p.name}
              </label>
            ))}
        </div>
      </FormField>
      <FieldRow>
        <FormField label="Vai trò chuyên môn">
          <NativeSelect defaultValue="BACKEND">
            {(Object.keys(disciplineLabel) as Discipline[]).map((d) => (
              <option key={d} value={d}>
                {disciplineLabel[d]}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField label="Hết hạn lời mời">
          <NativeSelect defaultValue="7">
            <option value="7">7 ngày</option>
            <option value="30">30 ngày</option>
          </NativeSelect>
        </FormField>
      </FieldRow>
      <FormField label="Lời nhắn">
        <Textarea defaultValue="Chào bạn, mời bạn tham gia workspace MeetingMind của nhóm." />
      </FormField>
    </Modal>
  )
}

/* ---------- Chia sẻ biên bản ---------- */

export function ShareDialog({ meetingId, onClose }: { meetingId: string; onClose: Close }) {
  const meeting = useWorkspace().meetings.find((m) => m.id === meetingId)
  const [scope, setScope] = useState("minutes")
  if (!meeting) return null
  const insiders = meeting.participants.map((p) => p.userId)
  const others = workspaceMembers
    .map((m) => m.userId)
    .filter((id) => !insiders.includes(id) && id !== "guest" && id !== "admin")
  const link = `https://meetingmind.vn/m/${meeting.id}/bien-ban`

  return (
    <Modal
      onOpenChange={onClose}
      icon={Share2}
      title="Chia sẻ biên bản"
      footer={
        <>
          {cancel(onClose)}
          <Button
            onClick={() => {
              toast.success("Đã chia sẻ biên bản")
              onClose()
            }}
          >
            Chia sẻ
          </Button>
        </>
      }
    >
      <InfoCard icon={<DateTile date={meeting.date} />} aside={<Badge variant="ok">Đã duyệt</Badge>}>
        <b>Biên bản · {meeting.title}</b>
        <br />
        <span className="text-muted-foreground">{getProject(meeting.projectId)?.name ?? "Cá nhân"}</span>
      </InfoCard>
      <FormField label="Người đã có quyền xem">
        <div className="flex flex-wrap gap-1">
          {insiders.map((id) => (
            <PersonAvatar key={id} id={id} />
          ))}
        </div>
      </FormField>
      <FormField label="Chia sẻ thêm cho">
        <div className="max-h-42 overflow-auto rounded-xl border border-input p-1.5">
          {others.map((id) => (
            <label key={id} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.75 text-[13px] font-medium hover:bg-muted">
              <Checkbox />
              <PersonAvatar id={id} size="sm" />
              {getPerson(id).name}
            </label>
          ))}
        </div>
      </FormField>
      <FormField label="Quyền">
        <Segmented
          name="sh-scope"
          label="Quyền chia sẻ"
          value={scope}
          onChange={setScope}
          options={[
            { value: "minutes", label: "Chỉ xem biên bản" },
            { value: "transcript", label: "Biên bản + transcript" },
          ]}
        />
      </FormField>
      <FormField label="Liên kết nội bộ" htmlFor="sh-link">
        <div className="flex gap-2">
          <Input id="sh-link" readOnly value={link} onFocus={(e) => e.target.select()} />
          <Button
            variant="soft"
            onClick={() =>
              navigator.clipboard
                .writeText(link)
                .then(() => toast.success("Đã sao chép liên kết"))
                .catch(() => toast("Nhấn Ctrl+C để sao chép"))
            }
          >
            Sao chép
          </Button>
        </div>
      </FormField>
      <p className="text-[12.5px] text-muted-foreground">
        Người nhận vẫn phải có quyền xem cuộc họp; liên kết không tự cấp quyền.
      </p>
    </Modal>
  )
}

/* ---------- Xem tài liệu ---------- */

export function DocumentDialog({ name, onClose }: { name: string; onClose: Close }) {
  const kind = name.endsWith(".pdf") ? "PDF" : name.endsWith(".xlsx") ? "Bảng tính" : "Tài liệu"
  return (
    <Modal onOpenChange={onClose} icon={FileText} title={name} wide footer={<Button onClick={onClose}>Đóng</Button>}>
      <div className="flex flex-wrap items-center gap-2.5 text-[12.5px] text-muted-foreground">
        <Badge variant="info">{kind}</Badge>
        Chỉ xem · theo quyền cuộc họp
      </div>
      <div className="max-h-[62vh] overflow-auto rounded-[14px] bg-muted p-4.5">
        <div className="rounded-lg bg-white px-8 py-7 text-[13.5px] leading-relaxed text-[#1A2440] shadow-card">
          <DocumentContent name={name} />
        </div>
      </div>
    </Modal>
  )
}

/* ---------- Lý do: bỏ qua cảnh báo, chuyển Blocked ---------- */

function ReasonDialog({
  title,
  label,
  placeholder,
  confirm,
  icon,
  onConfirm,
  onClose,
}: {
  title: string
  label: string
  placeholder: string
  confirm: string
  icon: typeof Ban
  onConfirm: (reason: string) => void
  onClose: Close
}) {
  const [reason, setReason] = useState("")
  const submit = () => {
    if (!reason.trim()) return toast.error("Nhập lý do trước khi tiếp tục")
    onConfirm(reason.trim())
    onClose()
  }
  return (
    <Modal
      onOpenChange={onClose}
      icon={icon}
      tone="bad"
      title={title}
      footer={
        <>
          {cancel(onClose)}
          <Button variant="danger" onClick={submit}>
            {confirm}
          </Button>
        </>
      }
    >
      <FormField label={label}>
        <Input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder={placeholder}
          autoFocus
        />
      </FormField>
    </Modal>
  )
}

export function IgnoreRiskDialog({ riskKey, title, onClose }: { riskKey: string; title: string; onClose: Close }) {
  const { ignoreRisk } = useWorkspace()
  return (
    <ReasonDialog
      title="Bỏ qua cảnh báo"
      label={`Lý do bỏ qua · ${title}`}
      placeholder="VD: Đã thống nhất lùi hạn với khách"
      confirm="Bỏ qua"
      icon={X}
      onClose={onClose}
      onConfirm={() => {
        ignoreRisk(riskKey)
        toast("Đã bỏ qua cảnh báo · đã ghi lý do")
      }}
    />
  )
}

export function BlockReasonDialog({ taskId, onClose }: { taskId: string; onClose: Close }) {
  const { tasks, moveTask } = useWorkspace()
  const task = tasks.find((t) => t.id === taskId)
  return (
    <ReasonDialog
      title="Lý do bị chặn"
      label={task?.title ?? "Task"}
      placeholder="VD: Chờ thông tin từ khách"
      confirm="Chuyển sang Blocked"
      icon={Ban}
      onClose={onClose}
      onConfirm={(reason) => {
        moveTask(taskId, "blocked", reason)
        toast("Đã chuyển sang Blocked")
      }}
    />
  )
}
