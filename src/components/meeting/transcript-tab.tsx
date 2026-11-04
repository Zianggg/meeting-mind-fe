"use client"

import { useEffect, useMemo, useState } from "react"
import { Check, CircleAlert, Mic, Pause, Play } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"

import { RecordActions, canRecordNow } from "@/components/meeting/record-actions"
import { useUi } from "@/components/providers/ui-store"
import { useWorkspace } from "@/components/providers/workspace-store"
import { EmptyState } from "@/components/shared/empty-state"
import { Panel, PanelHeader } from "@/components/shared/panel"
import { PersonAvatar } from "@/components/shared/person"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { genericLines, processingSteps } from "@/lib/data/meetings"
import { people } from "@/lib/data/people"
import type { Meeting, TranscriptSegment } from "@/lib/data/types"
import { hhmmss, relativeDay } from "@/lib/format"
import { matchesSearch } from "@/lib/text"

const toSeconds = (at: string) => at.split(":").map(Number).reduce((acc, n) => acc * 60 + n, 0)

const tagBadge = {
  idea: <Badge>Ý tưởng</Badge>,
  task: <Badge variant="ai">2 task đề xuất</Badge>,
  decision: <Badge variant="ok">Quyết định</Badge>,
} as const

/** Đoạn thoại mẫu cho cuộc họp chưa có transcript riêng. */
function generatedSegments(meeting: Meeting): TranscriptSegment[] {
  return meeting.participants.slice(0, 5).map((p, i) => ({
    speaker: p.userId,
    identityStatus: "confirmed",
    at: `00:${String(2 + i * 6).padStart(2, "0")}:${String(10 + i * 7).padStart(2, "0")}`,
    text: genericLines[i % genericLines.length],
  }))
}

const isPerson = (speaker: string) => speaker in people

/** Tên tiếng Việt của mã ngôn ngữ, ví dụ "en" → "Tiếng Anh". */
function languageName(code: string) {
  try {
    return new Intl.DisplayNames(["vi"], { type: "language" }).of(code) ?? code
  } catch {
    return code
  }
}

export function TranscriptTab({ meeting }: { meeting: Meeting }) {
  const { access } = useWorkspace()
  const { openDialog } = useUi()

  if (meeting.phase === "scheduled" || meeting.phase === "bot_scheduled") {
    return (
      <Panel>
        <EmptyState
          icon={Mic}
          title={
            canRecordNow(meeting, access.canCreateMeeting)
              ? "Cuộc họp chưa bắt đầu"
              : `Cuộc họp diễn ra ${relativeDay(meeting.date).toLowerCase()} lúc ${meeting.time}`
          }
        >
          {meeting.phase === "bot_scheduled" && access.canManageMeeting(meeting) && (
            <Button onClick={() => openDialog({ kind: "bot" })}>Cấu hình bot</Button>
          )}
          {canRecordNow(meeting, access.canCreateMeeting) && <RecordActions meeting={meeting} />}
        </EmptyState>
      </Panel>
    )
  }

  if (meeting.phase === "failed") {
    return (
      <Panel>
        <EmptyState icon={CircleAlert} title={meeting.error ?? "Xử lý bản ghi thất bại"} description="Bước lỗi được giữ lại để thử lại mà không chạy lại từ đầu.">
          {access.canManageMeeting(meeting) && (
            <Button onClick={() => openDialog({ kind: "upload", meetingId: meeting.id })}>Tải lại tệp</Button>
          )}
        </EmptyState>
      </Panel>
    )
  }

  if (meeting.phase === "processing") {
    const p = meeting.processing ?? { step: 0, pct: 10 }
    return (
      <Panel className="flex flex-col items-start gap-3.5 p-6.5">
        <h2 className="text-[15px] font-semibold">Đang xử lý bản ghi</h2>
        <p className="text-[13px] text-muted-foreground">Transcript chỉ hiện khi đã xử lý xong; hệ thống không báo hoàn tất sớm.</p>
        <div className="grid w-full gap-2.5 sm:grid-cols-3">
          {processingSteps.map((s, i) => {
            const pct = i < p.step ? 100 : i === p.step ? p.pct : 0
            return (
              <div
                key={s}
                className={cn(
                  "flex flex-col gap-2 rounded-xl bg-muted p-3 text-[13px] font-semibold",
                  i < p.step && "bg-ok-soft text-ok",
                  i === p.step && "bg-primary-soft text-primary-text"
                )}
              >
                <span>
                  {i < p.step && "✓ "}
                  {s}
                </span>
                <span className="h-1.5 overflow-hidden rounded-[3px] bg-black/5">
                  <i className="block h-full bg-current" style={{ width: `${pct}%` }} />
                </span>
              </div>
            )
          })}
        </div>
      </Panel>
    )
  }

  return <TranscriptView meeting={meeting} />
}

