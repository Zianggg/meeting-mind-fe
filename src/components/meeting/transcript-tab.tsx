"use client"

import { memo, useCallback, useMemo, useState } from "react"
import { Check, CircleAlert, LoaderCircle, Mic } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"

import { RecordActions, canRecord } from "@/components/meeting/record-actions"
import { AudioBar, secondsOf, useRecordAudio } from "@/components/meeting/audio-player"
import { RecordPicker, useSelectedRecord } from "@/components/meeting/record-picker"
import { useUi } from "@/components/providers/ui-store"
import { ProcessingChecklist, isLiveNow, stageOf } from "@/components/meeting/processing-progress"
import { useWorkspace } from "@/components/providers/workspace-store"
import { EmptyState } from "@/components/shared/empty-state"
import { Panel, PanelHeader } from "@/components/shared/panel"
import { PersonAvatar } from "@/components/shared/person"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { InfoHint } from "@/components/ui/info-hint"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { people } from "@/lib/data/people"
import type { Meeting, TranscriptSegment } from "@/lib/data/types"
import { relativeDay } from "@/lib/format"
import { matchesSearch } from "@/lib/text"

const tagBadge = {
  idea: <Badge>Ý tưởng</Badge>,
  task: <Badge variant="ai">2 task đề xuất</Badge>,
  decision: <Badge variant="ok">Quyết định</Badge>,
} as const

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
  const { access, retryProcessing } = useWorkspace()
  const { openDialog } = useUi()

  if (meeting.phase === "scheduled" || meeting.phase === "bot_scheduled") {
    return (
      <Panel>
        <EmptyState
          icon={Mic}
          title={`Cuộc họp diễn ra ${relativeDay(meeting.date).toLowerCase()} lúc ${meeting.time}`}
        >
          {meeting.phase === "bot_scheduled" && access.canManageMeeting(meeting) && (
            <Button onClick={() => openDialog({ kind: "bot" })}>Cấu hình bot</Button>
          )}
          {canRecord(meeting, access) && <RecordActions meeting={meeting} />}
        </EmptyState>
      </Panel>
    )
  }

  if (meeting.phase === "failed") {
    return (
      <Panel>
        <EmptyState icon={CircleAlert} title={meeting.error ?? "Xử lý bản ghi thất bại"} description="Bản ghi đã lưu: bấm Thử lại để xử lý lại mà không phải tải tệp lên.">
          <Button
            onClick={() => {
              retryProcessing(meeting.id)
              toast("Đang xử lý lại bản ghi", { description: "Transcript tự hiện khi xong." })
            }}
          >
            Thử lại
          </Button>
          {canRecord(meeting, access) && (
            <Button variant="soft" onClick={() => openDialog({ kind: "upload", meetingId: meeting.id })}>
              Tải tệp khác
            </Button>
          )}
        </EmptyState>
      </Panel>
    )
  }

  if (meeting.phase === "processing") {
    return (
      <Panel className="flex flex-col gap-4 p-6.5">
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary-text">
            <LoaderCircle className="size-5.5 animate-spin" />
          </span>
          <div>
            <h2 className="text-[15px] font-semibold">Đang xử lý bản ghi</h2>
            <p className="text-[13px] text-muted-foreground">
              Transcript và biên bản tự hiện khi xử lý xong, không cần tải lại trang.
            </p>
          </div>
        </div>
        <ProcessingChecklist meetingId={isLiveNow(meeting) ? null : meeting.id} stage={stageOf(meeting)} />
      </Panel>
    )
  }

  return <TranscriptView meeting={meeting} />
}

