"use client"

import { useState } from "react"
import { Play } from "lucide-react"
import { toast } from "sonner"

import { StorageBars } from "@/components/dashboard/dashboard-view"
import { useUi } from "@/components/providers/ui-store"
import { useWorkspace } from "@/components/providers/workspace-store"
import { ProjectTag } from "@/components/shared/labels"
import { PageHeader, Toolbar } from "@/components/shared/page-header"
import { Panel, PanelBody, PanelHeader } from "@/components/shared/panel"
import { PersonAvatar, PersonInline } from "@/components/shared/person"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ME, getPerson } from "@/lib/data/people"
import { projects } from "@/lib/data/projects"
import {
  auditActions,
  integrations,
  minutesTemplateSections,
  syncHistory,
  voiceStatusMeta,
  workspaceMembers,
  workspaceRoleMeta,
  type VoiceSampleStatus,
} from "@/lib/data/workspace"
import * as live from "@/lib/api/live"
import { shortDate } from "@/lib/format"
import { demoRoles } from "@/lib/permissions"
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

export function AccountSettings() {
  const { role, isLive } = useWorkspace()
  const me = getPerson(ME)
  // Backend chưa có route tự sửa hồ sơ (PUT /user/:id chỉ dành cho SUPER_ADMIN).
  const save = () => (isLive ? toast.info("Chưa sửa được hồ sơ", { description: "Backend chưa có API tự sửa hồ sơ." }) : toast.success("Đã lưu"))
  return (
    <>
      <PageHeader title="Tài khoản" actions={<Button onClick={save}>Lưu</Button>} />
      <Panel>
        <PanelBody className={formGrid}>
          <Field label="Họ tên">
            <Input defaultValue={me.fullName} />
          </Field>
          <Field label="Email">
            <Input defaultValue={me.email} disabled />
          </Field>
          <Field label="Múi giờ">
            <NativeSelect className="w-full">
              <option>GMT+7 · Asia/Ho_Chi_Minh</option>
            </NativeSelect>
          </Field>
          <Field label="Ngôn ngữ">
            <NativeSelect className="w-full">
              <option>Tiếng Việt</option>
            </NativeSelect>
          </Field>
          <Field label="Vai trò đang xem">
            <Input value={demoRoles[role].label} disabled />
          </Field>
          <Field label="Mẫu giọng (tự nguyện)">
            <Button variant="soft" size="lg" type="button" onClick={() => toast.success("Đã gửi mẫu giọng chờ Admin xác nhận")}>
              Ghi mẫu giọng
            </Button>
          </Field>
        </PanelBody>
        <p className="border-t px-4.5 py-3 text-xs text-muted-foreground">
          Mẫu giọng là dữ liệu nhạy cảm: chỉ dùng để gợi ý người nói, bạn có thể xóa bất cứ lúc nào.
        </p>
      </Panel>
      {isLive && <PasswordPanel />}
    </>
  )
}

function PasswordPanel() {
  const [oldPass, setOldPass] = useState("")
  const [newPass, setNewPass] = useState("")
  const [confirm, setConfirm] = useState("")
  const [pending, setPending] = useState(false)

  const submit = () => {
    if (!oldPass || !newPass) return toast.error("Nhập mật khẩu hiện tại và mật khẩu mới")
    if (newPass.length < 8) return toast.error("Mật khẩu mới cần ít nhất 8 ký tự")
    if (newPass !== confirm) return toast.error("Mật khẩu nhập lại chưa khớp")
    setPending(true)
    live
      .changePassword(oldPass, newPass)
      .then(() => {
        toast.success("Đã đổi mật khẩu")
        setOldPass("")
        setNewPass("")
        setConfirm("")
      })
      .catch((err) => toast.error("Không đổi được mật khẩu", { description: err instanceof Error ? err.message : String(err) }))
      .finally(() => setPending(false))
  }

  return (
    <Panel className="mt-4.5">
      <PanelHeader title="Đổi mật khẩu" />
      <PanelBody className={formGrid}>
        <Field label="Mật khẩu hiện tại">
          <Input type="password" autoComplete="current-password" value={oldPass} onChange={(e) => setOldPass(e.target.value)} />
        </Field>
        <Field label="Mật khẩu mới">
          <Input type="password" autoComplete="new-password" value={newPass} onChange={(e) => setNewPass(e.target.value)} />
        </Field>
        <Field label="Nhập lại mật khẩu mới">
          <Input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </Field>
        <Field label=" ">
          <Button onClick={submit} disabled={pending}>
            {pending ? "Đang đổi…" : "Đổi mật khẩu"}
          </Button>
        </Field>
      </PanelBody>
    </Panel>
  )
}

/* ---------- Thành viên & quyền (§13.2) ---------- */

