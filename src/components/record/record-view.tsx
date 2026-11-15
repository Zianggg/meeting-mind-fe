"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { AlignLeft, Download, Mic, Pause, Pencil, Play, Plus, RotateCcw, Square, Star, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"

import { noteTypeMeta } from "@/components/meeting/notes-tab"
import { MicLevel } from "@/components/overlays/record-dialog"
import { GUEST_PREFIX, type GuestSpeaker, speechRecognitionCtor, useRecording } from "@/components/providers/recording-store"
import { useUi } from "@/components/providers/ui-store"
import { EmptyState } from "@/components/shared/empty-state"
import { useWorkspace } from "@/components/providers/workspace-store"
import { PersonAvatar } from "@/components/shared/person"
import { CountChip, Panel, PanelHeader } from "@/components/shared/panel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Switch } from "@/components/ui/switch"
import { ME, getPerson } from "@/lib/data/people"
import type { NoteType } from "@/lib/data/types"
import { workspaceMembers } from "@/lib/data/workspace"
import { hhmmss } from "@/lib/format"

const noteTypes: NoteType[] = ["info", "decision", "action", "question", "idea"]

const isGuest = (id: string) => id.startsWith(GUEST_PREFIX)

/** Tên hiện trên chip: thành viên theo hồ sơ, "Người nói N" theo tên người ghi đặt. */
function speakerName(id: string, guests: GuestSpeaker[]) {
  return isGuest(id) ? (guests.find((g) => g.key === id)?.name ?? "Người nói") : getPerson(id).name
}

/** Chip người nói như transcript: chữ cái đầu + tên; người chưa xác định đánh số. */
function SpeakerChip({ id, guests, className }: { id: string; guests: GuestSpeaker[]; className?: string }) {
  const guest = isGuest(id)
  return (
    <span
      className={cn(
        "inline-flex h-6.5 shrink-0 items-center gap-1.5 rounded-full bg-muted pr-2.5 pl-0.75 text-[12.5px] font-semibold whitespace-nowrap",
        className
      )}
    >
      {guest ? (
        <span className="grid size-5 place-items-center rounded-full bg-card text-[10px] text-muted-foreground ring-1 ring-border">
          {id.slice(GUEST_PREFIX.length)}
        </span>
      ) : (
        <PersonAvatar id={id} size="xs" />
      )}
      {speakerName(id, guests)}
    </span>
  )
}

/** Người trong cuộc họp; cuộc họp chưa mời ai thì lấy cả workspace. */
function useSpeakers(meetingId: string) {
  const { meetings, loadMeeting } = useWorkspace()
  const meeting = meetings.find((m) => m.id === meetingId)
  // Danh sách cuộc họp chỉ biết người tạo: nạp chi tiết để có đủ người được mời.
  useEffect(() => {
    if (meeting) void loadMeeting(meeting)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ nạp khi đổi cuộc họp
  }, [meeting?.id, loadMeeting])
  const invited = meeting?.participants.map((p) => p.userId) ?? []
  const pool = invited.length
    ? invited
    : [ME, ...workspaceMembers.filter((m) => m.status === "active" && m.userId !== ME).map((m) => m.userId)]
  return [...new Set(pool)]
}

/** Ba chấm nhấp nháy: trình duyệt đang nghe. */
function Listening() {
  return (
    <span className="inline-flex gap-1 py-1.5" aria-label="Đang nghe">
      {[0, 1, 2].map((i) => (
        <span key={i} className="size-1.5 animate-blink rounded-full bg-faint" style={{ animationDelay: `${i * 0.2}s` }} />
      ))}
    </span>
  )
}

