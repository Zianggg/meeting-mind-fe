"use client"

import { useState } from "react"
import { Ban, Folder, Share2, UserPlus, Users, X } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"

import { FormField, InfoCard, Modal } from "@/components/overlays/modal"
import { useWorkspace } from "@/components/providers/workspace-store"
import { DateTile } from "@/components/shared/labels"
import { PersonAvatar } from "@/components/shared/person"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import * as live from "@/lib/api/live"
import { getPerson } from "@/lib/data/people"
import { disciplineLabel, getProject } from "@/lib/data/projects"
import type { Discipline, ProjectRole } from "@/lib/data/types"
import { workspaceMembers } from "@/lib/data/workspace"

type Close = () => void

const cancel = (onClose: Close, label = "Hủy") => (
  <Button variant="outline" onClick={onClose}>
    {label}
  </Button>
)

/* ---------- Dự án mới: chỉ Owner/Admin (§13.3) ---------- */

export function NewProjectDialog({ onClose }: { onClose: Close }) {
  const { reloadWorkspace } = useWorkspace()
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [pending, setPending] = useState(false)

  const create = () => {
    if (!name.trim()) return toast.error("Nhập tên dự án")
    setPending(true)
    live
      .createProject({ name: name.trim(), description: description.trim() })
      .then(async () => {
        await reloadWorkspace()
        toast.success(`Đã tạo dự án ${name.trim()}`)
        onClose()
      })
      .catch((err) => toast.error("Không tạo được dự án", { description: err instanceof Error ? err.message : String(err) }))
      .finally(() => setPending(false))
  }

  return (
    <Modal
      onOpenChange={onClose}
      icon={Folder}
      title="Dự án mới"
      footer={
        <>
          {cancel(onClose)}
          <Button disabled={pending} onClick={create}>
            {pending ? "Đang tạo…" : "Tạo dự án"}
          </Button>
        </>
      }
    >
      <FormField label="Tên dự án">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tên dự án" autoFocus />
      </FormField>
      <FormField label="Mô tả">
        <Input placeholder="Mô tả ngắn" value={description} onChange={(e) => setDescription(e.target.value)} />
      </FormField>
    </Modal>
  )
}

/* ---------- Mời thành viên (§13.2: Owner/Admin mời Member/Viewer) ---------- */