export function MembersSettings() {
  const { openDialog } = useUi()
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
              <TableHead />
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
                    {m.role === "GUEST" ? (
                      <span className="text-muted-foreground">2 cuộc họp được mời</span>
                    ) : m.role === "OWNER" ? (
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
                    <Badge variant={m.status === "active" ? "ok" : "warn"}>{m.status === "active" ? "Hoạt động" : "Đã mời"}</Badge>
                  </TableCell>
                  <TableCell>
                    {m.role !== "OWNER" && (
                      <Button variant="ghost" size="sm" onClick={() => toast("Mở form sửa quyền")}>
                        Sửa quyền
                      </Button>
                    )}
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

/* ---------- Mẫu giọng ---------- */

export function VoiceSettings() {
  const { voiceSamples, setVoiceStatus } = useWorkspace()
  const [status, setStatus] = useState<VoiceSampleStatus | "">("")
  const list = voiceSamples.filter((v) => !status || v.status === status)
  return (
    <>
      <PageHeader title="Mẫu giọng chờ xác nhận" />
      <Toolbar>
        <NativeSelect value={status} onChange={(e) => setStatus(e.target.value as VoiceSampleStatus | "")} aria-label="Trạng thái">
          <option value="">Mọi trạng thái</option>
          {(Object.keys(voiceStatusMeta) as VoiceSampleStatus[]).map((s) => (
            <option key={s} value={s}>
              {voiceStatusMeta[s].label}
            </option>
          ))}
        </NativeSelect>
      </Toolbar>
      <Panel>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Thành viên</TableHead>
              <TableHead>Ngày ghi</TableHead>
              <TableHead>Thời lượng mẫu</TableHead>
              <TableHead>Đồng ý sử dụng</TableHead>
              <TableHead>Chất lượng</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.map((v) => (
              <TableRow key={v.id}>
                <TableCell>
                  <PersonInline id={v.userId} />
                </TableCell>
                <TableCell className="font-mono">{shortDate(v.recordedAt)}</TableCell>
                <TableCell className="font-mono">{v.length}</TableCell>
                <TableCell>{v.consent ? <Badge variant="ok">Đã đồng ý</Badge> : <Badge variant="bad">Chưa</Badge>}</TableCell>
                <TableCell>
                  <Badge variant={v.quality === "Tốt" ? "ok" : "warn"}>{v.quality}</Badge>
                </TableCell>
                <TableCell>
                  <Badge variant={voiceStatusMeta[v.status].tone}>{voiceStatusMeta[v.status].label}</Badge>
                </TableCell>
                <TableCell>
                  <span className="flex gap-1.5">
                    <Button variant="soft" size="sm" onClick={() => toast(`Đang phát mẫu giọng của ${getPerson(v.userId).name}`)}>
                      <Play /> Nghe
                    </Button>
                    {v.status === "pending" ? (
                      <>
                        <Button
                          variant="ok"
                          size="sm"
                          onClick={() => {
                            setVoiceStatus(v.id, "confirmed")
                            toast.success(`Đã xác nhận mẫu giọng của ${getPerson(v.userId).name}`)
                          }}
                        >
                          Xác nhận
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => {
                            setVoiceStatus(v.id, "rejected")
                            toast("Đã từ chối mẫu giọng")
                          }}
                        >
                          Từ chối
                        </Button>
                      </>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setVoiceStatus(v.id, "deleted")
                          toast("Đã xóa mẫu giọng")
                        }}
                      >
                        Xóa
                      </Button>
                    )}
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="border-t px-4.5 py-3 text-xs text-muted-foreground">
          Nhận diện qua mẫu giọng thuộc giai đoạn nâng cao. Mẫu chỉ dùng để gợi ý; danh tính vẫn cần người xác nhận.
        </p>
      </Panel>
    </>
  )
}

/* ---------- Tích hợp (§13.7) ---------- */

export function IntegrationSettings() {
  return (
    <>
      <PageHeader title="Tích hợp" />
      <Panel className="mb-4.5">
        <ul className="divide-y">
          {integrations.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center gap-3.5 px-4.5 py-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl font-bold text-white" style={{ background: i.color }}>
                {i.letter}
              </span>
              <div className="min-w-40 flex-1">
                <b className="font-semibold">{i.name}</b>
                <span className="block text-xs text-muted-foreground">Giai đoạn: {i.phase}</span>
              </div>
              <Badge variant={i.status === "connected" ? "ok" : i.status === "error" ? "warn" : "default"}>{i.statusLabel}</Badge>
              <Button variant={i.status === "disconnected" ? "default" : "soft"} size="sm" onClick={() => toast(`Mở cấu hình ${i.name}`)}>
                {i.status === "disconnected" ? "Kết nối" : i.status === "error" ? "Sửa mapping" : "Cấu hình"}
              </Button>
            </li>
          ))}
        </ul>
        <p className="border-t px-4.5 py-3 text-xs text-muted-foreground">
          Token và secret không bao giờ hiển thị qua giao diện. Owner/Admin không đọc được lịch cá nhân của thành viên.
        </p>
      </Panel>
      <Panel>
        <PanelHeader title="Lịch sử đồng bộ Jira" />
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Task</TableHead>
              <TableHead>Dự án</TableHead>
              <TableHead>Issue Jira</TableHead>
              <TableHead>Lần thử</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {syncHistory.map((s) => (
              <TableRow key={s.taskTitle}>
                <TableCell className="font-semibold">{s.taskTitle}</TableCell>
                <TableCell>
                  <ProjectTag projectId={s.projectId} />
                </TableCell>
                <TableCell className="font-mono">{s.externalKey ?? "—"}</TableCell>
                <TableCell>{s.attempts}</TableCell>
                <TableCell>
                  <Badge variant={s.status === "synced" ? "ok" : "bad"}>{s.status === "synced" ? "Đã tạo" : s.error}</Badge>
                </TableCell>
                <TableCell>
                  {s.status === "failed" && (
                    <Button variant="soft" size="sm" onClick={() => toast("Đã tra cứu đối soát trước khi thử lại · không tạo issue trùng")}>
                      Thử lại
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Panel>
    </>
  )
}

/* ---------- Mẫu biên bản ---------- */

export function TemplateSettings() {
  return (
    <>
      <PageHeader title="Mẫu biên bản" />
      <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-4.5">
        {minutesTemplateSections.map((t) => (
          <Panel key={t.name} className="flex flex-col gap-3 p-4.5">
            <div className="flex items-center gap-2.5">
              <h2 className="flex-1 text-[15px] font-semibold">{t.name}</h2>
              <Badge variant={t.usedBy ? "info" : "default"}>{t.usedBy} dự án</Badge>
            </div>
            <ol className="list-decimal pl-4.5 text-[13px] leading-7 text-muted-foreground">
              {t.sections.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            <div className="mt-auto flex gap-1.5">
              <Button variant="soft" size="sm">
                Sửa
              </Button>
              <Button variant="ghost" size="sm">
                Nhân bản
              </Button>
            </div>
          </Panel>
        ))}
        <button
          type="button"
          onClick={() => toast("Mở trình tạo mẫu biên bản")}
          className="grid min-h-50 place-items-center rounded-2xl border border-dashed bg-card font-bold text-primary-text hover:border-primary-pastel"
        >
          + Mẫu biên bản mới
        </button>
      </div>
    </>
  )
}

/* ---------- Lưu trữ dữ liệu ---------- */

export function StorageSettings() {
  const [autoJoin, setAutoJoin] = useState(true)
  const [autoSync, setAutoSync] = useState(false)
  return (
    <>
      <PageHeader title="Lưu trữ dữ liệu" actions={<Button onClick={() => toast.success("Đã lưu")}>Lưu</Button>} />
      <div className="grid gap-4.5 lg:grid-cols-2">
        <Panel>
          <PanelBody className="flex flex-col gap-4">
            <Field label="Thời gian lưu audio">
              <NativeSelect className="w-full" defaultValue="180">
                <option value="90">90 ngày</option>
                <option value="180">180 ngày</option>
                <option value="365">365 ngày</option>
              </NativeSelect>
            </Field>
            <Field label="Khi hết hạn">
              <NativeSelect className="w-full">
                <option>Chỉ xóa file âm thanh</option>
                <option>Xóa audio và transcript</option>
              </NativeSelect>
            </Field>
            <label className="flex items-center justify-between gap-3 text-[13px] font-semibold">
              Cho bot tự vào cuộc họp đã lên lịch
              <Switch checked={autoJoin} onCheckedChange={setAutoJoin} />
            </label>
            <label className="flex items-center justify-between gap-3 text-[13px] font-semibold">
              Tự đồng bộ task đã duyệt sang Jira
              <Switch checked={autoSync} onCheckedChange={setAutoSync} />
            </label>
            <p className="text-xs text-muted-foreground">Xóa bản ghi sẽ xóa luôn dữ liệu dẫn xuất (transcript, chỉ mục hỏi đáp).</p>
          </PanelBody>
        </Panel>
        <Panel>
          <PanelHeader title="Dung lượng" />
          <PanelBody>
            <StorageBars />
          </PanelBody>
        </Panel>
      </div>
    </>
  )
}

/* ---------- Nhật ký hoạt động ---------- */

export function AuditSettings() {
  const { audit } = useWorkspace()
  const [action, setAction] = useState("")
  return (
    <>
      <PageHeader title="Nhật ký hoạt động" />
      <Toolbar>
        <NativeSelect value={action} onChange={(e) => setAction(e.target.value)} aria-label="Loại thay đổi">
          <option value="">Mọi loại thay đổi</option>
          {auditActions.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </NativeSelect>
      </Toolbar>
      <Panel>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Thời gian</TableHead>
              <TableHead>Người thực hiện</TableHead>
              <TableHead>Thay đổi</TableHead>
              <TableHead>Đối tượng</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {audit
              .filter((a) => !action || a.action === action)
              .map((a, i) => (
                <TableRow key={`${a.at}-${i}`}>
                  <TableCell className="font-mono">{a.at}</TableCell>
                  <TableCell>
                    <PersonInline id={a.actorId} />
                  </TableCell>
                  <TableCell>
                    <Badge>{a.action}</Badge>
                  </TableCell>
                  <TableCell className="whitespace-normal">{a.target}</TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </Panel>
    </>
  )
}
