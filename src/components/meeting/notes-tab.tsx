"use client"

import { useState } from "react"
import { toast } from "sonner"

import { useWorkspace } from "@/components/providers/workspace-store"
import { EmptyState } from "@/components/shared/empty-state"
import { SourceStamp } from "@/components/shared/labels"
import { Panel, PanelHeader } from "@/components/shared/panel"
import { PersonAvatar } from "@/components/shared/person"
import { Badge, type BadgeVariant } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Switch } from "@/components/ui/switch"
import { ME } from "@/lib/data/people"
import type { Meeting, NoteType } from "@/lib/data/types"

export const noteTypeMeta: Record<NoteType, { label: string; tone: BadgeVariant }> = {
  info: { label: "Thông tin", tone: "default" },
  decision: { label: "Quyết định", tone: "ok" },
  action: { label: "Đầu việc", tone: "info" },
  question: { label: "Câu hỏi", tone: "warn" },
  idea: { label: "Ý tưởng", tone: "ai" },
  clarify: { label: "Cần làm rõ", tone: "warn" },
  mark: { label: "Đánh dấu", tone: "info" },
}

/** Ghi chú cá nhân của người khác không hiển thị (§6.7). */
export function useVisibleNotes(meetingId: string) {
  const { notes } = useWorkspace()
  return (notes[meetingId] ?? []).filter((n) => n.visibility === "shared" || n.authorId === ME)
}

export function NotesTab({ meeting }: { meeting: Meeting }) {
  const { access, addNotes, toggleNoteInMinutes } = useWorkspace()
  const notes = useVisibleNotes(meeting.id)
  const [adding, setAdding] = useState(false)
  const [body, setBody] = useState("")
  const [type, setType] = useState<NoteType>("info")
  // Ghi chú lấy từ trong cuộc họp (màn ghi âm); họp xong thì không thêm ở đây nữa.
  const upcoming = meeting.phase === "scheduled" || meeting.phase === "bot_scheduled"
  const canWrite = access.canViewMeeting(meeting) && upcoming

  const add = () => {
    if (!body.trim()) return
    addNotes(meeting.id, [
      { id: `n-${Date.now()}`, type, at: "00:00:00", authorId: ME, visibility: "shared", body: body.trim() },
    ])
    setBody("")
    setAdding(false)
    toast("Đã thêm ghi chú chia sẻ")
  }

  return (
    <Panel>
      <PanelHeader title="Ghi chú trong cuộc họp">
        {canWrite && (
          <Button size="sm" onClick={() => setAdding(!adding)}>
            + Thêm ghi chú
          </Button>
        )}
      </PanelHeader>
      {adding && (
        <form
          className="flex flex-wrap gap-2 border-b px-4.5 py-3"
          onSubmit={(e) => {
            e.preventDefault()
            add()
          }}
        >
          <NativeSelect value={type} onChange={(e) => setType(e.target.value as NoteType)} aria-label="Loại ghi chú">
            {(Object.keys(noteTypeMeta) as NoteType[])
              .filter((t) => t !== "mark")
              .map((t) => (
                <option key={t} value={t}>
                  {noteTypeMeta[t].label}
                </option>
              ))}
          </NativeSelect>
          <Input className="min-w-50 flex-1" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Nội dung ghi chú" autoFocus />
          <Button type="submit">Lưu</Button>
        </form>
      )}
      <ul className="divide-y">
        {notes.map((n) => (
          <li key={n.id} className="flex flex-wrap items-center gap-3 px-4.5 py-3.25">
            <Badge variant={noteTypeMeta[n.type].tone}>{noteTypeMeta[n.type].label}</Badge>
            <span className="min-w-45 flex-1 font-semibold">{n.body}</span>
            <SourceStamp>{n.at}</SourceStamp>
            <PersonAvatar id={n.authorId} size="sm" />
            <Badge variant={n.visibility === "private" ? "default" : "info"}>
              {n.visibility === "private" ? "Cá nhân" : "Chia sẻ"}
            </Badge>
            {n.visibility === "private" && n.authorId === ME && (
              <label className="inline-flex items-center gap-2 text-[12.5px] font-semibold">
                Dùng cho biên bản
                <Switch
                  checked={!!n.allowInMinutes}
                  onCheckedChange={() => {
                    toggleNoteInMinutes(meeting.id, n.id)
                    toast(
                      n.allowInMinutes
                        ? "Ghi chú cá nhân không được dùng cho biên bản"
                        : "Ghi chú cá nhân sẽ được dùng cho biên bản"
                    )
                  }}
                />
              </label>
            )}
          </li>
        ))}
      </ul>
      {notes.length === 0 && (
        <EmptyState
          title="Chưa có ghi chú"
          description={upcoming ? undefined : "Ghi chú được ghi trên màn ghi âm trong lúc họp."}
          className="py-8"
        />
      )}
      <p className="border-t px-4.5 py-3 text-xs text-muted-foreground">
        Ghi chú cá nhân chỉ chủ sở hữu thấy, và chỉ vào biên bản chung khi chủ sở hữu bật “Dùng cho biên bản”.
      </p>
    </Panel>
  )
}
