"use client"

import { useEffect, useRef, useState } from "react"
import { AlignLeft, Mic, Pause, Play, Square, Star } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"

import { noteTypeMeta } from "@/components/meeting/notes-tab"
import { MicLevel, recordingTitle } from "@/components/overlays/recording-dialogs"
import { useRecording } from "@/components/providers/recording-store"
import { useUi } from "@/components/providers/ui-store"
import { useWorkspace } from "@/components/providers/workspace-store"
import { EmptyState } from "@/components/shared/empty-state"
import { CountChip, Panel, PanelHeader } from "@/components/shared/panel"
import { PersonAvatar } from "@/components/shared/person"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { getPerson } from "@/lib/data/people"
import type { NoteType } from "@/lib/data/types"
import { hhmmss } from "@/lib/format"

const noteTypes: NoteType[] = ["info", "decision", "action", "question", "idea"]

export function RecordView() {
  const rec = useRecording()
  const { meetings } = useWorkspace()
  const { openDialog } = useUi()
  const [type, setType] = useState<NoteType>("info")
  const [draft, setDraft] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [rec.lines.length])

  const stateBadge =
    rec.state === "recording" ? (
      <Badge variant="bad">Đang ghi</Badge>
    ) : rec.state === "paused" ? (
      <Badge variant="warn">Tạm dừng</Badge>
    ) : (
      <Badge>Sẵn sàng · bấm nút đỏ để ghi</Badge>
    )

  return (
    <>
      <Panel className="sticky top-2.5 z-15 mb-4 flex flex-wrap items-center gap-4 overflow-visible px-4 py-3">
        <button
          type="button"
          onClick={rec.start}
          disabled={rec.state === "recording"}
          aria-label={rec.state === "idle" ? "Bắt đầu ghi" : rec.state === "paused" ? "Tiếp tục ghi" : "Đang ghi"}
          className={cn(
            "grid size-14 shrink-0 place-items-center rounded-full bg-bad text-white shadow-[0_0_0_6px_var(--bad-soft)] transition-transform hover:scale-105",
            rec.state === "recording" && "animate-pulse-ring",
            rec.state === "paused" && "bg-warn shadow-[0_0_0_6px_var(--warn-soft)]"
          )}
        >
          {rec.state === "recording" ? (
            <span className="size-3.5 rounded-full bg-white" />
          ) : rec.state === "paused" ? (
            <Play className="size-5" fill="currentColor" />
          ) : (
            <Mic className="size-6" />
          )}
        </button>
        <div className="min-w-0 flex-[1_1_200px]">
          <b className="block truncate text-base">{recordingTitle(rec.target, meetings)}</b>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[12.5px] text-muted-foreground">
            {stateBadge}
            <span>🎙 {rec.mic}</span>
            {!rec.active && (
              <Button variant="ghost" size="sm" onClick={() => openDialog({ kind: "record-setup", preset: rec.target })}>
                Đổi thiết lập
              </Button>
            )}
          </div>
        </div>
        <div className="font-mono text-3xl font-medium tracking-tight tabular-nums" role="timer" aria-live="off">
          {hhmmss(rec.seconds)}
        </div>
        <MicLevel bars={32} active={rec.state === "recording"} className="hidden h-7.5 text-primary xl:flex" />
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <Button variant="soft" size="lg" className="flex-1" disabled={!rec.active} onClick={rec.togglePause}>
            {rec.state === "paused" ? (
              <>
                <Play /> Tiếp tục
              </>
            ) : (
              <>
                <Pause /> Tạm dừng
              </>
            )}
          </Button>
          <Button
            variant="soft"
            size="lg"
            className="flex-1"
            disabled={rec.state !== "recording"}
            onClick={() => {
              rec.addNote("mark", "Đoạn quan trọng")
              toast(`Đã đánh dấu tại ${hhmmss(rec.seconds)}`)
            }}
          >
            <Star /> Đánh dấu
          </Button>
          <Button variant="destructive" size="lg" className="flex-1" disabled={!rec.active} onClick={() => openDialog({ kind: "stop-recording" })}>
            <Square /> Kết thúc
          </Button>
        </div>
      </Panel>

      <div className="grid gap-4 lg:h-[calc(100dvh-220px)] lg:min-h-105 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Panel className="flex min-h-0 flex-col">
          <PanelHeader title="Phiên âm trực tiếp">
            <Badge variant={rec.liveTranscript ? "ok" : "default"}>{rec.liveTranscript ? "Đang bật" : "Đang tắt"}</Badge>
            <Switch checked={rec.liveTranscript} onCheckedChange={rec.setLiveTranscript} aria-label="Bật phiên âm trực tiếp" />
          </PanelHeader>
          <div ref={scrollRef} className="flex max-h-[50vh] min-h-0 flex-1 flex-col gap-3 overflow-auto px-4.5 py-4 lg:max-h-none">
            {!rec.liveTranscript ? (
              <EmptyState
                icon={AlignLeft}
                title="Phiên âm trực tiếp đang tắt"
                description="Tính năng nâng cao: bản chính thức vẫn được phiên âm lại sau khi kết thúc ghi."
              >
                <Button variant="soft" onClick={() => rec.setLiveTranscript(true)}>
                  Bật phiên âm trực tiếp
                </Button>
              </EmptyState>
            ) : rec.lines.length === 0 ? (
              <EmptyState title={rec.state === "idle" ? "Bấm ghi âm để bắt đầu phiên âm" : "Đang chờ người nói…"} className="py-6" />
            ) : (
              <>
                {rec.lines.map((l, i) => (
                  <div key={i} className="flex animate-rise items-start gap-2.5">
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-muted py-0.75 pr-2.5 pl-0.75 text-[12.5px] font-bold">
                      <PersonAvatar id={l.speaker} size="sm" />
                      {getPerson(l.speaker).name}
                    </span>
                    <p className="mt-0.5 flex-1">{l.text}</p>
                    <span className="mt-1 font-mono text-[11.5px] text-faint">{l.at}</span>
                  </div>
                ))}
                {rec.state === "recording" && (
                  <span className="inline-flex gap-0.75" aria-label="Đang nghe">
                    {[0, 0.2, 0.4].map((d) => (
                      <i key={d} className="size-1.25 animate-blink rounded-full bg-faint" style={{ animationDelay: `${d}s` }} />
                    ))}
                  </span>
                )}
              </>
            )}
          </div>
        </Panel>

        <Panel className="flex min-h-0 flex-col">
          <PanelHeader title="Ghi chú">
            <CountChip>{rec.notes.length}</CountChip>
          </PanelHeader>
          <div className="flex flex-wrap gap-1.5 px-4 pt-3" role="radiogroup" aria-label="Loại ghi chú">
            {noteTypes.map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={type === t}
                onClick={() => {
                  setType(t)
                  inputRef.current?.focus()
                }}
                className={cn(
                  "h-7 rounded-full border px-2.5 text-[12.5px] font-semibold text-muted-foreground",
                  type === t && "border-primary-pastel bg-primary-soft text-primary-text"
                )}
              >
                {noteTypeMeta[t].label}
              </button>
            ))}
          </div>
          <div className="flex max-h-[40vh] min-h-0 flex-1 flex-col gap-2 overflow-auto px-4 pt-3 pb-3 lg:max-h-none">
            {rec.notes.length === 0 && <EmptyState title="Chưa có ghi chú" className="py-6" />}
            {[...rec.notes].reverse().map((n, i) => (
              <div key={i} className="flex flex-col gap-0.75 rounded-xl border px-3.25 py-2.75">
                <span className="text-xs font-bold text-primary-text">
                  {noteTypeMeta[n.type].label} · {n.at}
                </span>
                {n.body}
              </div>
            ))}
          </div>
          <form
            className="flex gap-2 border-t px-4 pt-3 pb-4"
            onSubmit={(e) => {
              e.preventDefault()
              if (!draft.trim()) return
              rec.addNote(type, draft.trim())
              setDraft("")
            }}
          >
            <Input ref={inputRef} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Ghi chú nhanh, Enter để lưu…" aria-label="Ghi chú nhanh" />
            <Button type="submit">Thêm</Button>
          </form>
          <p className="px-4 pb-3 text-xs text-muted-foreground">Ghi chú lưu ở chế độ cá nhân; bạn chọn đưa vào biên bản sau.</p>
        </Panel>
      </div>
    </>
  )
}
