"use client"

import { useEffect, useId, useState } from "react"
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
import { TODAY, MAX_UPLOAD_MINUTES } from "@/lib/data/meetings"
import { ME, getPerson } from "@/lib/data/people"
import { workspaceMembers } from "@/lib/data/workspace"
import { getProject, projects } from "@/lib/data/projects"
import type { SourceType } from "@/lib/data/types"
import { addMinutes, nowTime, shortDate, toLocalInput } from "@/lib/format"

type Close = () => void

/**
 * Cuộc họp Trực tiếp / Online không được đặt vào giờ đã qua. Cho lùi 5 phút vì ô
 * thời gian mặc định là lúc mở hộp thoại: điền form vài phút thì giờ đó đã thành quá khứ.
 */
const PAST_GRACE_MS = 5 * 60_000

/** Dự án người dùng được tạo cuộc họp: không phải Viewer, project chưa lưu trữ. */
/**
 * Người có thể mời: thành viên workspace đang hoạt động, mình đứng đầu. Giao diện
 * chỉ biết vai trò dự án của chính mình nên không lọc theo thành viên dự án;
 * backend kiểm tra lại người được mời có thuộc workspace không.
 */
/** Cuộc họp của dự án chỉ mời thành viên dự án; ngoài dự án thì mời cả workspace. */
function useInvitable(projectId: string) {
  const pool = projectId
    ? (getProject(projectId)?.members.map((m) => m.userId) ?? [])
    : workspaceMembers.filter((m) => m.status === "active").map((m) => m.userId)
  return [ME, ...pool.filter((id) => id !== ME)]
}

export function useCreatableProjects() {
  const { access } = useWorkspace()
  return projects.filter((p) => p.status === "active" && ["PM", "MEMBER"].includes(access.projectRole(p.id) ?? (access.isAdmin ? "PM" : "")))
}

