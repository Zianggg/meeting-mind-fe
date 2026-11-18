"use client"

import { useState } from "react"
import { MessageCircleQuestion } from "lucide-react"
import { cn } from "cn"

import { ClarificationAnswer } from "@/components/overlays/clarification-dialogs"
import { useUi } from "@/components/providers/ui-store"
import { useWorkspace } from "@/components/providers/workspace-store"
import { EmptyState } from "@/components/shared/empty-state"
import { ProjectTag } from "@/components/shared/labels"
import { PageHeader, Toolbar } from "@/components/shared/page-header"
import { Panel } from "@/components/shared/panel"
import { PERSONAL, ProjectPicker, inSelection } from "@/components/shared/project-picker"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { Clarification } from "@/lib/api/live"
import { ME, getPerson } from "@/lib/data/people"
import { matchesSearch } from "@/lib/text"

const pad = (n: number) => String(n).padStart(2, "0")

/** "dd/mm" */
const day = (iso: string | null) => {
  if (!iso) return ""
  const d = new Date(iso)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`
}

/** "HH:mm dd/mm/yy" */
const dateTime = (iso: string | null) => {
  if (!iso) return ""
  const d = new Date(iso)
  return `${pad(d.getHours())}:${pad(d.getMinutes())} ${day(iso)}/${String(d.getFullYear()).slice(2)}`
}

/**
 * Yêu cầu làm rõ đề xuất: việc mình được hỏi (trả lời ở đây) và câu mình đã
 * hỏi. Câu chưa trả lời của mình đứng đầu.
 */
export function ClarificationsView() {
  const { access, clarifications } = useWorkspace()
  const [query, setQuery] = useState("")
  const [selected, setSelected] = useState<string[]>([])

  const list = clarifications
    .filter((c) => inSelection(selected, c.projectId) && matchesSearch(query, c.task.title, c.question))
    .sort((a, b) => rank(a) - rank(b))

  return (
    <>
      <PageHeader title="Yêu cầu làm rõ" />
      <Toolbar>
        <Input className="max-w-65" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm task…" aria-label="Tìm task" />
        <ProjectPicker options={[...access.visibleProjectIds, PERSONAL]} value={selected} onChange={setSelected} />
      </Toolbar>
      {list.length ? (
        <div className="flex flex-col gap-3">
          {list.map((c) => (
            <ClarificationCard key={c.id} c={c} />
          ))}
        </div>
      ) : (
        <Panel>
          <EmptyState
            icon={MessageCircleQuestion}
            title="Chưa có yêu cầu làm rõ"
            description="Khi người duyệt cần bạn làm rõ một đề xuất từ cuộc họp (ai làm, hạn nào…), yêu cầu sẽ hiện ở đây."
          />
        </Panel>
      )}
    </>
  )
}

/** Chưa trả lời mà mình được hỏi → đứng đầu; rồi tới câu khác đang chờ; rồi đã trả lời. */
const rank = (c: Clarification) => (c.status === "pending" ? (c.recipientId === ME ? 0 : 1) : 2)

function ClarificationCard({ c }: { c: Clarification }) {
  const { openDialog } = useUi()
  const pending = c.status === "pending"
  const mine = c.recipientId === ME
  return (
    <Panel className={cn("flex flex-col gap-3 px-4.5 py-4", pending && mine && "ring-1 ring-warn/40")}>
      <div className="flex flex-wrap items-start gap-2.5">
        <div className="min-w-0 flex-1">
          <b className="text-[15px]">{c.task.title}</b>
          <p className="mt-1 text-[12.5px] text-muted-foreground">
            {c.meetingTitle}
            {c.meetingAt ? ` · ${day(c.meetingAt)}` : ""}
            <span className="ml-2">
              {getPerson(c.askedById).name} hỏi {mine ? "bạn" : getPerson(c.recipientId).name}
            </span>
          </p>
        </div>
        <Badge variant={pending ? "warn" : "ok"}>{pending ? "Chờ phản hồi" : "Đã phản hồi"}</Badge>
        <ProjectTag projectId={c.projectId} />
      </div>
      <div className="max-w-3xl rounded-xl bg-muted px-3.5 py-2.5 text-[13.5px]">
        <b className="block text-[13px]">Nội dung cần làm rõ</b>
        {c.question}
      </div>
      {pending ? (
        mine ? (
          <>
            <p className="text-[13px] text-muted-foreground">Đang chờ bạn phản hồi.</p>
            <div>
              <Button onClick={() => openDialog({ kind: "answer-clarification", clarificationId: c.id })}>Phản hồi yêu cầu</Button>
            </div>
          </>
        ) : (
          <p className="text-[13px] text-muted-foreground">Đang chờ {getPerson(c.recipientId).name} phản hồi.</p>
        )
      ) : (
        <div className="rounded-xl bg-ok-soft px-3.5 py-2.5 text-[13.5px] text-ok">
          <b className="block text-[13px]">
            {getPerson(c.recipientId).name} phản hồi · {dateTime(c.answeredAt)}
          </b>
          <ClarificationAnswer c={c} />
        </div>
      )}
    </Panel>
  )
}
