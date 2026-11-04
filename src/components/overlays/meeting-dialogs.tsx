"use client"

import { useId, useState } from "react"
import { useRouter } from "next/navigation"
import { Bot, CalendarDays, Link2, Upload } from "lucide-react"
import { toast } from "sonner"

import { ChoiceCard, FieldRow, FormField, InfoCard, Modal, Segmented } from "@/components/overlays/modal"
import { useWorkspace } from "@/components/providers/workspace-store"
import { DateTile } from "@/components/shared/labels"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { useViews } from "@/hooks/use-views"
import * as live from "@/lib/api/live"
import { DEMO_TODAY, MAX_UPLOAD_MINUTES } from "@/lib/data/meetings"
import { ME, getPerson } from "@/lib/data/people"
import { getProject, projects } from "@/lib/data/projects"
import type { Meeting, SourceType } from "@/lib/data/types"
import { addMinutes, shortDate } from "@/lib/format"

type Close = () => void

/** Dự án người dùng được tạo cuộc họp: không phải Viewer, project chưa lưu trữ. */
function useCreatableProjects() {
  const { access } = useWorkspace()
  return projects.filter((p) => p.status === "active" && ["PM", "MEMBER"].includes(access.projectRole(p.id) ?? (access.isAdmin ? "PM" : "")))
}

function ProjectOptions() {
  const list = useCreatableProjects()
  return (
    <>
      <option value="">Không chọn dự án · Cá nhân</option>
      {list.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name}
        </option>
      ))}
    </>
  )
}

/* ---------- Cuộc họp mới (§6.2) ---------- */

export function NewMeetingDialog({ onClose }: { onClose: Close }) {
  const router = useRouter()
  const { addMeeting, isLive, reloadWorkspace } = useWorkspace()
  const creatable = useCreatableProjects()
  const [pending, setPending] = useState(false)
  const [title, setTitle] = useState("Sprint review")
  const [projectId, setProjectId] = useState(creatable[0]?.id ?? "")
  const [when, setWhen] = useState("2026-10-19T09:00")
  const [mode, setMode] = useState<SourceType>("in_person")
  const [link, setLink] = useState("")
  const [carry, setCarry] = useState(true)
  const [consent, setConsent] = useState(true)
  const project = getProject(projectId || null)
  const [people, setPeople] = useState<string[]>(project ? project.members.map((m) => m.userId) : [ME])

  const submit = () => {
    if (!title.trim()) return toast.error("Nhập tiêu đề cuộc họp")
    if (mode === "meeting_link" && !link.trim()) return toast.error("Dán link Google Meet để bot vào họp")
    if (isLive) {
      setPending(true)
      live
        .createMeeting({
          title: title.trim(),
          projectId: projectId || null,
          when,
          sourceType: mode,
          meetingUrl: link.trim(),
          participantIds: people,
        })
        .then(async (id) => {
          await reloadWorkspace()
          toast.success("Đã tạo cuộc họp", {
            description: mode === "meeting_link" ? "Bot chưa tự vào họp: dùng extension MeetingMind để ghi phụ đề." : undefined,
          })
          onClose()
          router.push(`/meetings/${id}`)
        })
        .catch((err) => toast.error("Không tạo được cuộc họp", { description: err instanceof Error ? err.message : String(err) }))
        .finally(() => setPending(false))
      return
    }
    const meeting: Meeting = {
      id: `m-new-${Date.now()}`,
      title: title.trim(),
      projectId: projectId || null,
      date: when.slice(0, 10),
      time: when.slice(11, 16),
      durationMin: 60,
      sourceType: mode,
      visibility: projectId ? "project" : "private",
      phase: mode === "meeting_link" ? "bot_scheduled" : "scheduled",
      participants: people.map((userId, i) => ({ userId, role: i === 0 ? "host" : "participant" })),
      createdById: ME,
    }
    addMeeting(meeting)
    toast.success("Đã tạo cuộc họp", {
      description: carry && projectId ? "Task tồn của dự án đã được gắn vào agenda" : undefined,
    })
    onClose()
    router.push(`/meetings/${meeting.id}`)
  }

  return (
    <Modal
      onOpenChange={onClose}
      icon={CalendarDays}
      title="Cuộc họp mới"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button onClick={submit} disabled={pending}>
            {pending ? "Đang tạo…" : "Tạo cuộc họp"}
          </Button>
        </>
      }
    >
      <FormField label="Tiêu đề">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
      </FormField>
      <FieldRow>
        <FormField label="Dự án">
          <NativeSelect
            value={projectId}
            onChange={(e) => {
              setProjectId(e.target.value)
              const p = getProject(e.target.value || null)
              setPeople(p ? p.members.map((m) => m.userId) : [ME])
            }}
          >
            <ProjectOptions />
          </NativeSelect>
        </FormField>
        <FormField label="Thời gian">
          <Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
        </FormField>
      </FieldRow>
      <FormField label="Hình thức">
        <Segmented
          name="nm-mode"
          label="Hình thức"
          value={mode}
          onChange={setMode}
          options={[
            { value: "in_person", label: "Trực tiếp" },
            { value: "meeting_link", label: "Online · bot" },
            { value: "upload", label: "Nhập bản ghi" },
          ]}
        />
      </FormField>
      {mode === "meeting_link" && (
        <FormField label="Link Google Meet">
          <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://meet.google.com/abc-defg-hij" />
        </FormField>
      )}
      <FormField label="Người tham dự">
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-input p-2">
          {(project ? project.members.map((m) => m.userId) : [ME]).map((id) => (
            <label key={id} className="flex items-center gap-1.5 rounded-lg bg-muted px-2 py-1 text-[12.5px] font-semibold">
              <Checkbox
                checked={people.includes(id)}
                disabled={id === ME}
                onCheckedChange={(c) => setPeople(c ? [...people, id] : people.filter((p) => p !== id))}
              />
              {id === ME ? `${getPerson(ME).name} (chủ trì)` : getPerson(id).name}
            </label>
          ))}
        </div>
      </FormField>
      {projectId && (
        <label className="flex items-start gap-2.5 rounded-xl border border-input px-3.25 py-2.75 font-semibold">
          <Checkbox checked={carry} onCheckedChange={(c) => setCarry(!!c)} className="mt-0.5" />
          Gắn task tồn của dự án vào agenda
        </label>
      )}
      {mode !== "upload" && (
        <label className="flex items-start gap-2.5 rounded-xl border border-input px-3.25 py-2.75">
          <Checkbox checked={consent} onCheckedChange={(c) => setConsent(!!c)} className="mt-0.5" />
          <span>
            <b className="block">Gửi thông báo ghi âm cho người tham dự</b>
            <span className="text-[12.5px] text-muted-foreground">Xác nhận được lưu theo quy trình của đơn vị.</span>
          </span>
        </label>
      )}
    </Modal>
  )
}