function TranscriptView({ meeting }: { meeting: Meeting }) {
  const { access, transcripts, tasks, assignSpeaker, reanalyze } = useWorkspace()
  // Cuộc họp thật chưa có transcript thì để trống, không sinh đoạn thoại mẫu.
  const segments = useMemo(
    () => transcripts[meeting.id] ?? (meeting.serverChecked ? [] : generatedSegments(meeting)),
    [transcripts, meeting]
  )
  const [query, setQuery] = useState("")
  const [position, setPosition] = useState(0)
  const [playing, setPlaying] = useState(false)
  const total = meeting.durationMin * 60
  const canEdit = access.canEditTranscript(meeting)

  const atEnd = position >= total
  const isPlaying = playing && !atEnd

  // Giả lập phát nhanh: mỗi nhịp tiến 5 giây, tự dừng ở cuối bản ghi.
  useEffect(() => {
    if (!isPlaying) return
    const id = setInterval(() => setPosition((p) => Math.min(total, p + 5)), 250)
    return () => clearInterval(id)
  }, [isPlaying, total])

  const relatedTasks = (label: string) => {
    const stamps = new Set(segments.filter((s) => s.speaker === label).map((s) => s.at))
    return tasks.filter((t) => t.meetingId === meeting.id && t.citation && stamps.has(t.citation.at)).length
  }

  const activeIndex = segments.findLastIndex((s) => toSeconds(s.at) <= position)
  const speakers = [...new Set(segments.map((s) => s.speaker))]
  // Chỉ gắn nhãn ngôn ngữ khi cuộc họp nói nhiều thứ tiếng; một tiếng thì thừa.
  const multilingual = new Set(segments.map((s) => s.language).filter(Boolean)).size > 1
  const bars = useMemo(
    () => Array.from({ length: 90 }, (_, i) => 18 + Math.abs(Math.sin(i * 0.7 + meeting.id.length) * Math.cos(i * 0.23)) * 82),
    [meeting.id]
  )

  return (
    <div className="grid items-start gap-4.5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
      <Panel>
        <div className="flex flex-wrap items-center gap-3 border-b px-4.5 py-3">
          <button
            type="button"
            onClick={() => {
              if (isPlaying) return setPlaying(false)
              if (atEnd) setPosition(0)
              setPlaying(true)
            }}
            aria-label={isPlaying ? "Tạm dừng" : "Phát"}
            className="grid size-9.5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-glow"
          >
            {isPlaying ? <Pause className="size-3.5" fill="currentColor" /> : <Play className="size-3.5" fill="currentColor" />}
          </button>
          <button
            type="button"
            className="flex h-9 min-w-40 flex-1 items-center gap-px overflow-hidden sm:gap-0.5"
            aria-label="Tua bản ghi"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect()
              setPosition(Math.round(((e.clientX - rect.left) / rect.width) * total))
            }}
          >
            {bars.map((h, i) => (
              <i
                key={i}
                className={cn("min-w-px flex-1 rounded-[2px]", i / bars.length < position / total ? "bg-primary" : "bg-input")}
                style={{ height: `${h}%` }}
              />
            ))}
          </button>
          <span className="font-mono text-[12.5px] text-muted-foreground">
            {hhmmss(position).slice(3)} / {String(meeting.durationMin).padStart(2, "0")}:00
          </span>
        </div>
        <div className="border-b px-4.5 py-2.5">
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm trong transcript…" aria-label="Tìm trong transcript" />
        </div>
        <ol>
          {segments.map((s, i) =>
            matchesSearch(query, s.text, isPerson(s.speaker) ? people[s.speaker].name : s.speaker) ? (
              <li
                key={`${s.at}-${i}`}
                className={cn(
                  "grid gap-1 border-t px-4.5 py-3.25 first:border-t-0 sm:grid-cols-[110px_1fr] sm:gap-3",
                  s.tag === "task" && "bg-primary-soft",
                  i === activeIndex && position > 0 && "ring-2 ring-primary-pastel ring-inset"
                )}
              >
                <div className="flex gap-2.5 text-[13px] font-semibold sm:flex-col sm:gap-0.5">
                  <span className={cn(!isPerson(s.speaker) && "text-ai")}>
                    {isPerson(s.speaker) ? people[s.speaker].name : s.speaker}
                  </span>
                  <button
                    type="button"
                    className="w-fit font-mono text-xs font-medium text-primary-text hover:underline"
                    onClick={() => setPosition(toSeconds(s.at))}
                  >
                    {s.at}
                  </button>
                  {multilingual && s.language && (
                    <span className="w-fit rounded bg-muted px-1.5 font-mono text-[11px] font-medium text-muted-foreground uppercase" title={languageName(s.language)}>
                      {s.language}
                    </span>
                  )}
                </div>
                <p className="flex min-w-0 flex-wrap items-center gap-1.5">
                  {s.tag === "unclear" ? <mark className="rounded bg-ai-soft px-1 text-ai">{s.text}</mark> : s.text}
                  {s.tag && s.tag !== "unclear" && tagBadge[s.tag]}
                  {s.overlapping && (
                    <Badge variant="warn" title="Có người nói chồng ở đoạn này; bản chép có thể thiếu lời người kia.">
                      Nói chồng · nên nghe lại
                    </Badge>
                  )}
                </p>
              </li>
            ) : null
          )}
        </ol>
      </Panel>

      <Panel>
        <PanelHeader title="Người nói" count={speakers.length} />
        <ul className="divide-y">
          {speakers.map((sp) => (
            <li key={sp} className="flex items-center gap-2.5 px-4.5 py-2.75">
              {isPerson(sp) ? (
                <PersonAvatar id={sp} />
              ) : (
                <span className="grid size-7 place-items-center rounded-full bg-muted text-[11.5px] font-bold text-muted-foreground">?</span>
              )}
              <div className="min-w-0 flex-1 font-semibold">
                {isPerson(sp) ? people[sp].name : sp}
                {!isPerson(sp) && canEdit && (
                  <NativeSelect
                    className="mt-1 w-full"
                    defaultValue=""
                    aria-label={`Gắn ${sp}`}
                    onChange={(e) => {
                      const value = e.target.value
                      if (!value) return
                      if (value === "keep") {
                        toast("Giữ “Chưa xác định”")
                        return
                      }
                      const affected = relatedTasks(sp)
                      assignSpeaker(meeting.id, sp, value)
                      toast.success(`Đã gắn ${sp} là ${people[value].name}`, {
                        description: affected
                          ? `${affected} task trích đoạn của người nói này được đánh dấu cần rà soát.`
                          : "Không có task nào trích đoạn của người nói này.",
                      })
                    }}
                  >
                    <option value="">Chọn người tham dự</option>
                    {meeting.participants.map((p) => (
                      <option key={p.userId} value={p.userId}>
                        {people[p.userId]?.name ?? p.userId}
                      </option>
                    ))}
                    <option value="keep">Giữ “Chưa xác định”</option>
                  </NativeSelect>
                )}
              </div>
              {isPerson(sp) ? (
                <Badge variant="ok">
                  <Check /> Đã xác nhận
                </Badge>
              ) : (
                <Button variant="soft" size="sm" onClick={() => setPosition(toSeconds(segments.find((s) => s.speaker === sp)!.at))}>
                  ▶ Nghe
                </Button>
              )}
            </li>
          ))}
        </ul>
        {canEdit ? (
          <div className="flex flex-wrap gap-1.5 border-t px-4.5 py-3">
            <Button
              variant="soft"
              size="sm"
              onClick={() => toast("Chọn hai nhãn cần gộp", { description: "Task trích đoạn của các nhãn này sẽ được đánh dấu cần rà soát." })}
            >
              Gộp nhãn
            </Button>
            <Button variant="soft" size="sm" onClick={() => toast("Chọn đoạn cần tách")}>
              Tách đoạn
            </Button>
            <Button
              variant="soft"
              size="sm"
              onClick={() =>
                reanalyze(meeting.id)
                  ? toast("Đang phân tích lại", { description: "Biên bản nháp và đề xuất mới sẽ dùng tên người nói đã gán." })
                  : toast("Chỉ có ở chế độ dữ liệu thật")
              }
            >
              Phân tích lại
            </Button>
          </div>
        ) : (
          <p className="border-t px-4.5 py-3 text-xs text-muted-foreground">Chỉ PM hoặc người tạo cuộc họp được gắn tên người nói.</p>
        )}
      </Panel>
    </div>
  )
}
