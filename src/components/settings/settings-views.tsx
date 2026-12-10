"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { LogOut, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { Modal } from "@/components/overlays/modal"
import { useUi } from "@/components/providers/ui-store"
import { useWorkspace } from "@/components/providers/workspace-store"
import { ProjectTag } from "@/components/shared/labels"
import { PageHeader, Toolbar } from "@/components/shared/page-header"
import { Panel, PanelBody, PanelHeader } from "@/components/shared/panel"
import { PersonAvatar } from "@/components/shared/person"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PasswordInput } from "@/components/ui/password-input"
import { NativeSelect } from "@/components/ui/native-select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ME, getPerson } from "@/lib/data/people"
import { projects } from "@/lib/data/projects"
import { workspaceMembers, workspaceRoleMeta } from "@/lib/data/workspace"
import { getSession } from "@/lib/api/client"
import * as live from "@/lib/api/live"
import { roleProfiles } from "@/lib/permissions"
import { matchesSearch } from "@/lib/text"

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-[13px]">
      <span className="text-[12.5px] font-semibold text-muted-foreground">{label}</span>
      {children}
    </label>
  )
}

const formGrid = "grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4"

/* ---------- Tài khoản ---------- */

const TIMEZONES = [
  { value: "Asia/Ho_Chi_Minh", label: "GMT+7 · Hà Nội, TP.HCM" },
  { value: "Asia/Bangkok", label: "GMT+7 · Bangkok" },
  { value: "Asia/Singapore", label: "GMT+8 · Singapore" },
  { value: "Asia/Tokyo", label: "GMT+9 · Tokyo" },
  { value: "Europe/London", label: "GMT+0 · London" },
  { value: "America/New_York", label: "GMT-5 · New York" },
]

const voiceButton: Record<"none" | live.VoiceReviewStatus, string> = {
  none: "Ghi mẫu giọng",
  pending: "Chờ admin xác nhận · ghi lại",
  approved: "Đã xác nhận · ghi lại",
  rejected: "Bị từ chối · ghi lại",
}

