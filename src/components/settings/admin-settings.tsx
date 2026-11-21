"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { FileText, Play, Square } from "lucide-react"
import { toast } from "sonner"

import { FormField, Modal } from "@/components/overlays/modal"
import { EmptyState } from "@/components/shared/empty-state"
import { ProjectTag } from "@/components/shared/labels"
import { PageHeader, Toolbar } from "@/components/shared/page-header"
import { Panel, PanelHeader } from "@/components/shared/panel"
import { PersonAvatar } from "@/components/shared/person"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import * as live from "@/lib/api/live"
import { getPerson } from "@/lib/data/people"
import { projects } from "@/lib/data/projects"

const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err))

const pad = (n: number) => String(n).padStart(2, "0")

/** "dd/mm" theo giờ máy người xem. */
const shortDate = (iso: string | null | undefined) => {
  if (!iso) return "—"
  const d = new Date(iso)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`
}

/** "HH:mm dd/mm" */
const dateTime = (iso: string) => {
  const d = new Date(iso)
  return `${pad(d.getHours())}:${pad(d.getMinutes())} ${shortDate(iso)}`
}

const duration = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}`

/** Nạp dữ liệu một lần khi mở trang, kèm hàm nạp lại sau thao tác. */
function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const reload = useCallback(() => {
    load()
      .then((d) => {
        setData(d)
        setError(null)
      })
      .catch((err) => setError(errorText(err)))
  }, [load])
  useEffect(() => {
    reload()
  }, [reload])
  return { data, error, reload }
}

function Loading({ error }: { error: string | null }) {
  return <p className="px-4.5 py-6 text-[13px] text-muted-foreground">{error ?? "Đang tải…"}</p>
}

/* ---------- Mẫu giọng chờ xác nhận ---------- */

export const voiceStatusMeta: Record<live.VoiceReviewStatus, { label: string; tone: "warn" | "ok" | "bad" }> = {
  pending: { label: "Chờ xác nhận", tone: "warn" },
  approved: { label: "Đã xác nhận", tone: "ok" },
  rejected: { label: "Từ chối", tone: "bad" },
}

export const voiceQualityMeta: Record<live.VoiceQuality, { label: string; tone: "ok" | "warn" }> = {
  good: { label: "Tốt", tone: "ok" },
  noisy: { label: "Nhiễu", tone: "warn" },
  short: { label: "Quá ngắn", tone: "warn" },
}

/** Phát lần lượt các mẫu đọc; bấm lần nữa để dừng. */
function useSamplePlayer() {
  const [playing, setPlaying] = useState<string | null>(null)
  const stop = useRef<() => void>(() => {})

  const play = async (userId: string, count: number) => {
    stop.current()
    if (playing === userId) return setPlaying(null)
    setPlaying(userId)
    let cancelled = false
    let audio: HTMLAudioElement | null = null
    stop.current = () => {
      cancelled = true
      audio?.pause()
      setPlaying(null)
    }
    try {
      for (let i = 0; i < count && !cancelled; i++) {
        const url = URL.createObjectURL(await live.voiceSample(i, userId))
        audio = new Audio(url)
        await new Promise<void>((resolve) => {
          audio!.onended = () => resolve()
          audio!.onpause = () => resolve()
          audio!.play().catch(() => resolve())
        })
        URL.revokeObjectURL(url)
      }
    } catch (err) {
      toast.error("Không phát được mẫu giọng", { description: errorText(err) })
    }
    if (!cancelled) setPlaying(null)
  }

  useEffect(() => () => stop.current(), [])
  return { playing, play }
}

/**
 * Admin nghe mẫu đọc của thành viên rồi xác nhận hoặc từ chối. Chỉ vân giọng
 * đã xác nhận mới dùng để gợi ý tên người nói trong transcript.
 */