/* ---------- Tải tệp ghi âm (§6.4) ---------- */

export function UploadDialog({ meetingId, onClose }: { meetingId?: string; onClose: Close }) {
  const router = useRouter()
  const { addMeeting, patchMeeting, isLive, reloadWorkspace } = useWorkspace()
  const { meetings } = useViews()
  const [pending, setPending] = useState(false)
  const fileId = useId()
  const [file, setFile] = useState<File | null>(null)
  const [target, setTarget] = useState(meetingId ?? "")
  const [projectId, setProjectId] = useState("")
  const [when, setWhen] = useState(`${DEMO_TODAY}T14:00`)
  const past = meetings.filter((m) => m.date <= DEMO_TODAY && m.sourceType !== "meeting_link").slice(0, 8)

  const submit = () => {
    if (!file) return toast.error("Chọn tệp ghi âm trước khi tải lên")
    if (isLive) {
      setPending(true)
      const run = async () => {
        const id =
          target ||
          (await live.createMeeting({
            title: file.name.replace(/\.[^.]+$/, ""),
            projectId: projectId || null,
            when,
            sourceType: "upload",
            participantIds: [ME],
          }))
        await live.uploadRecording(file, id)
        await reloadWorkspace()
        return id
      }
      toast.promise(run(), {
        loading: "Đang tải lên…",
        success: () => {
          onClose()
          router.push("/meetings/processing")
          return "Đã tải lên, đang phiên âm và phân tích"
        },
        error: (err) => {
          setPending(false)
          return `Tải lên không thành công: ${err instanceof Error ? err.message : String(err)}`
        },
      })
      return
    }
    const processing = { step: 0 as const, pct: 5, source: `${file.name.split(".").pop()?.toUpperCase()} · ${(file.size / 1e6).toFixed(1)} MB` }
    if (target) {
      patchMeeting(target, { phase: "processing", processing, error: undefined })
    } else {
      addMeeting({
        id: `m-up-${Date.now()}`,
        title: file.name.replace(/\.[^.]+$/, ""),
        projectId: projectId || null,
        date: when.slice(0, 10),
        time: when.slice(11, 16),
        durationMin: 60,
        sourceType: "upload",
        visibility: projectId ? "project" : "private",
        phase: "processing",
        processing,
        participants: [{ userId: ME, role: "host" }],
        createdById: ME,
      })
    }
    toast("Đang tải lên", { description: "Tiến trình: tải lên → phiên âm → phân tích" })
    onClose()
    router.push("/meetings/processing")
  }

  return (
    <Modal
      onOpenChange={onClose}
      icon={Upload}
      title="Tải tệp ghi âm"
      description={`Tối đa ${MAX_UPLOAD_MINUTES} phút mỗi tệp.`}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button onClick={submit} disabled={pending}>
            {pending ? "Đang tải lên…" : "Tải lên"}
          </Button>
        </>
      }
    >
      <label
        htmlFor={fileId}
        className="flex cursor-pointer flex-col items-center gap-1.5 rounded-[14px] border-2 border-dashed border-input p-6.5 text-center font-semibold text-muted-foreground hover:border-primary hover:bg-primary-soft hover:text-primary-text"
      >
        <Upload className="size-7.5" />
        Kéo thả hoặc chọn tệp
        <span className="font-mono text-xs font-normal">MP3 · WAV · M4A · WEBM · MP4</span>
        {file && <span className="font-mono text-xs text-primary-text">{file.name}</span>}
      </label>
      <input
        id={fileId}
        type="file"
        accept=".mp3,.wav,.m4a,.webm,.mp4"
        className="sr-only"
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
      />
      <FormField label="Cuộc họp">
        <NativeSelect value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="">+ Tạo cuộc họp mới</option>
          {past.map((m) => (
            <option key={m.id} value={m.id}>
              {m.title} · {getProject(m.projectId)?.name ?? "Cá nhân"} · {shortDate(m.date)}
            </option>
          ))}
        </NativeSelect>
      </FormField>
      {!target && (
        <FieldRow>
          <FormField label="Dự án">
            <NativeSelect value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              <ProjectOptions />
            </NativeSelect>
          </FormField>
          <FormField label="Ngày giờ họp">
            <Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
          </FormField>
        </FieldRow>
      )}
    </Modal>
  )
}

