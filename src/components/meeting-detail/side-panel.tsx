"use client"

import { useId, useState } from "react"
import {
  Calendar,
  CircleCheck,
  CircleHelp,
  Lock,
  UserRound,
  Users,
} from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"

import { formatClock, useSession } from "@/components/meeting-detail/session-context"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Toggle } from "@/components/ui/toggle"
import {
  agenda as initialAgenda,
  aiDraftTasks,
  myDraftTasks,
  noteTags,
  type DraftTask,
} from "@/lib/data/live-meeting"
import { notInMockup } from "@/lib/mockup"

type SavedNote = { id: number; time: string; tags: string[]; text: string; shared: boolean }

const tabTriggerClass =
  "h-full flex-auto rounded-none px-1.5 text-[13px] font-medium text-on-surface-variant data-active:text-primary after:bg-primary group-data-horizontal/tabs:after:-bottom-px"

export function SidePanel() {
  const [agenda, setAgenda] = useState(initialAgenda)
  const doneCount = agenda.filter((item) => item.done).length
  const percent = Math.round((doneCount / agenda.length) * 100)

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <Card className="gap-0 py-0">
        <Tabs defaultValue="notes" className="gap-0">
          <TabsList variant="line" className="h-12 w-full border-b border-border/70 px-2">
            <TabsTrigger value="notes" className={tabTriggerClass}>
              Ghi chú nhanh
            </TabsTrigger>
            <TabsTrigger value="drafts" className={tabTriggerClass}>
              Task nháp
              <Badge variant="secondary" className="h-4.5 min-w-4.5 rounded-full px-1 text-[10px]">
                {myDraftTasks.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="agenda" className={tabTriggerClass}>
              Agenda cuộc họp
              <span className="text-outline tabular-nums">
                {doneCount}/{agenda.length}
              </span>
            </TabsTrigger>
          </TabsList>
          <TabsContent value="notes" className="p-4">
            <QuickNotes />
          </TabsContent>
          <TabsContent value="drafts" className="p-4">
            <ul className="flex flex-col gap-3">
              {myDraftTasks.map((task) => (
                <li key={task.id} className="rounded-xl border border-border/80 p-3.5">
                  <DraftHeading task={task} />
                  <DraftMeta task={task} />
                </li>
              ))}
            </ul>
          </TabsContent>
          <TabsContent value="agenda" className="p-4">
            <ul className="flex flex-col gap-1">
              {agenda.map((item, index) => {
                const current = !item.done && agenda.findIndex((entry) => !entry.done) === index
                return (
                  <li key={item.id} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-surface-low">
                    <Checkbox
                      id={`agenda-${item.id}`}
                      checked={item.done}
                      onCheckedChange={(value) =>
                        setAgenda((items) =>
                          items.map((entry) =>
                            entry.id === item.id ? { ...entry, done: value === true } : entry
                          )
                        )
                      }
                    />
                    <Label
                      htmlFor={`agenda-${item.id}`}
                      className={cn(
                        "flex-1 leading-snug font-normal",
                        item.done && "text-outline line-through"
                      )}
                    >
                      {index + 1}. {item.title}
                    </Label>
                    {current && (
                      <Badge variant="secondary" className="shrink-0">
                        Đang thảo luận
                      </Badge>
                    )}
                  </li>
                )
              })}
            </ul>
          </TabsContent>
        </Tabs>
      </Card>

      <Card className="gap-0 py-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-4 py-3.5">
          <h2 className="flex items-center gap-2 text-xs font-bold tracking-wide uppercase">
            <CircleCheck className="size-5 text-success-strong" />
            Đề xuất task nháp từ phát biểu
          </h2>
          <Badge variant="secondary" className="font-semibold">
            AI gợi ý tức thì
          </Badge>
        </div>
        <ul className="flex flex-col gap-3 p-4">
          {aiDraftTasks.map((task) => (
            <AiDraftItem key={task.id} task={task} />
          ))}
        </ul>
        <div className="flex items-center gap-3 border-t border-border/70 px-4 py-3 text-[13px]">
          <span className="whitespace-nowrap text-on-surface-variant">Tiến độ Agenda cuộc họp:</span>
          <Progress
            value={percent}
            aria-label="Tiến độ agenda cuộc họp"
            className="ml-auto h-1.5 max-w-24 min-w-10 flex-1 bg-surface-container"
          />
          <span className="font-semibold whitespace-nowrap text-primary tabular-nums">
            {percent}% ({doneCount}/{agenda.length})
          </span>
        </div>
      </Card>
    </div>
  )
}