/** Màn ghi âm cuộc họp trực tiếp: nút ghi, ghi chú theo mốc thời gian, phiên âm trực tiếp. */
export function RecordView() {
  const rec = useRecording()
  const { openDialog } = useUi()
  const [type, setType] = useState<NoteType>("info")
  const [draft, setDraft] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const speechSupported = !!speechRecognitionCtor()
  // Nhận dạng bằng máy chủ chạy được trên mọi trình duyệt.
  const canLive = rec.liveSource === "server" || speechSupported
  const speakers = useSpeakers(rec.session?.meetingId ?? "")
  const [renaming, setRenaming] = useState<string | null>(null)
  const [nameDraft, setNameDraft] = useState("")
  // Câu đang được gắn tên tự nhập (người ngoài dự án) và tên đang gõ.
  const [guestLine, setGuestLine] = useState<number | null>(null)
  const [guestDraft, setGuestDraft] = useState("")
  const saveGuestLine = (index: number) => {
    const name = guestDraft.trim()
    if (!name) return setGuestLine(null)
    // Cùng tên đã có thì gắn vào người đó, không tạo trùng.
    const existing = rec.guests.find((g) => g.name.toLowerCase() === name.toLowerCase())
    const key = existing?.key ?? rec.addGuest()
    if (!existing) rec.renameGuest(key, name)
    rec.setLineSpeaker(index, key)
    setGuestLine(null)
    setGuestDraft("")
  }
  const saveName = () => {
    if (renaming) rec.renameGuest(renaming, nameDraft)
    setRenaming(null)
  }

  // Lời phiên âm hiện theo thời gian (sớm nhất ở trên); bấm nút để đảo "mới nhất ở trên".
  const [newestFirst, setNewestFirst] = useState(false)
  // Câu mới hiện ra: đang xem ở cuối danh sách thì cuộn theo, đang cuộn xem câu cũ thì để yên.
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    if (newestFirst) {
      if (el.scrollTop < 120) el.scrollTo({ top: 0 })
    } else if (el.scrollHeight - el.scrollTop - el.clientHeight < 160) {
      el.scrollTo({ top: el.scrollHeight })
    }
  }, [rec.lines.length, rec.interim, newestFirst])

  // Thứ tự hiển thị lời phiên âm: theo thời gian (mặc định) hoặc mới nhất ở trên.
  const inOrder = <T,>(items: T[]) => (newestFirst ? [...items].reverse() : items)
  const interimNode =
    rec.phase === "recording" &&
    (rec.interim ? (
      <div className="flex items-start gap-2.5">
        <SpeakerChip id={rec.speaker} guests={rec.guests} className="opacity-60" />
        <p className="min-w-0 flex-1 pt-0.5 text-muted-foreground italic">{rec.interim}</p>
      </div>
    ) : (
      <Listening />
    ))
  const pastNode = (
    <>
                {inOrder(rec.past).map((session) => (
                  <section key={session.no} className="flex flex-col gap-3 border-t pt-3" aria-label={`Phiên ghi âm ${session.no}`}>
                    <h3 className="text-xs font-bold text-muted-foreground">
                      Phiên ghi âm {session.no} ·{" "}
                      {new Date(session.startedAt).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })} ·{" "}
                      {session.lines.length} câu
                    </h3>
                    {inOrder(session.lines).map((l, k) => (
                      <div key={k} className="flex items-start gap-2.5 text-muted-foreground">
                        <span className="shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold">{l.speaker}</span>
                        <p className="min-w-0 flex-1 pt-0.5">{l.text}</p>
                        <span className="pt-1 font-mono text-[11.5px] text-faint">{l.at}</span>
                      </div>
                    ))}
                  </section>
                ))}
    </>
  )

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
            <NativeSelect
              className="h-8 w-32 text-xs"
              value={rec.liveSource}
              onChange={(e) => rec.setLiveSource(e.target.value as "server" | "browser")}
              aria-label="Nguồn nhận dạng"
              title="Máy chủ: chép lời từng câu bằng Whisper, chạy mọi trình duyệt. Trình duyệt: chữ hiện ngay nhưng cần Chrome/Edge và gửi âm thanh tới dịch vụ của trình duyệt."
            >
              <option value="server">Máy chủ</option>
              <option value="browser" disabled={!speechSupported}>
                Trình duyệt
              </option>
            </NativeSelect>
            <Button
              variant="ghost"
              size="sm"
              aria-pressed={newestFirst}
              title="Đổi thứ tự hiển thị lời phiên âm"
              onClick={() => setNewestFirst((v) => !v)}
            >
              {newestFirst ? "Mới nhất ở trên" : "Theo thời gian"}
            </Button>
            <Badge variant={rec.liveTranscript ? "ok" : "default"}>{rec.liveTranscript ? "Đang bật" : "Đang tắt"}</Badge>
            <Switch
              checked={rec.liveTranscript}
              onCheckedChange={rec.setLiveTranscript}
              disabled={!canLive}
              aria-label="Bật phiên âm trực tiếp"
            />
          </PanelHeader>
          {canLive && rec.liveTranscript && rec.liveError && (
            <p role="alert" className="border-b bg-warn-soft px-4.5 py-2.5 text-[13px] text-warn">
              {rec.liveError}
            </p>
          )}
          {canLive && rec.liveTranscript && (
            <div className="flex flex-wrap items-center gap-1.5 border-b px-4.5 py-2.5">
              <span className="mr-1 text-xs font-semibold text-muted-foreground">Đang nói</span>
              <div className="contents" role="radiogroup" aria-label="Người đang nói">
                {[...speakers, ...rec.guests.map((g) => g.key)].map((id) => (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={rec.speaker === id}
                    onClick={() => rec.setSpeaker(id)}
                    className={cn("rounded-full ring-primary transition-shadow", rec.speaker === id && "ring-2")}
                  >
                    <SpeakerChip id={id} guests={rec.guests} className={cn(rec.speaker !== id && "opacity-60 hover:opacity-100")} />
                  </button>
                ))}
              </div>
              <Button variant="ghost" size="sm" onClick={() => rec.setSpeaker(rec.addGuest())}>
                <Plus /> Người nói
              </Button>
              <label
                className="ml-auto flex items-center gap-1.5 text-xs font-semibold text-muted-foreground"
                title="Nhận người nói theo giọng: khớp người đã đăng ký giọng thì ra tên, không thì gộp thành Người nói 1, 2… Nghe thêm thì các câu trước được sửa lại cho đúng. Sửa tay một câu thì mọi câu cùng giọng đổi theo."
              >
                <Switch checked={rec.autoSpeaker} onCheckedChange={rec.setAutoSpeaker} aria-label="Tự nhận người nói" />
                Tự nhận người nói
              </label>
              {isGuest(rec.speaker) &&
                (renaming === rec.speaker ? (
                  <form
                    className="flex items-center gap-1.5"
                    onSubmit={(e) => {
                      e.preventDefault()
                      saveName()
                    }}
                  >
                    <Input
                      autoFocus
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      onBlur={saveName}
                      placeholder="Tên người nói"
                      aria-label="Tên người nói"
                      className="h-7 w-36 text-[13px]"
                    />
                  </form>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setNameDraft(speakerName(rec.speaker, rec.guests))
                      setRenaming(rec.speaker)
                    }}
                  >
                    <Pencil /> Đặt tên
                  </Button>
                ))}
            </div>
          )}
          <div ref={scrollRef} className="flex max-h-[50vh] min-h-0 flex-1 flex-col gap-3.5 overflow-auto px-4.5 py-4 lg:max-h-none">
            {!canLive ? (
              <EmptyState
                icon={AlignLeft}
                title="Trình duyệt này chưa hỗ trợ phiên âm trực tiếp"
                description="Dùng Chrome hoặc Edge. Bản ghi vẫn được phiên âm đầy đủ sau khi kết thúc."
              />
            ) : !rec.liveTranscript ? (
              <EmptyState
                icon={AlignLeft}
                title="Phiên âm trực tiếp đang tắt"
                description="Xem nhanh lời nói trong lúc họp: mỗi câu hiện kèm người nói ngay sau khi người đó nói xong. Bản chính thức vẫn được phiên âm lại sau khi kết thúc."
              >
                <Button variant="soft" onClick={() => rec.setLiveTranscript(true)}>
                  Bật phiên âm trực tiếp
                </Button>
              </EmptyState>
            ) : rec.lines.length === 0 && rec.past.length === 0 && !rec.interim && phase !== "recording" ? (
              <EmptyState
                title="Bấm ghi âm để bắt đầu phiên âm"
                description="Bật “Tự nhận người nói” thì mỗi câu được gắn người theo giọng; tắt thì chọn người đang nói ở trên. Người chưa rõ là “Người nói 1, 2…”, đặt tên được. Bấm vào tên ở một câu để sửa."
                className="py-6"
              />
            ) : (
              <>
                {/* Mặc định theo thời gian: câu sớm nhất ở trên, câu mới nối xuống dưới (các lần
                    ghi trước nằm trên cùng). Đảo lại bằng nút "Mới nhất ở trên". */}
                {newestFirst ? interimNode : pastNode}
                {inOrder([...rec.lines.entries()]).map(([i, l]) => (
                  <div key={l.id} className="flex animate-rise items-start gap-2.5">
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        className="flex shrink-0 flex-col items-start rounded-full"
                        aria-label="Đổi người nói"
                        title={l.auto ? "Nhận theo giọng, bấm để sửa" : undefined}
                      >
                        <SpeakerChip id={l.speakerId} guests={rec.guests} />
                        {l.auto && <span className="mt-0.5 pl-1 text-[10.5px] font-medium text-ai">theo giọng</span>}
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="min-w-44">
                        <DropdownMenuLabel>Người nói</DropdownMenuLabel>
                        <DropdownMenuRadioGroup value={l.speakerId} onValueChange={(v) => rec.setLineSpeaker(i, v)}>
                          {[...speakers, ...rec.guests.map((g) => g.key)].map((id) => (
                            <DropdownMenuRadioItem key={id} value={id}>
                              {speakerName(id, rec.guests)}
                            </DropdownMenuRadioItem>
                          ))}
                        </DropdownMenuRadioGroup>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onSelect={() => rec.setLineSpeaker(i, rec.addGuest())}>
                          <Plus /> Người nói mới
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() => {
                            setGuestDraft("")
                            // Đợi menu đóng (trả focus về nút) rồi mới hiện ô nhập.
                            setTimeout(() => setGuestLine(l.id), 60)
                          }}
                        >
                          <Pencil /> Nhập tên người ngoài dự án…
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    {guestLine === l.id ? (
                      <form
                        className="flex min-w-0 flex-1 items-center gap-1.5"
                        onSubmit={(e) => {
                          e.preventDefault()
                          saveGuestLine(i)
                        }}
                      >
                        <Input
                          autoFocus
                          value={guestDraft}
                          onChange={(e) => setGuestDraft(e.target.value)}
                          onBlur={() => saveGuestLine(i)}
                          placeholder="Tên người nói (khách mời…)"
                          aria-label="Tên người ngoài dự án"
                          className="h-7 max-w-56 text-[13px]"
                        />
                        <span className="truncate text-muted-foreground">{l.text}</span>
                      </form>
                    ) : (
                      <p className="min-w-0 flex-1 pt-0.5">{l.text}</p>
                    )}
                    <span className="pt-1 font-mono text-[11.5px] text-faint">{l.at}</span>
                  </div>
                ))}
                {newestFirst ? pastNode : interimNode}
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