export function InviteDialog({ onClose }: { onClose: Close }) {
  const { reloadWorkspace } = useWorkspace()
  const [emails, setEmails] = useState<string[]>([])
  const [draft, setDraft] = useState("")
  const [role, setRole] = useState<"MEMBER" | "VIEWER">("MEMBER")
  const [pending, setPending] = useState(false)

  const addEmail = () => {
    const v = draft.trim()
    if (!v) return
    if (!/^\S+@\S+\.\S+$/.test(v)) return toast.error("Email chưa đúng định dạng")
    setEmails((e) => (e.includes(v) ? e : [...e, v]))
    setDraft("")
  }

  // Người đã có tài khoản được thêm ngay; email chưa có tài khoản nhận mail mời.
  const invite = () => {
    if (!emails.length) return toast.error("Thêm ít nhất một email")
    setPending(true)
    Promise.allSettled(emails.map((e) => live.inviteMember(e, role)))
      .then(async (results) => {
        const mailed = emails.filter((_, i) => {
          const r = results[i]
          return r.status === "fulfilled" && !!r.value?.invited
        })
        const failed = emails.flatMap((e, i) => {
          const r = results[i]
          return r.status === "rejected" ? [{ email: e, reason: r.reason instanceof Error ? r.reason.message : String(r.reason) }] : []
        })
        const added = emails.length - mailed.length - failed.length
        if (added) toast.success(`Đã thêm ${added} thành viên vào workspace`)
        if (mailed.length) toast.success(`Đã gửi lời mời qua email tới ${mailed.join(", ")}`, { description: "Link mời có hiệu lực 7 ngày." })
        for (const f of failed) toast.error(`Chưa mời được ${f.email}`, { description: f.reason })
        await reloadWorkspace()
        if (!failed.length) onClose()
      })
      .finally(() => setPending(false))
  }

  return (
    <Modal
      onOpenChange={onClose}
      icon={Users}
      title="Mời thành viên"
      description="Người đã có tài khoản được thêm ngay; email chưa có tài khoản sẽ nhận thư mời để đăng ký hoặc đăng nhập bằng Google."
      footer={
        <>
          {cancel(onClose)}
          <Button disabled={pending} onClick={invite}>
            {pending ? "Đang mời…" : "Mời vào workspace"}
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
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Quyền workspace">
          {(
            [
              ["MEMBER", "Member", "bg-[#DFF3EA] text-[#1F8F5E]"],
              ["VIEWER", "Viewer", "bg-[#E3ECFF] text-[#2E5DCC]"],
            ] as const
          ).map(([value, label, tone]) => (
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
    </Modal>
  )
}

/* ---------- Chia sẻ biên bản ---------- */

export function ShareDialog({ meetingId, onClose }: { meetingId: string; onClose: Close }) {
  const meeting = useWorkspace().meetings.find((m) => m.id === meetingId)
  if (!meeting) return null
  const link = `${window.location.origin}/meetings/${meeting.id}?tab=minutes`

  return (
    <Modal onOpenChange={onClose} icon={Share2} title="Chia sẻ biên bản" footer={<Button onClick={onClose}>Đóng</Button>}>
      <InfoCard icon={<DateTile date={meeting.date} />}>
        <b>Biên bản · {meeting.title}</b>
        <br />
        <span className="text-muted-foreground">{getProject(meeting.projectId)?.name ?? "Cá nhân"}</span>
      </InfoCard>
      <FormField label="Người đã có quyền xem">
        <div className="flex flex-wrap gap-1">
          {meeting.participants.map((p) => (
            <PersonAvatar key={p.userId} id={p.userId} />
          ))}
        </div>
      </FormField>
      <FormField label="Liên kết" htmlFor="sh-link">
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

/* ---------- Thêm thành viên dự án (PM thêm Member/Viewer, Owner/Admin thêm cả PM) ---------- */

export function AddProjectMemberDialog({ projectId, onClose }: { projectId: string; onClose: Close }) {
  const { access, reloadWorkspace } = useWorkspace()
  const project = getProject(projectId)
  const inProject = new Set(project?.members.map((m) => m.userId))
  const candidates = workspaceMembers.filter((m) => m.status === "active" && !inProject.has(m.userId)).map((m) => m.userId)
  const [userId, setUserId] = useState(candidates[0] ?? "")
  const [role, setRole] = useState<ProjectRole>("MEMBER")
  const [discipline, setDiscipline] = useState<Discipline | "">("")
  const [pending, setPending] = useState(false)

  const submit = () => {
    if (!userId) return toast.error("Chọn người cần thêm")
    setPending(true)
    live
      .addProjectMember(projectId, userId, role, discipline || null)
      .then(async () => {
        await reloadWorkspace()
        toast.success(`Đã thêm ${getPerson(userId).fullName} vào dự án`)
        onClose()
      })
      .catch((err) => toast.error("Chưa thêm được", { description: err instanceof Error ? err.message : String(err) }))
      .finally(() => setPending(false))
  }

  return (
    <Modal
      onOpenChange={onClose}
      icon={UserPlus}
      title="Thêm thành viên dự án"
      description={project?.name}
      footer={
        <>
          {cancel(onClose)}
          <Button disabled={pending || !candidates.length} onClick={submit}>
            {pending ? "Đang thêm…" : "Thêm vào dự án"}
          </Button>
        </>
      }
    >
      {candidates.length === 0 ? (
        <p className="rounded-[14px] bg-muted px-3.5 py-3 text-[13px] text-muted-foreground">
          Mọi thành viên workspace đã ở trong dự án. Mời thêm người vào workspace ở Cài đặt › Thành viên.
        </p>
      ) : (
        <>
          <FormField label="Thành viên">
            <NativeSelect className="w-full" value={userId} onChange={(e) => setUserId(e.target.value)}>
              {candidates.map((id) => (
                <option key={id} value={id}>
                  {getPerson(id).fullName}
                  {getPerson(id).email ? ` · ${getPerson(id).email}` : ""}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <FormField label="Quyền trong dự án">
            <NativeSelect className="w-full" value={role} onChange={(e) => setRole(e.target.value as ProjectRole)}>
              {access.isAdmin && <option value="PM">PM · quản lý dự án, duyệt biên bản</option>}
              <option value="MEMBER">Member · tạo cuộc họp, làm task</option>
              <option value="VIEWER">Viewer · chỉ xem</option>
            </NativeSelect>
          </FormField>
          <FormField label="Vai trò chuyên môn">
            <NativeSelect className="w-full" value={discipline} onChange={(e) => setDiscipline(e.target.value as Discipline | "")}>
              <option value="">Không chọn</option>
              {(Object.keys(disciplineLabel) as Discipline[]).map((d) => (
                <option key={d} value={d}>
                  {disciplineLabel[d]}
                </option>
              ))}
            </NativeSelect>
          </FormField>
        </>
      )}
    </Modal>
  )
}

export function RejectMinutesDialog({ meetingId, onClose }: { meetingId: string; onClose: Close }) {
  const { meetings, rejectMinutes } = useWorkspace()
  const meeting = meetings.find((m) => m.id === meetingId)
  return (
    <ReasonDialog
      title="Không duyệt biên bản"
      label={`Lý do · ${meeting?.title ?? "Cuộc họp"}`}
      placeholder="VD: Thiếu quyết định về ngân sách, ghi sai người phụ trách…"
      confirm="Không duyệt"
      icon={Ban}
      onClose={onClose}
      onConfirm={(reason) => {
        rejectMinutes(meetingId, reason)
        toast("Đã trả biên bản về nháp", { description: "Người tạo cuộc họp sẽ thấy lý do." })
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
