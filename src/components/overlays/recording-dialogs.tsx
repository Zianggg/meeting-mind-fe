"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Check, Loader, Mic, Square } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"

import { ChoiceCard, FormField, InfoCard, Modal } from "@/components/overlays/modal"
import { FINISH_STEPS, MICROPHONES, useRecording } from "@/components/providers/recording-store"
import { useWorkspace } from "@/components/providers/workspace-store"
import { DateTile } from "@/components/shared/labels"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { NativeSelect } from "@/components/ui/native-select"
import { useViews } from "@/hooks/use-views"
import { DEMO_TODAY } from "@/lib/data/meetings"
import { getProject, projects } from "@/lib/data/projects"
import type { RecordingTarget } from "@/lib/data/types"
import { hhmmss } from "@/lib/format"

/** Mức tín hiệu giả lập để kiểm tra micro trước khi ghi (§6.2). */
export function MicLevel({ bars = 18, active = true, className }: { bars?: number; active?: boolean; className?: string }) {
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!active || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const id = setInterval(() => setTick((t) => t + 1), 140)
    return () => clearInterval(id)
  }, [active])
  return (
    <div className={cn("flex h-6.5 items-end gap-0.75", className)} aria-hidden>
      {Array.from({ length: bars }, (_, i) => (
        <i
          key={i}
          className="w-1.25 rounded-[2px] bg-current transition-[height]"
          style={{
            height: active ? `${15 + Math.abs(Math.sin(i / 2 + tick / 2.1)) * 85 * ((i * 7 + tick) % 5 > 1 ? 1 : 0.6)}%` : "15%",
          }}
        />
      ))}
    </div>
  )
}

export function RecordSetupDialog({ preset, onClose }: { preset?: RecordingTarget; onClose: () => void }) {
  const router = useRouter()
  const recording = useRecording()
  const { access } = useWorkspace()
  const { meetings } = useViews()
  const today = meetings
    .filter((m) => m.phase === "scheduled" && m.date === DEMO_TODAY && m.sourceType === "in_person")
    .sort((a, b) => a.time.localeCompare(b.time))
  const quickProjects = projects.filter(
    (p) => p.status === "active" && (access.isAdmin || ["PM", "MEMBER"].includes(access.projectRole(p.id) ?? ""))
  )

  const initialKind = preset?.kind ?? (today.length ? "meeting" : "personal")
  const [kind, setKind] = useState<RecordingTarget["kind"]>(initialKind)
  const [meetingId, setMeetingId] = useState(preset?.kind === "meeting" ? preset.meetingId : (today[0]?.id ?? ""))
  const [projectId, setProjectId] = useState(preset?.kind === "quick" ? preset.projectId : (quickProjects[0]?.id ?? ""))
  const [mic, setMic] = useState(recording.mic)
  const [announced, setAnnounced] = useState(kind === "personal")

  const submit = () => {
    if (kind !== "personal" && !announced) {
      return toast.error("Xác nhận đã thông báo ghi âm cho người tham dự")
    }
    const target: RecordingTarget =
      kind === "meeting" ? { kind, meetingId } : kind === "quick" ? { kind, projectId } : { kind: "personal" }
    recording.configure(target, mic)
    onClose()
    router.push("/record")
  }

  return (
    <Modal
      onOpenChange={onClose}
      icon={Mic}
      tone="bad"
      title="Thiết lập ghi âm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button variant="danger" onClick={submit}>
            Vào màn ghi âm
          </Button>
        </>
      }
    >
      <FormField label="Ghi âm cho">
        <div className="flex flex-col gap-2">
          <ChoiceCard name="rs-kind" checked={kind === "meeting"} onSelect={() => setKind("meeting")} disabled={!today.length}>
            <span className="min-w-0 flex-1">
              <b className="block text-sm">Cuộc họp hôm nay</b>
              <NativeSelect
                className="mt-1.5 w-full"
                value={meetingId}
                onChange={(e) => setMeetingId(e.target.value)}
                disabled={!today.length}
                aria-label="Chọn cuộc họp"
              >
                {today.length ? (
                  today.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.time} · {m.title} · {getProject(m.projectId)?.name}
                    </option>
                  ))
                ) : (
                  <option>Hôm nay không có cuộc họp trực tiếp nào</option>
                )}
              </NativeSelect>
            </span>
          </ChoiceCard>
          <ChoiceCard name="rs-kind" checked={kind === "quick"} onSelect={() => setKind("quick")} disabled={!quickProjects.length}>
            <span className="min-w-0 flex-1">
              <b className="block text-sm">Họp nhanh mới</b>
              <NativeSelect
                className="mt-1.5 w-full"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                aria-label="Chọn dự án"
              >
                {quickProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </NativeSelect>
            </span>
          </ChoiceCard>
          <ChoiceCard
            name="rs-kind"
            checked={kind === "personal"}
            onSelect={() => {
              setKind("personal")
              setAnnounced(true)
            }}
          >
            <span>
              <b className="block text-sm">Ghi âm cá nhân</b>
              <span className="text-[12.5px] text-muted-foreground">Không thuộc dự án · chỉ mình bạn xem</span>
            </span>
          </ChoiceCard>
        </div>
      </FormField>
      <FormField label="Micro">
        <NativeSelect value={mic} onChange={(e) => setMic(e.target.value)}>
          {MICROPHONES.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </NativeSelect>
      </FormField>
      <InfoCard
        icon={
          <span className="grid size-9.5 shrink-0 place-items-center rounded-xl bg-ok text-white">
            <Mic className="size-4.5" />
          </span>
        }
        aside={
          <Button variant="soft" size="sm" onClick={() => toast("Đang phát lại 3 giây vừa thu")}>
            ▶ Nghe thử
          </Button>
        }
      >
        <b>Kiểm tra micro</b>
        <MicLevel className="text-ok" />
      </InfoCard>
      {kind !== "personal" && (
        <label className="flex items-start gap-2.5 rounded-xl border border-input px-3.25 py-2.75">
          <Checkbox checked={announced} onCheckedChange={(c) => setAnnounced(!!c)} className="mt-0.5" />
          <span>
            <b className="block">Đã thông báo ghi âm cho người tham dự</b>
            <span className="text-[12.5px] text-muted-foreground">Bắt buộc trước khi ghi; xác nhận được lưu vào cuộc họp.</span>
          </span>
        </label>
      )}
    </Modal>
  )
}