/* ---------- Mời bot (giai đoạn Tiếp theo — ARCHITECTURE §8) ---------- */

export function BotDialog({ onClose }: { onClose: Close }) {
  const router = useRouter()
  const { addMeeting, isLive, reloadWorkspace } = useWorkspace()
  const [pending, setPending] = useState(false)
  const { meetings } = useViews()
  const [tab, setTab] = useState<"cal" | "link">("cal")
  const events = meetings
    .filter((m) => m.sourceType === "meeting_link" && m.date >= DEMO_TODAY)
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
  const [picked, setPicked] = useState(events[0]?.id ?? "")
  const [link, setLink] = useState("")
  const [name, setName] = useState("")
  const [projectId, setProjectId] = useState("")
  // Chưa có bộ hẹn giờ ở Core: dữ liệu thật chỉ cho bot vào ngay.
  const [joinAt, setJoinAt] = useState(isLive ? "now" : "on_time")

  const submit = () => {
    if (isLive) {
      if (tab === "link" && !/^https:\/\/meet\.google\.com\/\S+/.test(link.trim()))
        return toast.error("Link Google Meet chưa đúng định dạng")
      if (tab === "cal" && !picked) return toast.error("Chọn một cuộc họp trong lịch")
      setPending(true)
      const run = async () => {
        const id =
          tab === "link"
            ? await live.createMeeting({
                title: name.trim() || "Cuộc họp online",
                projectId: projectId || null,
                when: new Date().toISOString(),
                sourceType: "meeting_link",
                meetingUrl: link.trim(),
                participantIds: [ME],
              })
            : picked
        await live.inviteBot(id)
        await reloadWorkspace()
        return id
      }
      run()
        .then((id) => {
          toast.success("Bot đang vào phòng", { description: "Bấm Cho vào (Admit) trong Google Meet khi bot xin vào." })
          onClose()
          router.push(`/meetings/${id}`)
        })
        .catch((err) => toast.error("Không mời được bot", { description: err instanceof Error ? err.message : String(err) }))
        .finally(() => setPending(false))
      return
    }
    if (tab === "link") {
      if (!/^https:\/\/meet\.google\.com\/\S+/.test(link.trim())) return toast.error("Link Google Meet chưa đúng định dạng")
      addMeeting({
        id: `m-bot-${Date.now()}`,
        title: name.trim() || "Cuộc họp online",
        projectId: projectId || null,
        date: DEMO_TODAY,
        time: "16:00",
        durationMin: 60,
        sourceType: "meeting_link",
        visibility: projectId ? "project" : "private",
        phase: "bot_scheduled",
        participants: [{ userId: ME, role: "host" }],
        createdById: ME,
      })
    } else if (!picked) {
      return toast.error("Chọn một cuộc họp trong lịch")
    }
    toast.success("Bot đã lên lịch vào phòng họp")
    onClose()
  }

  return (
    <Modal
      onOpenChange={onClose}
      icon={Bot}
      title="Mời bot vào cuộc họp"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button onClick={submit} disabled={pending}>
            {isLive ? (pending ? "Đang mời…" : "Mời bot vào ngay") : "Đặt lịch bot"}
          </Button>
        </>
      }
    >
      <Segmented
        name="bot-tab"
        label="Nguồn cuộc họp"
        value={tab}
        onChange={setTab}
        options={[
          { value: "cal", label: "Chọn từ lịch" },
          { value: "link", label: "Dán link" },
        ]}
      />
      {tab === "cal" ? (
        <div className="flex max-h-62 flex-col gap-2 overflow-auto">
          {events.map((m) => (
            <ChoiceCard key={m.id} name="bot-event" checked={picked === m.id} onSelect={() => setPicked(m.id)}>
              <DateTile date={m.date} />
              <span className="min-w-0">
                <b className="block text-sm">{m.title}</b>
                <span className="text-[12.5px] text-muted-foreground">
                  {m.time} – {addMinutes(m.time, m.durationMin)} · {getProject(m.projectId)?.name ?? "Cá nhân"}
                </span>
              </span>
            </ChoiceCard>
          ))}
          {events.length === 0 && <p className="text-muted-foreground">Lịch chưa có cuộc họp online nào sắp tới.</p>}
        </div>
      ) : (
        <>
          <FormField label="Link Google Meet">
            <span className="flex h-11 items-center gap-2 rounded-xl border border-input bg-card px-3 text-faint focus-within:border-primary focus-within:ring-3 focus-within:ring-primary-soft">
              <Link2 className="size-4.5" />
              <input
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="https://meet.google.com/abc-defg-hij"
                className="h-full min-w-0 flex-1 bg-transparent text-foreground outline-none"
              />
            </span>
          </FormField>
          <FieldRow>
            <FormField label="Dự án">
              <NativeSelect value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                <ProjectOptions />
              </NativeSelect>
            </FormField>
            <FormField label="Tên cuộc họp">
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="VD: Họp khách hàng" />
            </FormField>
          </FieldRow>
        </>
      )}
      <FormField label="Bot vào phòng">
        <Segmented
          name="bot-when"
          label="Bot vào phòng"
          value={joinAt}
          onChange={setJoinAt}
          options={
            isLive
              ? [{ value: "now", label: "Ngay bây giờ" }]
              : [
                  { value: "now", label: "Ngay bây giờ" },
                  { value: "on_time", label: "Đúng giờ họp" },
                  { value: "early", label: "Trước 2 phút" },
                ]
          }
        />
      </FormField>
      <InfoCard
        icon={
          <span className="grid size-9.5 shrink-0 place-items-center rounded-xl bg-linear-to-br from-[#8FB3FF] to-[#4C7CEB] text-white">
            <Bot className="size-4.5" />
          </span>
        }
        aside={<span className="rounded-full bg-ok-soft px-2.5 py-0.75 text-xs font-semibold text-ok">Google Meet</span>}
      >
        <b>MeetingMind Recorder</b>
        <br />
        <span className="text-muted-foreground">Tên hiển thị trong phòng họp. Chủ phòng cần cho bot vào.</span>
      </InfoCard>
    </Modal>
  )
}