export function ProjectOptions() {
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
  const { reloadWorkspace } = useWorkspace()
  const creatable = useCreatableProjects()
  const [pending, setPending] = useState(false)
  const [title, setTitle] = useState("")
  const [projectId, setProjectId] = useState(creatable[0]?.id ?? "")
  // Mặc định hôm nay, giờ hiện tại; người tạo đổi lại nếu là lịch họp sau.
  const [when, setWhen] = useState(() => `${TODAY}T${nowTime()}`)
  const [mode, setMode] = useState<SourceType>("in_person")
  // Nhập bản ghi là buổi họp đã diễn ra nên được chọn giờ đã qua.
  const blockPast = mode !== "upload"
  const [openedAt] = useState(() => Date.now())
  const minWhen = blockPast ? toLocalInput(new Date(openedAt - PAST_GRACE_MS)) : undefined
  const [link, setLink] = useState("")
  const invitable = useInvitable(projectId)
  const [picked, setPicked] = useState<string[]>([ME])
  // Đổi dự án thì người không thuộc dự án mới tự bị bỏ khỏi danh sách mời.
  const people = picked.filter((id) => invitable.includes(id))
  const setPeople = setPicked
  // Người ghi âm chính (thư ký): transcript của người này ai tham dự cũng xem được.
  const [recorder, setRecorder] = useState<string>(ME)
  const recorderId = people.includes(recorder) ? recorder : ""
  // Người duyệt biên bản và task của cuộc họp; không chọn thì PM dự án duyệt.
  const [approver, setApprover] = useState<string>("")
  const approverId = people.includes(approver) ? approver : ""

  const submit = () => {
    if (!title.trim()) return toast.error("Nhập tiêu đề cuộc họp")
    // Ô datetime-local vẫn gõ tay được giờ cũ dù có min, nên kiểm tra lại khi gửi.
    if (blockPast && Date.parse(when) < Date.now() - PAST_GRACE_MS)
      return toast.error("Thời gian họp đã qua", { description: "Chọn lại giờ họp từ bây giờ trở đi." })
    if (mode === "meeting_link" && !link.trim()) return toast.error("Dán link Google Meet để bot vào họp")
    setPending(true)
    live
      .createMeeting({
        title: title.trim(),
        projectId: projectId || null,
        when,
        sourceType: mode,
        meetingUrl: link.trim(),
        participantIds: people,
        recorderId: recorderId || null,
        approverId: approverId || null,
      })
      .then(async (id) => {
        await reloadWorkspace()
        toast.success("Đã tạo cuộc họp", {
          description: mode === "meeting_link" ? "Khi cuộc họp bắt đầu, mời bot vào từ trang cuộc họp." : undefined,
        })
        onClose()
        router.push(`/meetings/${id}`)
      })
      .catch((err) => toast.error("Không tạo được cuộc họp", { description: err instanceof Error ? err.message : String(err) }))
      .finally(() => setPending(false))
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
            onChange={(e) => setProjectId(e.target.value)}
          >
            <ProjectOptions />
          </NativeSelect>
        </FormField>
        <FormField label="Thời gian">
          <Input type="datetime-local" min={minWhen} value={when} onChange={(e) => setWhen(e.target.value)} />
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
        <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-input p-2">
          {invitable.map((id) => (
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
      {mode !== "meeting_link" && (
        <FormField
          label="Người ghi âm chính (thư ký)"
          hint="Ai cũng tự ghi âm được; bản ghi của mỗi người chỉ người đó xem (PM xem khi được gửi duyệt). Transcript của thư ký thì mọi người tham dự xem được ngay sau khi PM duyệt."
        >
          <NativeSelect value={recorderId} onChange={(e) => setRecorder(e.target.value)}>
            <option value="">Không chỉ định</option>
            {people.map((id) => (
              <option key={id} value={id}>
                {id === ME ? `${getPerson(ME).name} (tôi)` : getPerson(id).name}
              </option>
            ))}
          </NativeSelect>
        </FormField>
      )}
      {projectId && (
        <FormField
          label="Người duyệt biên bản và task"
          hint="Người này duyệt biên bản và các task AI đề xuất của cuộc họp, bên cạnh PM. Dự án chưa có PM mà không chọn ai thì người tạo cuộc họp duyệt."
        >
          <NativeSelect value={approverId} onChange={(e) => setApprover(e.target.value)}>
            <option value="">PM dự án (mặc định)</option>
            {people.map((id) => (
              <option key={id} value={id}>
                {id === ME ? `${getPerson(ME).name} (tôi)` : getPerson(id).name}
              </option>
            ))}
          </NativeSelect>
        </FormField>
      )}
    </Modal>
  )
}

/* ---------- Tải tệp ghi âm (§6.4) ---------- */

export function UploadDialog({ meetingId, onClose }: { meetingId?: string; onClose: Close }) {
  const router = useRouter()
  const { reloadWorkspace } = useWorkspace()
  const { meetings } = useViews()
  const [pending, setPending] = useState(false)
  const fileId = useId()
  const [file, setFile] = useState<File | null>(null)
  const [target, setTarget] = useState(meetingId ?? "")
  const [projectId, setProjectId] = useState("")
  const [when, setWhen] = useState(() => `${TODAY}T${nowTime()}`)
  const past = meetings.filter((m) => m.date <= TODAY && m.sourceType !== "meeting_link").slice(0, 8)

  const submit = () => {
    if (!file) return toast.error("Chọn tệp ghi âm trước khi tải lên")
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

/** Tên bot hiện trong phòng họp, theo cấu hình máy chủ (bot dùng tên tài khoản Google của nó). */
function useBotName() {
  const [name, setName] = useState("MeetingMind Bot")
  useEffect(() => {
    live
      .authProviders()
      .then((p) => p.botName && setName(p.botName))
      .catch(() => {})
  }, [])
  return name
}

export function BotDialog({ onClose }: { onClose: Close }) {
  const router = useRouter()
  const { reloadWorkspace } = useWorkspace()
  const [pending, setPending] = useState(false)
  const { meetings } = useViews()
  const [tab, setTab] = useState<"cal" | "link">("cal")
  const events = meetings
    .filter((m) => m.sourceType === "meeting_link" && m.date >= TODAY)
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
  const [picked, setPicked] = useState(events[0]?.id ?? "")
  const [link, setLink] = useState("")
  const [name, setName] = useState("")
  const [projectId, setProjectId] = useState("")
  // Bot vào phòng: ngay, đúng giờ họp, hoặc trước giờ họp 2 phút (Core hẹn giờ gửi lệnh).
  const [timing, setTiming] = useState<"now" | "start" | "early">("now")
  const botName = useBotName()
  const event = events.find((m) => m.id === picked)
  const startMs = event ? new Date(`${event.date}T${event.time}:00`).getTime() : NaN
  /** Thời điểm bot vào phòng; trống = ngay. Giờ đã qua thì cũng vào ngay. */
  const joinAt = () => {
    if (tab !== "cal" || timing === "now" || Number.isNaN(startMs)) return undefined
    const at = startMs - (timing === "early" ? 2 * 60_000 : 0)
    return at > Date.now() ? new Date(at).toISOString() : undefined
  }

  const submit = () => {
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
      const at = joinAt()
      await live.inviteBot(id, at)
      await reloadWorkspace()
      return { id, at }
    }
    run()
      .then(({ id, at }) => {
        if (at) {
          const d = new Date(at)
          toast.success(`Bot sẽ vào phòng lúc ${d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`, {
            description: "Bấm Cho vào (Admit) trong Google Meet khi bot xin vào.",
          })
        } else {
          toast.success("Bot đang vào phòng", { description: "Bấm Cho vào (Admit) trong Google Meet khi bot xin vào." })
        }
        onClose()
        router.push(`/meetings/${id}`)
      })
      .catch((err) => toast.error("Không mời được bot", { description: err instanceof Error ? err.message : String(err) }))
      .finally(() => setPending(false))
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
            {pending ? "Đang mời…" : tab === "cal" && timing !== "now" ? "Hẹn bot vào phòng" : "Mời bot vào ngay"}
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
      {tab === "cal" && (
        <FormField label="Bot vào phòng">
          <Segmented
            name="bot-timing"
            label="Bot vào phòng"
            value={timing}
            onChange={setTiming}
            options={[
              { value: "now", label: "Ngay bây giờ" },
              { value: "start", label: "Đúng giờ họp" },
              { value: "early", label: "Trước 2 phút" },
            ]}
          />
        </FormField>
      )}
      <InfoCard
        icon={
          <span className="grid size-9.5 shrink-0 place-items-center rounded-xl bg-linear-to-br from-[#8FB3FF] to-[#4C7CEB] text-white">
            <Bot className="size-4.5" />
          </span>
        }
        aside={<span className="rounded-full bg-ok-soft px-2.5 py-0.75 text-xs font-semibold text-ok">Google Meet</span>}
      >
        <b>{botName}</b>
        <br />
        <span className="text-muted-foreground">Tên hiển thị trong phòng họp. Chủ phòng cần cho bot vào.</span>
      </InfoCard>
    </Modal>
  )
}