export function AccountSettings() {
  const { role, reloadWorkspace } = useWorkspace()
  const me = getPerson(ME)
  const [fullname, setFullname] = useState(me.fullName)
  const [timezone, setTimezone] = useState("Asia/Ho_Chi_Minh")
  const [language, setLanguage] = useState("vi")
  const [voice, setVoice] = useState<live.VoiceStatus | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    live
      .getProfile()
      .then((p) => {
        if (p.fullname) setFullname(p.fullname)
        if (p.timezone) setTimezone(p.timezone)
        if (p.language) setLanguage(p.language)
      })
      .catch(() => {})
    live.voiceStatus().then(setVoice).catch(() => {})
  }, [])

  const save = async () => {
    if (!fullname.trim()) return toast.error("Nhập họ tên")
    setSaving(true)
    try {
      await live.updateProfile({ fullname: fullname.trim(), timezone, language })
      await reloadWorkspace()
      toast.success("Đã lưu tài khoản")
    } catch (err) {
      toast.error("Chưa lưu được", { description: err instanceof Error ? err.message : String(err) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Tài khoản"
        actions={
          <Button onClick={save} disabled={saving}>
            {saving ? "Đang lưu…" : "Lưu"}
          </Button>
        }
      />
      <Panel>
        <PanelBody className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Field label="Họ tên">
            <Input value={fullname} onChange={(e) => setFullname(e.target.value)} />
          </Field>
          <Field label="Email">
            <Input value={me.email ?? ""} disabled />
          </Field>
          <Field label="Múi giờ">
            <NativeSelect value={timezone} onChange={(e) => setTimezone(e.target.value)}>
              {TIMEZONES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Ngôn ngữ">
            <NativeSelect value={language} onChange={(e) => setLanguage(e.target.value)}>
              <option value="vi">Tiếng Việt</option>
              <option value="en">English</option>
            </NativeSelect>
          </Field>
          <Field label="Vai trò hiện tại">
            <Input value={roleProfiles[role].label} disabled />
          </Field>
          <div className="flex flex-col gap-1.5 text-[13px]">
            <span className="text-[12.5px] font-semibold text-muted-foreground">Mẫu giọng</span>
            <Button asChild variant="soft">
              <Link href="/settings/voice">{voiceButton[voice?.enrolled ? (voice.status ?? "approved") : "none"]}</Link>
            </Button>
          </div>
        </PanelBody>
        <p className="border-t px-4.5 py-3 text-xs text-muted-foreground">
          Email là tên đăng nhập nên không đổi ở đây. Mẫu giọng giúp transcript gợi ý đúng tên bạn sau khi admin xác nhận.
        </p>
      </Panel>
      <PasswordPanel />
      <WorkspacePanel />
    </>
  )
}

/** Rời workspace đang mở, hoặc (Owner) xoá hẳn workspace. */
function WorkspacePanel() {
  const session = getSession()
  const name = session?.workspaceName ?? ""
  const isOwner = session?.workspaceRole === "OWNER"
  const [confirming, setConfirming] = useState(false)
  const [typed, setTyped] = useState("")
  const [pending, setPending] = useState(false)

  const run = () => {
    setPending(true)
    ;(isOwner ? live.deleteWorkspace(typed) : live.leaveWorkspace())
      .then(() => {
        toast.success(isOwner ? `Đã xoá workspace ${name}` : `Đã rời workspace ${name}`)
        return live.moveToAnotherWorkspace()
      })
      .catch((err) => {
        toast.error(isOwner ? "Chưa xoá được workspace" : "Chưa rời được workspace", {
          description: err instanceof Error ? err.message : String(err),
        })
        setPending(false)
      })
  }

  return (
    <Panel>
      <PanelHeader title="Workspace đang mở" />
      <PanelBody className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 text-[13px]">
          <b className="block text-sm">{name}</b>
          <span className="text-muted-foreground">
            {isOwner
              ? "Bạn là chủ sở hữu. Xoá workspace thì mọi thành viên mất quyền truy cập; dữ liệu được giữ lại để khôi phục khi cần."
              : "Rời workspace thì bạn mất quyền xem dự án, cuộc họp và task ở đây cho tới khi được mời lại."}
          </span>
        </div>
        <Button variant="destructive" onClick={() => setConfirming(true)}>
          {isOwner ? "Xoá workspace" : "Rời workspace"}
        </Button>
      </PanelBody>
      {confirming && (
        <Modal
          onOpenChange={(open) => {
            if (!open && !pending) {
              setConfirming(false)
              setTyped("")
            }
          }}
          dismissible={!pending}
          icon={isOwner ? Trash2 : LogOut}
          tone="bad"
          title={isOwner ? "Xoá workspace?" : "Rời workspace?"}
          description={
            isOwner
              ? `Workspace "${name}" sẽ biến mất với mọi thành viên. Gõ lại đúng tên workspace để xác nhận.`
              : `Bạn sẽ rời "${name}". Muốn quay lại thì cần Owner hoặc Admin mời lại.`
          }
          footer={
            <>
              <Button variant="outline" disabled={pending} onClick={() => setConfirming(false)}>
                Huỷ
              </Button>
              <Button variant="destructive" disabled={pending || (isOwner && typed.trim() !== name.trim())} onClick={run}>
                {pending ? "Đang xử lý…" : isOwner ? "Xoá workspace" : "Rời workspace"}
              </Button>
            </>
          }
        >
          {isOwner && (
            <Input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={name} aria-label="Tên workspace" autoFocus />
          )}
        </Modal>
      )}
    </Panel>
  )
}

function PasswordPanel() {
  // Tài khoản tạo bằng Google chưa có mật khẩu: đặt lần đầu, không hỏi mật khẩu cũ.
  const [hasPassword, setHasPassword] = useState(true)
  useEffect(() => {
    live
      .hasPassword()
      .then(setHasPassword)
      .catch(() => undefined)
  }, [])
  const [oldPass, setOldPass] = useState("")
  const [newPass, setNewPass] = useState("")
  const [confirm, setConfirm] = useState("")
  const [pending, setPending] = useState(false)

  const submit = () => {
    if ((hasPassword && !oldPass) || !newPass) return toast.error("Nhập mật khẩu hiện tại và mật khẩu mới")
    if (newPass.length < 8) return toast.error("Mật khẩu mới cần ít nhất 8 ký tự")
    if (newPass !== confirm) return toast.error("Mật khẩu nhập lại chưa khớp")
    setPending(true)
    live
      .changePassword(oldPass, newPass)
      .then(() => {
        toast.success(hasPassword ? "Đã đổi mật khẩu" : "Đã đặt mật khẩu", {
          description: hasPassword ? undefined : "Giờ bạn đăng nhập được bằng email và mật khẩu này.",
        })
        setHasPassword(true)
        setOldPass("")
        setNewPass("")
        setConfirm("")
      })
      .catch((err) => toast.error("Không đổi được mật khẩu", { description: err instanceof Error ? err.message : String(err) }))
      .finally(() => setPending(false))
  }

  return (
    <Panel className="mt-4.5">
      <PanelHeader title={hasPassword ? "Đổi mật khẩu" : "Đặt mật khẩu"} />
      {!hasPassword && (
        <p className="px-4.5 pt-3 text-[13px] text-muted-foreground">
          Tài khoản này được tạo bằng Google nên chưa có mật khẩu. Đặt mật khẩu để đăng nhập được bằng email và mật khẩu.
        </p>
      )}
      <PanelBody className={formGrid}>
        {hasPassword && (
          <Field label="Mật khẩu hiện tại">
            <PasswordInput autoComplete="current-password" value={oldPass} onChange={(e) => setOldPass(e.target.value)} />
          </Field>
        )}
        <Field label="Mật khẩu mới">
          <PasswordInput autoComplete="new-password" value={newPass} onChange={(e) => setNewPass(e.target.value)} />
        </Field>
        <Field label="Nhập lại mật khẩu mới">
          <PasswordInput autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </Field>
        <Field label=" ">
          <Button onClick={submit} disabled={pending}>
            {pending ? "Đang lưu…" : hasPassword ? "Đổi mật khẩu" : "Đặt mật khẩu"}
          </Button>
        </Field>
      </PanelBody>
    </Panel>
  )
}

/* ---------- Thành viên & quyền (§13.2) ---------- */

const statusMeta = {
  active: { label: "Hoạt động", tone: "ok" },
  invited: { label: "Chờ chấp nhận", tone: "warn" },
  disabled: { label: "Vô hiệu hoá", tone: "default" },
} as const

export function MembersSettings() {
  const { openDialog } = useUi()
  const { reloadWorkspace } = useWorkspace()
  const [query, setQuery] = useState("")
  const [role, setRole] = useState("")
  const list = workspaceMembers.filter(
    (m) => matchesSearch(query, getPerson(m.userId).fullName, getPerson(m.userId).name) && (!role || m.role === role)
  )
  return (
    <>
      <PageHeader title="Thành viên & quyền" actions={<Button onClick={() => openDialog({ kind: "invite" })}>+ Mời thành viên</Button>} />
      <Toolbar>
        <Input className="max-w-65" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm thành viên…" aria-label="Tìm thành viên" />
        <NativeSelect value={role} onChange={(e) => setRole(e.target.value)} aria-label="Quyền">
          <option value="">Mọi quyền</option>
          {Object.entries(workspaceRoleMeta).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </NativeSelect>
      </Toolbar>
      <Panel>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Thành viên</TableHead>
              <TableHead>Quyền workspace</TableHead>
              <TableHead>Dự án · quyền trong dự án</TableHead>
              <TableHead>Trạng thái</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.map((m) => {
              const p = getPerson(m.userId)
              const memberships = projects.flatMap((pr) => pr.members.filter((x) => x.userId === m.userId).map((x) => ({ pr, role: x.role })))
              return (
                <TableRow key={m.userId}>
                  <TableCell>
                    <span className="inline-flex items-center gap-2.5">
                      <PersonAvatar id={m.userId} />
                      <span>
                        <b className="block font-semibold">{p.fullName}</b>
                        <span className="text-xs text-muted-foreground">{p.email}</span>
                      </span>
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge variant={workspaceRoleMeta[m.role].tone}>{workspaceRoleMeta[m.role].label}</Badge>
                  </TableCell>
                  <TableCell className="min-w-60 whitespace-normal">
                    {m.role === "OWNER" ? (
                      <span className="text-muted-foreground">Quản lý mọi dự án</span>
                    ) : (
                      <span className="flex flex-wrap gap-x-3 gap-y-1">
                        {memberships.map(({ pr, role: r }) => (
                          <span key={pr.id} className="inline-flex items-center gap-1">
                            <ProjectTag projectId={pr.id} />
                            <b className={r === "PM" ? "text-xs text-primary-text" : "text-xs text-muted-foreground"}>{r}</b>
                          </span>
                        ))}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-2">
                      <Badge variant={statusMeta[m.status].tone}>{statusMeta[m.status].label}</Badge>
                      {m.status === "invited" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            live
                              .cancelInvitation(m.userId)
                              .then(async () => {
                                await reloadWorkspace()
                                toast.success(`Đã huỷ lời mời ${p.fullName}`)
                              })
                              .catch((err) => toast.error("Chưa huỷ được lời mời", { description: err instanceof Error ? err.message : String(err) }))
                          }
                        >
                          Huỷ lời mời
                        </Button>
                      )}
                    </span>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
        <p className="border-t px-4.5 py-3 text-xs text-muted-foreground">
          PM là quyền trong từng dự án, không phải quyền workspace. Chỉ Owner bổ nhiệm hoặc gỡ Admin; mỗi workspace có đúng một Owner.
        </p>
      </Panel>
    </>
  )
}