export function VoiceSamplesSettings() {
  const { data, error, reload } = useLoad(live.listMemberVoices)
  const [filter, setFilter] = useState<"" | live.VoiceReviewStatus>("")
  const { playing, play } = useSamplePlayer()

  const act = async (run: () => Promise<unknown>, message: string) => {
    try {
      await run()
      toast.success(message)
      reload()
    } catch (err) {
      toast.error("Thao tác không thành công", { description: errorText(err) })
    }
  }

  const rows = (data ?? [])
    .filter((v) => !filter || v.status === filter)
    .sort((a, b) => Number(b.status === "pending") - Number(a.status === "pending"))

  return (
    <>
      <PageHeader title="Mẫu giọng chờ xác nhận" />
      <Toolbar>
        <NativeSelect className="w-44" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} aria-label="Lọc trạng thái">
          <option value="">Mọi trạng thái</option>
          <option value="pending">Chờ xác nhận</option>
          <option value="approved">Đã xác nhận</option>
          <option value="rejected">Từ chối</option>
        </NativeSelect>
      </Toolbar>
      <Panel>
        {!data ? (
          <Loading error={error} />
        ) : !rows.length ? (
          <EmptyState title="Chưa có mẫu giọng" description="Thành viên đăng ký giọng ở Cài đặt › Tài khoản › Ghi mẫu giọng." />
        ) : (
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
              {rows.map((v) => {
                const status = voiceStatusMeta[v.status]
                const quality = v.quality ? voiceQualityMeta[v.quality] : null
                return (
                  <TableRow key={v.userId}>
                    <TableCell>
                      <span className="flex items-center gap-2 font-semibold">
                        <PersonAvatar id={v.userId} size="sm" />
                        {getPerson(v.userId).name}
                      </span>
                    </TableCell>
                    <TableCell className="font-mono">{shortDate(v.updatedAt)}</TableCell>
                    <TableCell className="font-mono">{duration(v.seconds)}</TableCell>
                    <TableCell>{v.consentAt ? <Badge variant="ok">Đã đồng ý</Badge> : <Badge>Chưa</Badge>}</TableCell>
                    <TableCell>{quality ? <Badge variant={quality.tone}>{quality.label}</Badge> : "—"}</TableCell>
                    <TableCell>
                      <Badge variant={status.tone}>{status.label}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1.5">
                        {v.hasSamples && (
                          <Button variant="soft" size="sm" onClick={() => play(v.userId, v.sampleCount)}>
                            {playing === v.userId ? <Square /> : <Play />} {playing === v.userId ? "Dừng" : "Nghe"}
                          </Button>
                        )}
                        {v.status === "pending" ? (
                          <>
                            <Button variant="ok" size="sm" onClick={() => act(() => live.reviewMemberVoice(v.userId, true), "Đã xác nhận mẫu giọng")}>
                              Xác nhận
                            </Button>
                            <Button variant="destructive" size="sm" onClick={() => act(() => live.reviewMemberVoice(v.userId, false), "Đã từ chối mẫu giọng")}>
                              Từ chối
                            </Button>
                          </>
                        ) : (
                          <Button variant="ghost" size="sm" onClick={() => act(() => live.deleteMemberVoice(v.userId), "Đã xoá mẫu giọng")}>
                            Xóa
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </Panel>
    </>
  )
}

/* ---------- Mẫu biên bản ---------- */

type Draft = { id?: string; name: string; sections: string; projectIds: string[] }

/** Mẫu biên bản của workspace; AI viết biên bản cuộc họp của dự án theo mục của mẫu dự án chọn. */
export function MinutesTemplatesSettings() {
  const { data, error, reload } = useLoad(live.listMinutesTemplates)
  const [draft, setDraft] = useState<Draft | null>(null)

  const duplicate = async (id: string) => {
    try {
      await live.duplicateMinutesTemplate(id)
      toast.success("Đã nhân bản mẫu")
      reload()
    } catch (err) {
      toast.error("Không nhân bản được", { description: errorText(err) })
    }
  }

  return (
    <>
      <PageHeader title="Mẫu biên bản" />
      {!data ? (
        <Panel>
          <Loading error={error} />
        </Panel>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {data.map((t) => (
            <Panel key={t.id} className="flex flex-col gap-3 px-4.5 py-4">
              <div className="flex items-start gap-2">
                <b className="flex-1 text-[15px]">{t.name}</b>
                <Badge variant={t.projectIds.length ? "info" : "default"}>{t.projectIds.length} dự án</Badge>
              </div>
              <ol className="list-decimal pl-5 text-[13.5px] leading-6 text-muted-foreground">
                {t.sections.map((s, i) => (
                  <li key={`${i}-${s}`}>{s}</li>
                ))}
              </ol>
              <div className="mt-auto flex gap-1.5">
                <Button
                  variant="soft"
                  size="sm"
                  onClick={() => setDraft({ id: t.id, name: t.name, sections: t.sections.join("\n"), projectIds: t.projectIds })}
                >
                  Sửa
                </Button>
                <Button variant="ghost" size="sm" onClick={() => duplicate(t.id)}>
                  Nhân bản
                </Button>
              </div>
            </Panel>
          ))}
          <button
            type="button"
            onClick={() => setDraft({ name: "", sections: "", projectIds: [] })}
            className="grid min-h-48 place-items-center rounded-[18px] border border-dashed bg-card text-[14px] font-bold text-primary-text hover:bg-primary-soft"
          >
            + Mẫu biên bản mới
          </button>
        </div>
      )}
      {draft && (
        <TemplateDialog
          draft={draft}
          onClose={() => setDraft(null)}
          onSaved={() => {
            setDraft(null)
            reload()
          }}
        />
      )}
    </>
  )
}

function TemplateDialog({ draft, onClose, onSaved }: { draft: Draft; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(draft.name)
  const [sections, setSections] = useState(draft.sections)
  const [projectIds, setProjectIds] = useState(draft.projectIds)
  const [pending, setPending] = useState(false)

  const lines = sections
    .split("\n")
    .map((l) => l.replace(/^\s*\d+[.)]\s*/, "").trim())
    .filter(Boolean)

  const run = async (call: () => Promise<unknown>, message: string) => {
    setPending(true)
    try {
      await call()
      toast.success(message)
      onSaved()
    } catch (err) {
      toast.error("Không lưu được", { description: errorText(err) })
    } finally {
      setPending(false)
    }
  }

  const save = () => {
    if (!name.trim()) return toast.error("Nhập tên mẫu")
    if (!lines.length) return toast.error("Nhập ít nhất một mục")
    void run(() => live.saveMinutesTemplate({ id: draft.id, name: name.trim(), sections: lines, projectIds }), "Đã lưu mẫu biên bản")
  }

  return (
    <Modal
      onOpenChange={onClose}
      icon={FileText}
      title={draft.id ? "Sửa mẫu biên bản" : "Mẫu biên bản mới"}
      footer={
        <>
          {draft.id && (
            <Button variant="destructive" className="mr-auto" disabled={pending} onClick={() => run(() => live.deleteMinutesTemplate(draft.id!), "Đã xoá mẫu")}>
              Xoá mẫu
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button onClick={save} disabled={pending}>
            {pending ? "Đang lưu…" : "Lưu"}
          </Button>
        </>
      }
    >
      <FormField label="Tên mẫu">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="VD: Họp tiến độ" autoFocus />
      </FormField>
      <FormField label="Các mục (mỗi dòng một mục, theo thứ tự)">
        <Textarea value={sections} onChange={(e) => setSections(e.target.value)} rows={7} placeholder={"Mục tiêu\nQuyết định\nTask"} />
      </FormField>
      <FormField label="Dự án dùng mẫu này">
        <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-input p-2">
          {projects.length ? (
            projects.map((p) => (
              <label key={p.id} className="flex items-center gap-1.5 rounded-lg bg-muted px-2 py-1 text-[12.5px] font-semibold">
                <Checkbox
                  checked={projectIds.includes(p.id)}
                  onCheckedChange={(c) => setProjectIds(c ? [...projectIds, p.id] : projectIds.filter((id) => id !== p.id))}
                />
                {p.name}
              </label>
            ))
          ) : (
            <span className="text-[13px] text-muted-foreground">Workspace chưa có dự án.</span>
          )}
        </div>
        <span className="text-xs text-muted-foreground">
          Mỗi dự án dùng một mẫu: chọn ở đây sẽ thay mẫu đang dùng của dự án đó. AI viết biên bản theo đúng các mục.
        </span>
      </FormField>
    </Modal>
  )
}

/* ---------- Nhật ký hoạt động ---------- */

export const activityLabel: Record<live.ActivityType, string> = {
  permission_granted: "Cấp quyền",
  speaker_assigned: "Gán người nói",
  minutes_edited: "Sửa biên bản",
  minutes_approved: "Duyệt biên bản",
  task_approved: "Duyệt task",
  assignee_changed: "Đổi phân công",
  integration_connected: "Kết nối tích hợp",
  sync_failed: "Đồng bộ lỗi",
  retention_changed: "Đổi thời hạn lưu",
  voice_reviewed: "Xác nhận mẫu giọng",
  template_changed: "Sửa mẫu biên bản",
  task_external_updated: "Cập nhật từ Trello",
}

export function ActivityLogSettings() {
  const [type, setType] = useState<"" | live.ActivityType>("")
  const load = useCallback(() => live.listActivity(type || undefined), [type])
  const { data, error } = useLoad(load)

  return (
    <>
      <PageHeader title="Nhật ký hoạt động" />
      <Toolbar>
        <NativeSelect className="w-52" value={type} onChange={(e) => setType(e.target.value as typeof type)} aria-label="Loại thay đổi">
          <option value="">Mọi loại thay đổi</option>
          {(Object.keys(activityLabel) as live.ActivityType[]).map((k) => (
            <option key={k} value={k}>
              {activityLabel[k]}
            </option>
          ))}
        </NativeSelect>
      </Toolbar>
      <Panel>
        {!data ? (
          <Loading error={error} />
        ) : !data.length ? (
          <EmptyState title="Chưa có hoạt động" description="Các thay đổi quyền, biên bản, task, tích hợp, mẫu giọng sẽ được ghi ở đây." />
        ) : (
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
              {data.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="font-mono whitespace-nowrap">{dateTime(a.at)}</TableCell>
                  <TableCell>
                    {a.actorId ? (
                      <span className="flex items-center gap-2">
                        <PersonAvatar id={a.actorId} size="sm" />
                        {getPerson(a.actorId).name}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">Hệ thống</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={a.type === "sync_failed" ? "bad" : "info"}>{activityLabel[a.type] ?? a.type}</Badge>
                  </TableCell>
                  <TableCell className="whitespace-normal">{a.target}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>
    </>
  )
}

/* ---------- Tích hợp ---------- */

const providerName: Record<string, string> = { trello: "Trello", telegram: "Telegram" }

const syncStatusMeta = {
  connected: { label: "Đã kết nối", tone: "ok" },
  not_configured: { label: "Chưa cấu hình", tone: "default" },
  error: { label: "Lỗi đồng bộ", tone: "warn" },
  unknown: { label: "Chưa có lần đồng bộ", tone: "default" },
} as const

const syncResultMeta = {
  synced: { label: "Đã đồng bộ", tone: "ok" },
  failed: { label: "Lỗi", tone: "bad" },
  skipped: { label: "Bỏ qua", tone: "default" },
} as const

type Row = { name: string; letter: string; color: string; detail: string; badge: React.ReactNode }

/**
 * Tình trạng tích hợp và lịch sử đồng bộ công việc. Token Trello/Telegram đặt
 * trong biến môi trường của máy chủ, không nhập qua giao diện.
 */
export function IntegrationSettings() {
  const { data, error } = useLoad(live.getIntegrations)
  const status = (key: "trello" | "telegram") => {
    const p = data?.providers.find((x) => x.key === key)
    if (!p) return <Badge>…</Badge>
    const meta = syncStatusMeta[p.status]
    return (
      <Badge variant={meta.tone}>
        {p.status === "error" ? `${p.failed} lỗi đồng bộ` : meta.label}
      </Badge>
    )
  }
  const soon = <Badge>Sắp có</Badge>
  const rows: Row[] = [
    { name: "Google Meet", letter: "M", color: "#00897B", detail: "Bot vào phòng họp theo link và ghi âm", badge: <Badge variant="ok">Đã kết nối</Badge> },
    { name: "Trello", letter: "T", color: "#0C66E4", detail: "Tạo thẻ cho công việc đã duyệt, đồng bộ hai chiều trạng thái, tên, hạn", badge: status("trello") },
    { name: "Telegram", letter: "T", color: "#229ED9", detail: "Báo công việc mới vào nhóm chat", badge: status("telegram") },
    { name: "Google Calendar", letter: "G", color: "#4285F4", detail: "Lấy lịch họp sắp tới", badge: soon },
    { name: "Jira", letter: "J", color: "#2684FF", detail: "Đồng bộ issue", badge: soon },
    { name: "Slack", letter: "S", color: "#611F69", detail: "Gửi biên bản vào kênh", badge: soon },
    { name: "Google Docs", letter: "D", color: "#1A73E8", detail: "Xuất biên bản ra tài liệu", badge: soon },
  ]

  return (
    <>
      <PageHeader title="Tích hợp" />
      <Panel className="mb-4">
        <ul className="divide-y">
          {rows.map((i) => (
            <li key={i.name} className="flex flex-wrap items-center gap-3.5 px-4.5 py-3.5">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl font-bold text-white" style={{ background: i.color }}>
                {i.letter}
              </span>
              <div className="min-w-40 flex-1">
                <b className="font-semibold">{i.name}</b>
                <span className="block text-xs text-muted-foreground">{i.detail}</span>
              </div>
              {i.badge}
            </li>
          ))}
        </ul>
        <p className="border-t px-4.5 py-3 text-xs text-muted-foreground">
          Trello và Telegram kết nối bằng token đặt trên máy chủ (biến môi trường), không hiển thị qua giao diện. Trạng thái lấy theo lần
          đồng bộ công việc gần nhất.
        </p>
      </Panel>
      <Panel>
        <PanelHeader title="Lịch sử đồng bộ" count={data?.history.length} />
        {!data ? (
          <Loading error={error} />
        ) : !data.history.length ? (
          <p className="px-4.5 py-4 text-[13px] text-muted-foreground">Chưa có công việc nào được đồng bộ. Duyệt một đề xuất task để đẩy sang Trello/Telegram.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Task</TableHead>
                <TableHead>Dự án</TableHead>
                <TableHead>Nơi đồng bộ</TableHead>
                <TableHead>Liên kết</TableHead>
                <TableHead>Thời điểm</TableHead>
                <TableHead>Trạng thái</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.history.map((h, i) => {
                const meta = syncResultMeta[h.status]
                return (
                  <TableRow key={`${h.taskId}-${h.provider}-${i}`}>
                    <TableCell className="font-medium whitespace-normal">{h.title}</TableCell>
                    <TableCell>
                      <ProjectTag projectId={h.projectId} />
                    </TableCell>
                    <TableCell>{providerName[h.provider] ?? h.provider}</TableCell>
                    <TableCell>
                      {h.externalUrl ? (
                        <a href={h.externalUrl} target="_blank" rel="noreferrer" className="text-primary-text underline">
                          {h.externalId ?? "Mở"}
                        </a>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="font-mono whitespace-nowrap">{h.syncedAt ? dateTime(h.syncedAt) : "—"}</TableCell>
                    <TableCell>
                      <Badge variant={meta.tone} title={h.error ?? undefined}>
                        {meta.label}
                      </Badge>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </Panel>
    </>
  )
}
