"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { AlignLeft, Download, Mic, Pause, Play, RotateCcw, Square, Star, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"

import { noteTypeMeta } from "@/components/meeting/notes-tab"
import { MicLevel } from "@/components/overlays/record-dialog"
import { speechRecognitionCtor, useRecording } from "@/components/providers/recording-store"
import { useUi } from "@/components/providers/ui-store"
import { EmptyState } from "@/components/shared/empty-state"
import { CountChip, Panel, PanelHeader } from "@/components/shared/panel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import type { NoteType } from "@/lib/data/types"
import { hhmmss } from "@/lib/format"

const noteTypes: NoteType[] = ["info", "decision", "action", "question", "idea"]

/** Màn ghi âm cuộc họp trực tiếp: nút ghi, ghi chú theo mốc thời gian, phiên âm trực tiếp. */
export function RecordView() {
  const rec = useRecording()
  const { openDialog } = useUi()
  const [type, setType] = useState<NoteType>("info")
  const [draft, setDraft] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const speechSupported = !!speechRecognitionCtor()

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [rec.lines.length, rec.interim])

  if (!rec.session) {
    return (
      <Panel>
        <EmptyState
          icon={Mic}
          title="Chưa chọn cuộc họp để ghi âm"
          description="Mở một cuộc họp trực tiếp rồi bấm “Bắt đầu ghi âm”."
          className="py-17"
        >
          <Button asChild variant="soft">
            <Link href="/meetings/upcoming">Lịch họp sắp tới</Link>
          </Button>
        </EmptyState>
      </Panel>
    )
  }

  const { phase, session } = rec
  const capturing = phase === "recording" || phase === "paused"
  const stateBadge =
    phase === "recording" ? (
      <Badge variant="bad">Đang ghi</Badge>
    ) : phase === "paused" ? (
      <Badge variant="warn">Tạm dừng</Badge>
    ) : phase === "uploading" ? (
      <Badge variant="info">Đang tải bản ghi lên…</Badge>
    ) : phase === "failed" ? (
      <Badge variant="bad">Tải lên lỗi</Badge>
    ) : (
      <Badge>Sẵn sàng · bấm nút đỏ để ghi</Badge>
    )

  return (
    <>
      <Panel className="sticky top-2.5 z-15 mb-4 flex flex-wrap items-center gap-4 overflow-visible px-4 py-3">
        <button
          type="button"
          onClick={() => (phase === "ready" ? void rec.start() : phase === "paused" ? rec.togglePause() : undefined)}
          disabled={phase !== "ready" && phase !== "paused"}
          aria-label={phase === "ready" ? "Bắt đầu ghi" : phase === "paused" ? "Ghi tiếp" : "Đang ghi"}
          className={cn(
            "grid size-14 shrink-0 place-items-center rounded-full bg-bad text-white shadow-[0_0_0_6px_var(--bad-soft)] transition-transform hover:scale-105 disabled:hover:scale-100",
            phase === "recording" && "animate-pulse-ring",
            phase === "paused" && "bg-warn shadow-[0_0_0_6px_var(--warn-soft)]",
            (phase === "uploading" || phase === "failed") && "opacity-50"
          )}
        >
          {phase === "recording" ? (
            <span className="size-3.5 rounded-full bg-white" />
          ) : phase === "paused" ? (
            <Play className="size-5" fill="currentColor" />
          ) : (
            <Mic className="size-6" />
          )}
        </button>
        <div className="min-w-0 flex-[1_1_200px]">
          <Link href={`/meetings/${session.meetingId}`} className="block truncate text-base font-bold hover:underline">
            {session.title}
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[12.5px] text-muted-foreground">
            {stateBadge}
            <span>🎙 {session.micLabel}</span>
            {phase === "ready" && (
              <>
                <Button variant="ghost" size="sm" onClick={() => openDialog({ kind: "record", meetingId: session.meetingId })}>
                  Đổi thiết lập
                </Button>
                <Button variant="ghost" size="sm" onClick={rec.discard}>
                  Huỷ
                </Button>
              </>
            )}
          </div>
          {phase === "failed" && rec.error && <p className="mt-1 text-xs text-bad">{rec.error}</p>}
        </div>
        <div className="font-mono text-3xl font-medium tracking-tight tabular-nums" role="timer" aria-live="off">
          {hhmmss(rec.seconds)}
        </div>
        <div className="hidden text-primary xl:block">
          <MicLevel stream={phase === "recording" ? rec.stream : null} bars={32} />
        </div>
        {phase === "failed" ? (
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <Button size="lg" className="flex-1" onClick={rec.retryUpload}>
              <RotateCcw /> Thử tải lại
            </Button>
            <Button variant="outline" size="lg" className="flex-1" onClick={rec.download}>
              <Download /> Lưu về máy
            </Button>
            <Button variant="ghost" size="lg" onClick={rec.discard} aria-label="Bỏ bản ghi">
              <Trash2 />
            </Button>
          </div>
        ) : (
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <Button variant="soft" size="lg" className="flex-1" disabled={!capturing} onClick={rec.togglePause}>
              {phase === "paused" ? (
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
              disabled={phase !== "recording"}
              onClick={() => {
                rec.addNote("mark", "Đoạn quan trọng")
                toast(`Đã đánh dấu tại ${hhmmss(rec.seconds)}`)
              }}
            >
              <Star /> Đánh dấu
            </Button>
            <Button variant="destructive" size="lg" className="flex-1" disabled={!capturing} onClick={rec.stop}>
              <Square /> Kết thúc
            </Button>
          </div>
        )}
      </Panel>

      <div className="grid gap-4 lg:h-[calc(100dvh-220px)] lg:min-h-105 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Panel className="flex min-h-0 flex-col">
          <PanelHeader title="Phiên âm trực tiếp">
            <Badge variant={rec.liveTranscript ? "ok" : "default"}>{rec.liveTranscript ? "Đang bật" : "Đang tắt"}</Badge>
            <Switch
              checked={rec.liveTranscript}
              onCheckedChange={rec.setLiveTranscript}
              disabled={!speechSupported}
              aria-label="Bật phiên âm trực tiếp"
            />
          </PanelHeader>
          <div ref={scrollRef} className="flex max-h-[50vh] min-h-0 flex-1 flex-col gap-3 overflow-auto px-4.5 py-4 lg:max-h-none">
            {!speechSupported ? (
              <EmptyState
                icon={AlignLeft}
                title="Trình duyệt này chưa hỗ trợ phiên âm trực tiếp"
                description="Dùng Chrome hoặc Edge. Bản ghi vẫn được phiên âm đầy đủ sau khi kết thúc."
              />
            ) : !rec.liveTranscript ? (
              <EmptyState
                icon={AlignLeft}
                title="Phiên âm trực tiếp đang tắt"
                description="Xem nhanh lời nói trong lúc họp bằng nhận dạng giọng nói của trình duyệt (gửi âm thanh tới dịch vụ của trình duyệt). Bản chính thức vẫn được phiên âm lại sau khi kết thúc."
              >
                <Button variant="soft" onClick={() => rec.setLiveTranscript(true)}>
                  Bật phiên âm trực tiếp
                </Button>
              </EmptyState>
            ) : rec.lines.length === 0 && !rec.interim ? (
              <EmptyState title={phase === "recording" ? "Đang chờ người nói…" : "Bấm ghi âm để bắt đầu phiên âm"} className="py-6" />
            ) : (
              <>
                {rec.lines.map((l, i) => (
                  <div key={i} className="flex animate-rise items-start gap-2.5">
                    <p className="flex-1">{l.text}</p>
                    <span className="mt-1 font-mono text-[11.5px] text-faint">{l.at}</span>
                  </div>
                ))}
                {rec.interim && <p className="text-muted-foreground italic">{rec.interim}</p>}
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
            <Input
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ghi chú nhanh, Enter để lưu…"
              aria-label="Ghi chú nhanh"
            />
            <Button type="submit">Thêm</Button>
          </form>
          <p className="px-4 pb-3 text-xs text-muted-foreground">
            Ghi chú lưu ngay vào cuộc họp ở chế độ cá nhân, kèm mốc thời gian; bạn chọn đưa vào biên bản sau.
          </p>
        </Panel>
      </div>
    </>
  )
}