function TranscriptView({ meeting }: { meeting: Meeting }) {
  const { access, records, transcripts, tasks, assignSpeaker, reanalyze } = useWorkspace()
  const segments = useMemo(() => transcripts[meeting.id] ?? [], [transcripts, meeting.id])
  const [query, setQuery] = useState("")
  // Người nói đang được đặt tên tự nhập (người ngoài dự án).
  const [naming, setNaming] = useState<string | null>(null)
  const [guestName, setGuestName] = useState("")
  const rec = records[meeting.id]
  const canEdit = !!rec?.can.editTranscript
  const record = useSelectedRecord(meeting.id)
  // Phụ đề trực tiếp (extension) không có tệp âm thanh để nghe lại.
  const hasAudio = !!record && record.source !== "live_caption"
  const player = useRecordAudio(meeting.id, hasAudio ? record.id : null)
  // `seek` ổn định (useCallback trong useRecordAudio) nên onSeek cũng ổn định:
  // TranscriptRow (memo) không vẽ lại chỉ vì nhận hàm mới.
  const { seek } = player
  const onSeek = useCallback((at: string) => void seek(secondsOf(at)), [seek])
  // Mốc giây của từng câu: tính một lần theo transcript, không tính lại mỗi lần
  // thanh phát báo giờ mới (timeupdate ~4 lần/giây).
  const starts = useMemo(() => segments.map((s) => secondsOf(s.at)), [segments])

  // Bản ghi của người khác chưa duyệt thì không xem được.
  if (rec && !rec.list.length) {
    return (
      <Panel>
        <EmptyState
          icon={Mic}
          title="Chưa có transcript bạn xem được"
          description="Bản ghi của mỗi người chỉ người đó xem; PM xem khi đã được gửi duyệt. Sau khi PM duyệt, mọi người tham dự xem được transcript đã duyệt và transcript của thư ký."
        >
          {canRecord(meeting, access) && <RecordActions meeting={meeting} />}
        </EmptyState>
      </Panel>
    )
  }

  const relatedTasks = (label: string) => {
    const stamps = new Set(segments.filter((s) => s.speaker === label).map((s) => s.at))
    return tasks.filter((t) => t.meetingId === meeting.id && t.citation && stamps.has(t.citation.at)).length
  }

  const speakers = [...new Set(segments.map((s) => s.speaker))]
  // Câu đang phát (theo mốc bắt đầu) để tô sáng khi nghe lại.
  const playingIndex = player.state === "ready" ? starts.reduce((found, t, i) => (t <= player.time ? i : found), -1) : -1
  // Tên tự nhập cho người ngoài dự án: không phải thành viên, khác nhãn máy đặt.
  const isGuestName = (speaker: string) => !isPerson(speaker) && segments.some((s) => s.speaker === speaker && s.rawLabel && s.rawLabel !== speaker)
  const saveGuest = (speaker: string) => {
    const name = guestName.trim()
    if (!name) return toast.error("Nhập tên người nói")
    assignSpeaker(meeting.id, speaker, null, name)
    toast.success(`Đã đặt tên ${speaker} là ${name}`)
    setNaming(null)
    setGuestName("")
  }
  // Tên gợi ý theo giọng (chưa ai xác nhận) kèm độ giống của người nói đó.
  const suggestion = (speaker: string) => {
    const seg = segments.find((s) => s.speaker === speaker && s.identityStatus === "suggested")
    return seg ? Math.round((seg.identityScore ?? 0) * 100) : null
  }
  // Chỉ gắn nhãn ngôn ngữ khi cuộc họp nói nhiều thứ tiếng; một tiếng thì thừa.
  const multilingual = new Set(segments.map((s) => s.language).filter(Boolean)).size > 1

  return (
    <>
      <RecordPicker meeting={meeting} />
      <div className="grid items-start gap-4.5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <Panel>
          {hasAudio && <AudioBar player={player} />}
          <div className="border-b px-4.5 py-2.5">
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm trong transcript…" aria-label="Tìm trong transcript" />
          </div>
          <ol>
            {segments.map((s, i) => {
              const name = isPerson(s.speaker) ? people[s.speaker].name : s.speaker
              return matchesSearch(query, s.text, name) ? (
                <TranscriptRow
                  key={`${s.at}-${i}`}
                  segment={s}
                  name={name}
                  active={i === playingIndex}
                  canSeek={hasAudio}
                  multilingual={multilingual}
                  onSeek={onSeek}
                />
              ) : null
            })}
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
                  {isGuestName(sp) && (
                    <Badge className="ml-1.5" dot={false}>
                      Ngoài dự án
                    </Badge>
                  )}
                  {!isPerson(sp) && canEdit && naming === sp && (
                    <form
                      className="mt-1 flex gap-1.5"
                      onSubmit={(e) => {
                        e.preventDefault()
                        saveGuest(sp)
                      }}
                    >
                      <Input
                        autoFocus
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        placeholder="Tên người nói"
                        aria-label="Tên người ngoài dự án"
                        className="h-8"
                      />
                      <Button type="submit" size="sm">
                        Lưu
                      </Button>
                      <Button type="button" variant="ghost" size="sm" onClick={() => setNaming(null)}>
                        Hủy
                      </Button>
                    </form>
                  )}
                  {!isPerson(sp) && canEdit && naming !== sp && (
                    <NativeSelect
                      className="mt-1 w-full"
                      value=""
                      aria-label={`Gắn ${sp}`}
                      onChange={(e) => {
                        const value = e.target.value
                        if (!value) return
                        if (value === "guest") {
                          setGuestName(isGuestName(sp) ? sp : "")
                          setNaming(sp)
                          return
                        }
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
                      <option value="guest">Nhập tên người ngoài dự án…</option>
                      <option value="keep">Giữ “Chưa xác định”</option>
                    </NativeSelect>
                  )}
                </div>
                {isPerson(sp) && suggestion(sp) === null && (
                  <Badge variant="ok">
                    <Check /> Đã xác nhận
                  </Badge>
                )}
                {isPerson(sp) && suggestion(sp) !== null && (
                  <div className="flex flex-col items-end gap-1">
                    <Badge variant="ai" title="Giọng người nói này giống vân giọng đã đăng ký của người được gợi ý">
                      Gợi ý theo giọng · {suggestion(sp)}%
                    </Badge>
                    {canEdit && (
                      <div className="flex gap-1">
                        <Button
                          variant="soft"
                          size="sm"
                          onClick={() => {
                            assignSpeaker(meeting.id, sp, sp)
                            toast.success(`Đã xác nhận ${people[sp].name}`)
                          }}
                        >
                          <Check /> Đúng
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            assignSpeaker(meeting.id, sp, null)
                            toast("Đã bỏ gợi ý", { description: "Chọn lại người cho người nói này ở danh sách." })
                          }}
                        >
                          Không phải
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
          {canEdit && rec?.can.reanalyze ? (
            <div className="flex flex-wrap gap-1.5 border-t px-4.5 py-3">
              <Button
                variant="soft"
                size="sm"
                onClick={() => {
                  reanalyze(meeting.id)
                  toast("Đang phân tích lại", { description: "Biên bản nháp và đề xuất mới sẽ dùng tên người nói đã gán." })
                }}
              >
                Phân tích lại
              </Button>
            </div>
          ) : (
            !canEdit && (
              <p className="border-t px-4.5 py-3 text-xs text-muted-foreground">
                Chỉ người ghi bản này hoặc PM được gắn tên người nói.
              </p>
            )
          )}
        </Panel>
      </div>
    </>
  )
}

/**
 * Một câu transcript. Bọc React.memo vì TranscriptView vẽ lại mỗi lần thanh phát
 * báo giờ mới (timeupdate ~4 lần/giây) và mỗi phím gõ ở ô tìm kiếm; transcript cả
 * buổi họp có hàng trăm câu. Props chỉ gồm giá trị nguyên thủy, segment giữ nguyên
 * tham chiếu từ store và onSeek ổn định, nên mỗi nhịp chỉ hai hàng đổi `active`
 * (câu cũ và câu đang phát) vẽ lại.
 */
const TranscriptRow = memo(function TranscriptRow({
  segment,
  name,
  active,
  canSeek,
  multilingual,
  onSeek,
}: {
  segment: TranscriptSegment
  /** Tên hiển thị: thành viên theo hồ sơ, người lạ theo nhãn. */
  name: string
  /** Câu đang phát khi nghe lại: tô sáng. */
  active: boolean
  /** Có tệp âm thanh để bấm mốc giờ nghe lại (phụ đề trực tiếp thì không). */
  canSeek: boolean
  multilingual: boolean
  onSeek: (at: string) => void
}) {
  return (
    <li
      className={cn(
        "grid gap-1 border-t px-4.5 py-3.25 first:border-t-0 sm:grid-cols-[110px_1fr] sm:gap-3",
        segment.tag === "task" && "bg-primary-soft",
        active && "bg-ai-soft/60"
      )}
    >
      <div className="flex gap-2.5 text-[13px] font-semibold sm:flex-col sm:gap-0.5">
        <span className={cn(!isPerson(segment.speaker) && "text-ai")}>
          {name}
          {segment.identityStatus === "suggested" && (
            <span className="block text-[11px] font-medium whitespace-nowrap text-ai" title="Gợi ý theo giọng đã đăng ký, chưa xác nhận">
              gợi ý theo giọng
            </span>
          )}
        </span>
        {canSeek ? (
          <button
            type="button"
            onClick={() => onSeek(segment.at)}
            title="Nghe từ câu này"
            className="w-fit font-mono text-xs font-medium text-primary-text hover:underline"
          >
            {segment.at}
          </button>
        ) : (
          <span className="w-fit font-mono text-xs font-medium text-muted-foreground">{segment.at}</span>
        )}
        {multilingual && segment.language && (
          <span className="w-fit rounded bg-muted px-1.5 font-mono text-[11px] font-medium text-muted-foreground uppercase" title={languageName(segment.language)}>
            {segment.language}
          </span>
        )}
      </div>
      <p className="flex min-w-0 flex-wrap items-center gap-1.5">
        {segment.tag === "unclear" ? <mark className="rounded bg-ai-soft px-1 text-ai">{segment.text}</mark> : segment.text}
        {segment.tag && segment.tag !== "unclear" && tagBadge[segment.tag]}
        {segment.machineText && (
          <InfoHint label="AI đã sửa lỗi nghe ở dòng này, xem lời máy nghe ban đầu">
            AI đã sửa lỗi nghe ở dòng này. Máy nghe ban đầu: “{segment.machineText}”
          </InfoHint>
        )}
        {segment.overlapping && (
          <Badge variant="warn" title="Có người nói chồng ở đoạn này; bản chép có thể thiếu lời người kia.">
            Nói chồng · nên nghe lại
          </Badge>
        )}
      </p>
    </li>
  )
})
