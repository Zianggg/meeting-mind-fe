"use client"

import { useEffect, useRef, useState } from "react"
import { BadgeCheck, MessageSquareQuote, UserRoundPlus } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"

import { parseClock, useSession } from "@/components/meeting-detail/session-context"
import { UserAvatar } from "@/components/shared/user-avatar"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { participants, transcript, type TranscriptSegment } from "@/lib/data/live-meeting"
import type { Person } from "@/lib/data/people"

const UNKNOWN_SPEAKER: Pick<Person, "name" | "initials" | "tone"> = {
  name: "Chưa xác định",
  initials: "?",
  tone: "amber",
}

export function TranscriptPanel() {
  const { status, elapsed, paused } = useSession()
  const [assigned, setAssigned] = useState<Record<string, Person>>({})
  const [autoScroll, setAutoScroll] = useState(true)
  const listRef = useRef<HTMLDivElement>(null)

  const recording = status === "recording"
  const segments = transcript.filter(
    (segment) => !segment.live && (!recording || parseClock(segment.time) <= elapsed)
  )
  const liveSegment = recording
    ? transcript.find((segment) => segment.live && parseClock(segment.time) <= elapsed)
    : undefined

  const speakerMap = new Map<string, Pick<Person, "name" | "initials" | "tone">>()
  for (const segment of transcript) {
    if (recording && parseClock(segment.time) > elapsed) continue
    const person = segment.speaker ?? assigned[segment.id]
    if (person) speakerMap.set(person.id, person)
    else speakerMap.set(segment.speakerLabel ?? segment.id, UNKNOWN_SPEAKER)
  }
  const speakers = [...speakerMap.values()]

  // Chỉ tự cuộn khi có lời nói mới, không cuộn ngay lúc mở trang.
  const visibleCount = segments.length + (liveSegment ? 1 : 0)
  const lastCount = useRef(visibleCount)
  useEffect(() => {
    const list = listRef.current
    if (visibleCount === lastCount.current) return
    lastCount.current = visibleCount
    if (autoScroll && list) list.scrollTo({ top: list.scrollHeight, behavior: "smooth" })
  }, [autoScroll, visibleCount])

  function assign(segment: TranscriptSegment, person: Person) {
    setAssigned((current) => ({ ...current, [segment.id]: person }))
    toast.success(`Đã gán ${segment.speakerLabel} → ${person.name}`, {
      description: "Task liên quan được đánh dấu cần rà soát; không tự đổi người được giao.",
    })
  }

  return (
    <Card className="min-w-0 gap-0 py-0">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-border/70 px-4 py-4 sm:px-5">
        <h2 className="flex items-center gap-2 font-heading text-sm font-semibold">
          <MessageSquareQuote className="size-5 text-primary" />
          Luồng nhận diện giọng nói thời gian thực
        </h2>
        <div className="flex items-center gap-2 text-xs text-outline">
          Phát hiện {speakers.length} giọng nói:
          <div className="flex -space-x-2">
            {speakers.map((speaker, index) => (
              <UserAvatar
                key={`${speaker.name}-${index}`}
                person={speaker}
                size="sm"
                className="ring-2 ring-card"
              />
            ))}
          </div>
        </div>
      </div>

      <div
        ref={listRef}
        aria-live="polite"
        className="flex min-h-80 flex-col gap-2 px-3 py-4 sm:px-4 xl:max-h-160 xl:overflow-y-auto"
      >
        {segments.map((segment) =>
          segment.speaker || assigned[segment.id] ? (
            <SegmentRow
              key={segment.id}
              segment={segment}
              speaker={segment.speaker ?? assigned[segment.id]}
              manuallyAssigned={!segment.speaker}
            />
          ) : (
            <UnknownSegmentRow
              key={segment.id}
              segment={segment}
              onAssign={(person) => assign(segment, person)}
            />
          )
        )}

        {recording &&
          (liveSegment?.speaker ? (
            <div className="mt-1 rounded-xl border border-tertiary/40 bg-surface-low/60 p-4">
              <SegmentHeading
                speaker={liveSegment.speaker}
                time={liveSegment.time}
                extra={
                  <span className="flex items-center gap-1.5 text-xs font-medium text-primary">
                    <span className={cn("size-1.5 rounded-full bg-primary", !paused && "animate-pulse")} />
                    {paused ? "Đã tạm dừng ghi nhận" : "Đang ghi nhận..."}
                  </span>
                }
              />
              <p className="mt-2 text-[15px] leading-relaxed text-on-surface-variant italic">
                &ldquo;{liveSegment.text}&rdquo;
                {!paused && (
                  <span
                    aria-hidden
                    className="ml-1 inline-block h-4 w-1.5 translate-y-0.5 bg-primary motion-safe:animate-caret"
                  />
                )}
              </p>
            </div>
          ) : (
            <p className="mt-1 flex items-center gap-2 rounded-xl border border-dashed border-outline-variant px-4 py-3 text-sm text-on-surface-variant">
              <span className="size-1.5 animate-pulse rounded-full bg-primary" />
              Đang lắng nghe… lời nói sẽ hiển thị ngay khi AI nhận diện được.
            </p>
          ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 px-5 py-3 text-[13px] text-on-surface-variant">
        <span className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-success-strong" />
          {recording ? "Độ trễ AI Whisper V3: ~350ms" : "Transcript bản v1 · Whisper V3"}
        </span>
        <div className="flex items-center gap-2">
          <Checkbox
            id="auto-scroll"
            checked={autoScroll}
            onCheckedChange={(value) => setAutoScroll(value === true)}
          />
          <Label htmlFor="auto-scroll" className="font-normal text-on-surface-variant">
            Tự động cuộn theo người nói
          </Label>
        </div>
      </div>
    </Card>
  )
}

function Timestamp({ time }: { time: string }) {
  return (
    <button
      type="button"
      title={`Phát lại từ ${time}`}
      className="rounded-sm font-mono text-xs text-outline hover:text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      onClick={() => toast.info(`Phát lại từ ${time}`)}
    >
      {time}
    </button>
  )
}

function SegmentHeading({
  speaker,
  time,
  role,
  extra,
}: {
  speaker: Pick<Person, "name" | "initials" | "tone">
  time: string
  role?: string
  extra?: React.ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
      <UserAvatar person={speaker} size="sm" />
      <span className="font-heading text-[15px] font-semibold">{speaker.name}</span>
      <Timestamp time={time} />
      {role && (
        <Badge variant="neutral" className="rounded-md px-2 font-normal">
          {role}
        </Badge>
      )}
      {extra}
    </div>
  )
}

function SegmentRow({
  segment,
  speaker,
  manuallyAssigned,
}: {
  segment: TranscriptSegment
  speaker: Person
  manuallyAssigned: boolean
}) {
  return (
    <div className="rounded-xl px-2 py-3 transition-colors hover:bg-surface-low/60 sm:px-3">
      <SegmentHeading
        speaker={speaker}
        time={segment.time}
        role={segment.role}
        extra={
          manuallyAssigned && (
            <Badge variant="success" className="gap-1 rounded-md px-2">
              <BadgeCheck />
              Đã xác nhận
            </Badge>
          )
        }
      />
      <p className="mt-2 text-[15px] leading-relaxed text-on-surface-variant">
        &ldquo;{segment.text}&rdquo;
      </p>
    </div>
  )
}

function UnknownSegmentRow({
  segment,
  onAssign,
}: {
  segment: TranscriptSegment
  onAssign: (person: Person) => void
}) {
  const [open, setOpen] = useState(false)

  return (
    <div className="rounded-xl border border-dashed border-warning-border bg-warning-container/50 p-4">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <UserAvatar person={UNKNOWN_SPEAKER} size="sm" />
        <span className="font-heading text-[15px] font-semibold text-warning">
          {segment.speakerLabel} (Chưa xác định)
        </span>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-1 rounded-sm text-xs font-medium text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <UserRoundPlus className="size-3.5" />
              Gán tên người nói
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-64 p-1.5">
            <p className="px-2 pt-1 pb-2 text-xs text-muted-foreground">
              Chọn trong danh sách tham dự cuộc họp
            </p>
            {participants.map((person) => (
              <button
                key={person.id}
                type="button"
                className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
                onClick={() => {
                  setOpen(false)
                  onAssign(person)
                }}
              >
                <UserAvatar person={person} size="sm" />
                {person.name}
              </button>
            ))}
          </PopoverContent>
        </Popover>
        <Timestamp time={segment.time} />
      </div>
      <p className="mt-2 text-[15px] leading-relaxed text-on-surface-variant">
        &ldquo;{segment.text}&rdquo;
      </p>
    </div>
  )
}