export function recordingTitle(target: RecordingTarget, meetings: { id: string; title: string; projectId: string | null }[]) {
  if (target.kind === "meeting") {
    const m = meetings.find((x) => x.id === target.meetingId)
    return m ? `${m.title} · ${getProject(m.projectId)?.name ?? "Cá nhân"}` : "Ghi âm"
  }
  if (target.kind === "quick") return `Họp nhanh · ${getProject(target.projectId)?.name}`
  return "Ghi âm cá nhân"
}

export function StopRecordingDialog({ onClose }: { onClose: () => void }) {
  const recording = useRecording()
  const { meetings } = useWorkspace()
  return (
    <Modal
      onOpenChange={onClose}
      icon={Square}
      tone="bad"
      title="Kết thúc ghi âm?"
      description="Bản ghi sẽ được tải lên và xử lý. Không thể ghi tiếp vào phiên này."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Ghi tiếp
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              onClose()
              recording.stop()
            }}
          >
            Kết thúc & xử lý
          </Button>
        </>
      }
    >
      <InfoCard
        icon={
          <span className="grid size-9.5 shrink-0 place-items-center rounded-xl bg-bad text-white">
            <Square className="size-4" />
          </span>
        }
      >
        <b>{recordingTitle(recording.target, meetings)}</b>
        <br />
        <span className="font-mono text-muted-foreground">
          {hhmmss(recording.seconds)} · {recording.notes.length} ghi chú
        </span>
      </InfoCard>
    </Modal>
  )
}

/** Tiến trình sau khi kết thúc ghi. Chỉ báo hoàn tất khi đã xử lý xong thật (§10). */
export function FinishingDialog() {
  const router = useRouter()
  const { finishing, sendFinishingToBackground, clearFinishing } = useRecording()
  if (!finishing || finishing.background) return null

  const done = finishing.step >= FINISH_STEPS.length
  const overall = Math.round(((Math.min(finishing.step, FINISH_STEPS.length) + finishing.pct / 100) / FINISH_STEPS.length) * 100)

  const toBackground = () => {
    sendFinishingToBackground()
    toast("Đang xử lý nền · sẽ báo khi xong")
    router.push(`/meetings/${finishing.meetingId}`)
  }

  return (
    <Modal
      onOpenChange={(open) => {
        if (open) return
        if (done) clearFinishing()
        else if (finishing.step >= 1) toBackground()
      }}
      dismissible={done || finishing.step >= 1}
      icon={Loader}
      title="Đang hoàn tất cuộc họp"
      footer={
        <>
          {!done && (
            <Button variant="outline" disabled={finishing.step < 1} onClick={toBackground}>
              Chạy nền
            </Button>
          )}
          <Button
            disabled={!done}
            onClick={() => {
              clearFinishing()
              router.push(`/meetings/${finishing.meetingId}?tab=minutes`)
            }}
          >
            {done ? "Xem biên bản" : "Đang xử lý…"}
          </Button>
        </>
      }
    >
      <InfoCard icon={<DateTile date={DEMO_TODAY} />}>
        <b>{finishing.title}</b>
        <br />
        <span className="font-mono text-muted-foreground">
          {finishing.minutes} phút · {finishing.noteCount} ghi chú · {getProject(finishing.projectId)?.name ?? "Cá nhân"}
        </span>
      </InfoCard>
      <div className="h-2 overflow-hidden rounded bg-muted" role="progressbar" aria-valuenow={overall} aria-valuemin={0} aria-valuemax={100}>
        <i className="block h-full bg-primary transition-[width]" style={{ width: `${overall}%` }} />
      </div>
      <ol className="flex flex-col gap-2.5" aria-live="polite">
        {FINISH_STEPS.map((label, i) => {
          const state = i < finishing.step ? "ok" : i === finishing.step && !done ? "run" : "wait"
          return (
            <li
              key={label}
              className={cn(
                "flex items-center gap-3 rounded-xl bg-muted px-3 py-2.5 text-[13.5px] font-semibold text-faint",
                state === "ok" && "bg-ok-soft text-ok",
                state === "run" && "bg-primary-soft text-primary-text"
              )}
            >
              <span
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full bg-input text-xs text-white",
                  state === "ok" && "bg-ok",
                  state === "run" && "animate-pulse bg-primary"
                )}
              >
                {state === "ok" ? <Check className="size-3.5" /> : i + 1}
              </span>
              {label}
              {state === "run" && <span className="ml-auto font-mono text-xs">{finishing.pct}%</span>}
            </li>
          )
        })}
      </ol>
    </Modal>
  )
}
