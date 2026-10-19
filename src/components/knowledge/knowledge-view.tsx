"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { cn } from "cn"

import { useWorkspace } from "@/components/providers/workspace-store"
import { PageHeader, Toolbar } from "@/components/shared/page-header"
import { Panel, PanelHeader } from "@/components/shared/panel"
import { ProjectTag } from "@/components/shared/labels"
import { ProjectPicker, inSelection } from "@/components/shared/project-picker"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { INSUFFICIENT, cannedAnswers, notebook, type Citation, type NotebookEntry } from "@/lib/data/knowledge"
import { shortDate } from "@/lib/format"
import { matchesSearch, normalizeSearch } from "@/lib/text"

type Message =
  | { role: "user"; text: string }
  | { role: "assistant"; text: string; list?: string[]; citations: Citation[]; insufficient?: boolean }

const typeTone = { "Biên bản": "ok", "Ghi chú": "info", "Tài liệu": "default" } as const

/** `**chữ**` → in đậm. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/).map((part, i) =>
        part.startsWith("**") ? <b key={i}>{part.slice(2, -2)}</b> : part
      )}
    </>
  )
}

export function KnowledgeView({ initialQuery }: { initialQuery: string }) {
  const router = useRouter()
  const { access, meetings } = useWorkspace()
  const [query, setQuery] = useState(initialQuery)
  const [selected, setSelected] = useState<string[]>([])
  const [type, setType] = useState<NotebookEntry["type"] | "">("")
  const [draft, setDraft] = useState("")
  const [messages, setMessages] = useState<Message[]>([])
  const endRef = useRef<HTMLDivElement>(null)

  const canSee = (meetingId: string) => {
    const m = meetings.find((x) => x.id === meetingId)
    return !!m && access.canViewMeeting(m)
  }

  // Lọc quyền trước khi truy xuất: mục và nguồn ngoài quyền không bao giờ được dùng (§6.12).
  const entries = notebook.filter(
    (n) => canSee(n.meetingId) && inSelection(selected, n.projectId) && (!type || n.type === type) && matchesSearch(query, n.title)
  )

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" })
  }, [messages.length])

  const ask = (question: string) => {
    const needle = normalizeSearch(question)
    const hit = cannedAnswers.find((a) => normalizeSearch(a.question) === needle) ??
      cannedAnswers.find((a) => {
        const words = normalizeSearch(a.question).split(/\s+/).filter((w) => w.length > 3)
        return words.filter((w) => needle.includes(w)).length >= 2
      })
    const citations = hit?.citations.filter((c) => canSee(c.meetingId)) ?? []
    const answer: Message =
      hit && hit.answer && citations.length
        ? { role: "assistant", text: hit.answer, list: hit.list, citations }
        : { role: "assistant", text: INSUFFICIENT, citations: [], insufficient: true }
    setMessages((m) => [...m, { role: "user", text: question }, answer])
  }

  return (
    <>
      <PageHeader title="Tri thức" />
      <div className="grid items-start gap-4.5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Panel>
          <PanelHeader title="Notebook" count={entries.length} />
          <Toolbar className="mt-3 mb-0 px-4">
            <Input
              className="max-w-60"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm trong notebook…"
              aria-label="Tìm trong notebook"
            />
            <ProjectPicker options={access.visibleProjectIds} value={selected} onChange={setSelected} />
            <NativeSelect value={type} onChange={(e) => setType(e.target.value as NotebookEntry["type"] | "")} aria-label="Loại">
              <option value="">Mọi loại</option>
              <option>Biên bản</option>
              <option>Ghi chú</option>
              <option>Tài liệu</option>
            </NativeSelect>
          </Toolbar>
          <Table className="mt-3">
            <TableHeader>
              <TableRow>
                <TableHead>Tiêu đề</TableHead>
                <TableHead>Loại</TableHead>
                <TableHead>Dự án</TableHead>
                <TableHead>Ngày</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((n) => (
                <TableRow key={n.id} className="cursor-pointer" onClick={() => router.push(`/meetings/${n.meetingId}`)}>
                  <TableCell className="min-w-50 font-semibold whitespace-normal">{n.title}</TableCell>
                  <TableCell>
                    <Badge variant={typeTone[n.type]}>{n.type}</Badge>
                  </TableCell>
                  <TableCell>
                    <ProjectTag projectId={n.projectId} />
                  </TableCell>
                  <TableCell className="font-mono">{shortDate(n.date)}</TableCell>
                </TableRow>
              ))}
              {entries.length === 0 && (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={4} className="py-6 text-center text-muted-foreground">
                    Không có mục phù hợp
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Panel>

        <Panel className="flex flex-col">
          <PanelHeader title="Hỏi đáp AI">
            <Badge variant="info">Có trích nguồn</Badge>
          </PanelHeader>
          <div className="flex max-h-[60vh] min-h-70 flex-col gap-3.5 overflow-y-auto p-4.5" aria-live="polite">
            {messages.length === 0 && (
              <p className="text-[13px] text-muted-foreground">
                Hỏi về quyết định, task, ai nói gì. Câu trả lời chỉ dựa trên các cuộc họp bạn có quyền xem và luôn kèm nguồn.
              </p>
            )}
            {messages.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className="max-w-[88%] self-end rounded-[16px_16px_4px_16px] bg-primary px-3.5 py-2.5 text-primary-foreground">
                  {m.text}
                </div>
              ) : (
                <div key={i} className={cn("max-w-[88%] rounded-[16px_16px_16px_4px] bg-muted px-3.75 py-3", m.insufficient && "text-muted-foreground")}>
                  <Rich text={m.text} />
                  {m.list && (
                    <ol className="my-1.5 list-decimal pl-4.5">
                      {m.list.map((li) => (
                        <li key={li}>{li}</li>
                      ))}
                    </ol>
                  )}
                  {m.citations.length > 0 && (
                    <div className="mt-2.5 flex flex-col gap-1.5">
                      {m.citations.map((c, j) => (
                        <Link
                          key={j}
                          href={`/meetings/${c.meetingId}?tab=transcript`}
                          className="flex items-center gap-2 rounded-lg border bg-card px-2.5 py-1.75 text-[12.5px] hover:border-primary-pastel"
                        >
                          <b className="font-mono font-medium text-primary-text">[{j + 1}]</b>
                          {c.label}
                          {c.at && ` · ${c.at}`}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )
            )}
            <div ref={endRef} />
          </div>
          <div className="flex flex-wrap gap-1.5 px-4 pb-3">
            {cannedAnswers.map((a) => (
              <button
                key={a.question}
                type="button"
                onClick={() => ask(a.question)}
                className="h-8 rounded-full border bg-card px-3.25 text-[13px] font-medium text-muted-foreground hover:border-primary-pastel hover:text-primary-text"
              >
                {a.question}
              </button>
            ))}
          </div>
          <form
            className="flex gap-2 border-t px-4 py-3"
            onSubmit={(e) => {
              e.preventDefault()
              if (!draft.trim()) return
              ask(draft.trim())
              setDraft("")
            }}
          >
            <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Hỏi về quyết định, task, ai nói gì…" aria-label="Câu hỏi" />
            <Button type="submit">Hỏi</Button>
          </form>
        </Panel>
      </div>
    </>
  )
}