function QuickNotes() {
  const { status, elapsed } = useSession()
  const textareaId = useId()
  const [text, setText] = useState("")
  const [tags, setTags] = useState<string[]>([])
  const [shared, setShared] = useState(false)
  const [notes, setNotes] = useState<SavedNote[]>([])
  const clock = formatClock(elapsed)
  const recording = status === "recording"

  function save() {
    if (!text.trim()) {
      toast.error("Ghi chú đang trống")
      return
    }
    setNotes((items) => [
      { id: Date.now(), time: clock, tags, text: text.trim(), shared },
      ...items,
    ])
    setText("")
    setTags([])
    toast.success(recording ? `Đã lưu ghi chú tại ${clock}` : "Đã lưu ghi chú", {
      description: shared ? "Đã chia sẻ vào biên bản chung." : "Ghi chú cá nhân — chỉ mình bạn xem.",
    })
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] text-on-surface-variant">Gắn tag phân loại:</span>
        <Toggle
          size="sm"
          pressed={shared}
          onPressedChange={setShared}
          className="bg-surface-low px-2.5 text-xs font-medium text-on-surface-variant data-[state=on]:bg-secondary data-[state=on]:text-secondary-foreground aria-pressed:bg-secondary"
        >
          {shared ? <Users /> : <Lock />}
          {shared ? "Đã chia sẻ biên bản" : "Chia sẻ biên bản"}
        </Toggle>
      </div>

      <div className="flex flex-wrap gap-1" role="group" aria-label="Tag phân loại ghi chú">
        {noteTags.map((tag) => {
          const active = tags.includes(tag.id)
          return (
            <button
              key={tag.id}
              type="button"
              aria-pressed={active}
              className={cn(
                "h-8 rounded-lg border px-2 text-xs font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                active ? tag.activeClassName : tag.className
              )}
              onClick={() =>
                setTags((current) =>
                  current.includes(tag.id)
                    ? current.filter((id) => id !== tag.id)
                    : [...current, tag.id]
                )
              }
            >
              {tag.label}
            </button>
          )
        })}
      </div>

      <Label htmlFor={textareaId} className="sr-only">
        Nội dung ghi chú
      </Label>
      <Textarea
        id={textareaId}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Gõ nhanh ghi chú hoặc gõ @ để gán người, # để gắn mốc timestamp..."
        className="min-h-20 resize-none rounded-xl bg-surface-low/50 placeholder:text-outline"
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) save()
        }}
      />

      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-[11px] text-outline">
          {recording ? `Tự động gắn mốc: ${clock}` : "Gắn vào bản ghi đã lưu"}
        </span>
        <Button size="sm" className="px-3" onClick={save}>
          Lưu ghi chú
        </Button>
      </div>

      {notes.length > 0 && (
        <ul className="mt-1 flex flex-col gap-2 border-t border-border/70 pt-3">
          {notes.map((note) => (
            <li key={note.id} className="rounded-lg bg-surface-low/70 px-3 py-2 text-[13px]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[11px] font-semibold text-primary">{note.time}</span>
                {note.tags.map((id) => (
                  <span key={id} className="text-[11px] font-semibold text-on-surface-variant">
                    {noteTags.find((tag) => tag.id === id)?.label}
                  </span>
                ))}
                <span className="ml-auto text-outline" title={note.shared ? "Đã chia sẻ" : "Chỉ mình tôi"}>
                  {note.shared ? <Users className="size-3.5" /> : <Lock className="size-3.5" />}
                </span>
              </div>
              <p className="mt-1 leading-relaxed">{note.text}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function DraftHeading({ task }: { task: DraftTask }) {
  return (
    <div className="flex items-start justify-between gap-2">
      <p className="text-sm leading-snug font-semibold">{task.title}</p>
      <span className="shrink-0 rounded-md bg-surface-low px-1.5 py-0.5 font-mono text-[11px] text-primary">
        {task.time}
      </span>
    </div>
  )
}

function DraftMeta({ task }: { task: DraftTask }) {
  return (
    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-outline">
      {task.assignee ? (
        <span className="flex items-center gap-1">
          <UserRound className="size-3.5" />
          Dự kiến: <span className="font-medium text-foreground">{task.assignee}</span>
        </span>
      ) : (
        <span className="flex items-center gap-1 text-warning">
          <CircleHelp className="size-3.5 text-warning-strong" />
          Dự kiến: <span className="font-medium">Chưa gán người</span>
        </span>
      )}
      {task.deadline ? (
        <span className="flex items-center gap-1">
          <Calendar className="size-3.5" />
          Hạn: <span className="font-medium text-foreground">{task.deadline}</span>
        </span>
      ) : (
        <span className="flex items-center gap-1 text-warning">
          <Calendar className="size-3.5" />
          Hạn: <span className="font-medium">Chưa có — cần bổ sung</span>
        </span>
      )}
    </div>
  )
}

function AiDraftItem({ task }: { task: DraftTask }) {
  const [approved, setApproved] = useState(false)

  return (
    <li className="rounded-xl border border-border/80 p-3.5">
      <div className="flex items-start gap-3">
        <Checkbox aria-label={`Chọn “${task.title}”`} className="mt-0.5" disabled={approved} />
        <div className="min-w-0 flex-1">
          <DraftHeading task={task} />
          <DraftMeta task={task} />
        </div>
      </div>
      <div className="mt-3 flex items-center justify-end gap-1 border-t border-border/60 pt-2.5">
        {approved ? (
          <span className="flex items-center gap-1.5 text-xs font-semibold text-success">
            <CircleCheck className="size-4" />
            Đã tạo task — chờ đồng bộ
          </span>
        ) : (
          <>
            <Button
              variant="ghost"
              size="sm"
              className="text-on-surface-variant"
              onClick={() => notInMockup("Chỉnh sửa task nháp")}
            >
              Chỉnh sửa
            </Button>
            <Button
              size="sm"
              className="px-2.5"
              onClick={() => {
                setApproved(true)
                toast.success("Đã duyệt tạo task", {
                  description: task.assignee
                    ? `${task.title} · ${task.assignee}`
                    : `${task.title} · chưa có người thực hiện, cần giao sau`,
                })
              }}
            >
              Duyệt tạo Task
            </Button>
          </>
        )}
      </div>
    </li>
  )
}
