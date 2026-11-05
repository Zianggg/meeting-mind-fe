"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { EyeOff, Upload } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"

import { ThreadSwitcher } from "@/components/knowledge/knowledge-threads"
import { DocumentUploadDialog } from "@/components/knowledge/meeting-documents"
import { useWorkspace } from "@/components/providers/workspace-store"
import { PageHeader, Toolbar } from "@/components/shared/page-header"
import { Panel, PanelHeader } from "@/components/shared/panel"
import { ProjectTag } from "@/components/shared/labels"
import { ProjectPicker, inSelection } from "@/components/shared/project-picker"
import { Badge, type BadgeVariant } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ApiError, getSession } from "@/lib/api/client"
import * as live from "@/lib/api/live"
import { INSUFFICIENT, cannedAnswers, notebook } from "@/lib/data/knowledge"
import { shortDate } from "@/lib/format"
import { matchesSearch, normalizeSearch } from "@/lib/text"

type EntryType = "Transcript" | "Biên bản" | "Quyết định" | "Công việc" | "Ghi chú" | "Tài liệu"

/** Một hàng notebook, chung cho dữ liệu mẫu và nguồn đã lập chỉ mục ở backend. */
type Entry = {
  id: string
  title: string
  /** Tên cuộc họp khi tiêu đề nguồn khác tên cuộc họp. */
  subtitle?: string
  type: EntryType
  projectId: string | null
  date: string
  href: string
}

type ShownCitation = { n: number; label: string; href: string; at?: string; kind?: string; quote?: string }

type Message =
  | { role: "user"; text: string }
  | {
      role: "assistant"
      text: string
      list?: string[]
      citations: ShownCitation[]
      insufficient?: boolean
      /** Core đã che: câu trả lời trích từ cuộc họp mình không còn quyền xem. */
      redacted?: boolean
    }

const typeTone: Record<EntryType, BadgeVariant> = {
  Transcript: "info",
  "Biên bản": "ok",
  "Quyết định": "ai",
  "Công việc": "warn",
  "Ghi chú": "info",
  "Tài liệu": "default",
}

const DEMO_TYPES: EntryType[] = ["Biên bản", "Ghi chú", "Tài liệu"]
const LIVE_TYPES: EntryType[] = ["Transcript", "Biên bản", "Quyết định", "Công việc", "Tài liệu"]

const sourceLabel: Record<live.KnowledgeSourceType, EntryType> = {
  transcript: "Transcript",
  minutes: "Biên bản",
  decision: "Quyết định",
  action_item: "Công việc",
  document: "Tài liệu",
}

/** Mở đúng tab chứa nguồn: quyết định và công việc nằm ở tab Task, tài liệu ở Thông tin. */
const sourceTab: Record<live.KnowledgeSourceType, string> = {
  transcript: "transcript",
  minutes: "minutes",
  decision: "tasks",
  action_item: "tasks",
  document: "overview",
}

/** Câu gợi ý dùng được với mọi workspace, khác bộ câu hỏi mẫu của bản demo. */
const LIVE_SUGGESTIONS = [
  "Nhóm đã chốt những quyết định nào?",
  "Ai đang phụ trách việc gì, hạn khi nào?",
  "Còn vấn đề nào chưa chốt?",
]

/**
 * Hội thoại mở gần nhất, theo workspace (và người dùng, vì máy dùng chung):
 * tải lại trang thì mở lại đúng hội thoại đó.
 */
const THREAD_KEY = "mm_knowledge_thread"

const threadKey = () => {
  const session = getSession()
  return `${THREAD_KEY}:${session?.workspaceId ?? ""}:${session?.userId ?? ""}`
}

function rememberedThread() {
  try {
    return localStorage.getItem(threadKey())
  } catch {
    return null
  }
}

function rememberThread(id: string | null) {
  try {
    if (id) localStorage.setItem(threadKey(), id)
    else localStorage.removeItem(threadKey())
  } catch {
    // Trình duyệt chặn lưu trữ: chỉ mất phần nhớ hội thoại, hỏi đáp vẫn chạy.
  }
}

const pad = (n: number) => String(n).padStart(2, "0")

/** `mm:ss`, quá một giờ thì `h:mm:ss`. */
function clock(ms?: number) {
  if (ms == null) return undefined
  const s = Math.floor(ms / 1000)
  const h = Math.floor(s / 3600)
  const mmss = `${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`
  return h ? `${h}:${mmss}` : mmss
}

/** ISO → `YYYY-MM-DD` theo giờ máy, để dùng chung `shortDate`. */
function localDay(iso?: string) {
  if (!iso) return ""
  const d = new Date(iso)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const errorText = (err: unknown) =>
  err instanceof ApiError && err.status === 503
    ? "Dịch vụ hỏi đáp chưa sẵn sàng"
    : err instanceof Error
      ? err.message
      : String(err)

const toCitation = (c: live.KnowledgeCitation): ShownCitation => ({
  n: c.n,
  label: c.meetingTitle,
  href: `/meetings/${c.meetingId}?tab=${sourceTab[c.sourceType] ?? "transcript"}`,
  at: clock(c.startMs),
  kind: sourceLabel[c.sourceType] ?? c.sourceType,
  quote: c.speaker ? `${c.speaker}: “${c.quote}”` : c.quote,
})

/** Câu trả lời vừa hỏi và tin đọc lại từ hội thoại cũ hiện giống nhau. */
function toAnswer(a: {
  text: string
  list?: string[]
  insufficient: boolean
  citations: live.KnowledgeCitation[]
  redacted?: boolean
}): Message {
  if (a.redacted) return { role: "assistant", text: a.text, citations: [], redacted: true }
  const citations = a.citations.map(toCitation)
  return a.insufficient || !a.text.trim()
    ? { role: "assistant", text: a.text.trim() || INSUFFICIENT, citations, insufficient: true }
    : { role: "assistant", text: a.text, list: a.list, citations }
}

const fromThread = (m: live.KnowledgeThreadMessage): Message =>
  m.role === "user"
    ? { role: "user", text: m.content }
    : toAnswer({ text: m.content, list: m.list, insufficient: m.insufficient, citations: m.citations ?? [], redacted: m.redacted })

/** `**chữ**` → in đậm; `[n]` → số trích nguồn. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*|\[\d+\])/).map((part, i) =>
        part.startsWith("**") ? (
          <b key={i}>{part.slice(2, -2)}</b>
        ) : /^\[\d+\]$/.test(part) ? (
          <sup key={i} className="font-mono text-[10.5px] font-medium text-primary-text">
            {part}
          </sup>
        ) : (
          part
        )
      )}
    </>
  )
}

export function KnowledgeView({ initialQuery }: { initialQuery: string }) {
  const router = useRouter()
  const { access, meetings, isLive } = useWorkspace()
  const [query, setQuery] = useState(initialQuery)
  const [selected, setSelected] = useState<string[]>([])
  const [type, setType] = useState<EntryType | "">("")
  const [draft, setDraft] = useState("")
  const [messages, setMessages] = useState<Message[]>([])
  const [pending, setPending] = useState(false)
  const [uploading, setUploading] = useState(false)
  // Chế độ live: nguồn đã lập chỉ mục ở ai-service (Core lọc theo quyền). null = đang tải.
  const [sources, setSources] = useState<live.KnowledgeSource[] | null>(null)
  const [sourcesError, setSourcesError] = useState<string | null>(null)
  // Hội thoại lưu ở server. Trang chỉ render phía client sau khi nạp workspace
  // (WorkspaceProvider) nên đọc localStorage ngay lúc khởi tạo được.
  const [threads, setThreads] = useState<live.KnowledgeThreadSummary[] | null>(null)
  const [threadsError, setThreadsError] = useState<string | null>(null)
  const [threadId, setThreadId] = useState<string | null>(() => (isLive ? rememberedThread() : null))
  const [loadingThread, setLoadingThread] = useState(threadId !== null)
  // Hội thoại đang mở, đọc trong callback để bỏ kết quả về muộn của hội thoại đã rời.
  const activeRef = useRef(threadId)
  const endRef = useRef<HTMLDivElement>(null)

  const fetchSources = useCallback(
    () =>
      live.loadKnowledgeSources().then(
        (list) => {
          setSources(list)
          setSourcesError(null)
        },
        (err) => {
          setSources([])
          setSourcesError(errorText(err))
        }
      ),
    []
  )

  useEffect(() => {
    if (isLive) void fetchSources()
  }, [isLive, fetchSources])

  const fetchThreads = useCallback(
    () =>
      live.listKnowledgeThreads().then(
        (list) => {
          setThreads(list)
          setThreadsError(null)
        },
        (err) => {
          setThreads((t) => t ?? [])
          setThreadsError(errorText(err))
        }
      ),
    []
  )

  const selectThread = (id: string | null) => {
    activeRef.current = id
    setThreadId(id)
    rememberThread(id)
  }

  /** `quiet`: tự mở lại hội thoại đã nhớ — mất rồi thì lặng lẽ bắt đầu mới, khỏi báo lỗi. */
  const loadThread = useCallback(
    (id: string, quiet = false) =>
      live.getKnowledgeThread(id).then(
        (thread) => {
          if (activeRef.current !== id) return
          setMessages(thread.messages.map(fromThread))
          setLoadingThread(false)
        },
        (err) => {
          if (activeRef.current !== id) return
          setLoadingThread(false)
          if (err instanceof ApiError && err.status === 404) {
            // Đã xoá ở tab khác hoặc không còn thuộc mình: quay về hội thoại mới.
            activeRef.current = null
            setThreadId(null)
            rememberThread(null)
            setMessages([])
            if (!quiet) toast.error("Cuộc trò chuyện không còn", { description: "Bắt đầu cuộc trò chuyện mới." })
          } else {
            toast.error("Không mở được cuộc trò chuyện", { description: errorText(err) })
          }
        }
      ),
    []
  )

  useEffect(() => {
    if (!isLive) return
    void fetchThreads()
    if (activeRef.current) void loadThread(activeRef.current, true)
  }, [isLive, fetchThreads, loadThread])

  const openThread = (id: string) => {
    selectThread(id)
    setMessages([])
    setLoadingThread(true)
    void loadThread(id)
  }

  const newThread = () => {
    selectThread(null)
    setMessages([])
    setLoadingThread(false)
  }

  const renameThread = (id: string, title: string) => {
    // Đổi ngay trên danh sách, lỗi thì nạp lại tên thật từ server.
    setThreads((list) => list?.map((t) => (t.threadId === id ? { ...t, title } : t)) ?? list)
    live.renameKnowledgeThread(id, title).catch((err) => {
      toast.error("Đổi tên không thành công", { description: errorText(err) })
      void fetchThreads()
    })
  }

  const deleteThread = (id: string) => {
    live
      .deleteKnowledgeThread(id)
      .then(() => {
        setThreads((list) => list?.filter((t) => t.threadId !== id) ?? list)
        if (activeRef.current === id) newThread()
        toast.success("Đã xóa cuộc trò chuyện")
      })
      .catch((err) => toast.error("Xóa không thành công", { description: errorText(err) }))
  }

  const canSee = (meetingId: string) => {
    const m = meetings.find((x) => x.id === meetingId)
    return !!m && access.canViewMeeting(m)
  }

  // Lọc quyền trước khi truy xuất: mục và nguồn ngoài quyền không bao giờ được dùng (§6.12).
  // Chế độ live thì Core đã lọc ở server.
  const allEntries: Entry[] = isLive
    ? (sources ?? [])
        .map((s) => ({
          id: `${s.sourceType}:${s.sourceId}`,
          title: s.title || s.meetingTitle,
          subtitle: s.title && s.title !== s.meetingTitle ? s.meetingTitle : undefined,
          type: sourceLabel[s.sourceType] ?? "Tài liệu",
          projectId: s.projectId,
          date: localDay(s.meetingDate ?? s.indexedAt),
          href: `/meetings/${s.meetingId}?tab=${sourceTab[s.sourceType] ?? "overview"}`,
        }))
        .sort((a, b) => b.date.localeCompare(a.date))
    : notebook
        .filter((n) => canSee(n.meetingId))
        .map((n) => ({ ...n, href: `/meetings/${n.meetingId}` }))
  const entries = allEntries.filter(
    (n) =>
      inSelection(selected, n.projectId) && (!type || n.type === type) && matchesSearch(query, n.title, n.subtitle ?? "")
  )

  // Cuộc họp gắn được tài liệu: quyền thật do backend xét (ngang sửa biên bản).
  const uploadTargets = isLive ? meetings.filter((m) => m.serverChecked && access.canEditTranscript(m)) : []

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" })
  }, [messages.length, pending])

  const askDemo = (question: string) => {
    const needle = normalizeSearch(question)
    const hit =
      cannedAnswers.find((a) => normalizeSearch(a.question) === needle) ??
      cannedAnswers.find((a) => {
        const words = normalizeSearch(a.question)
          .split(/\s+/)
          .filter((w) => w.length > 3)
        return words.filter((w) => needle.includes(w)).length >= 2
      })
    const citations = hit?.citations.filter((c) => canSee(c.meetingId)) ?? []
    const answer: Message =
      hit && hit.answer && citations.length
        ? {
            role: "assistant",
            text: hit.answer,
            list: hit.list,
            citations: citations.map((c, j) => ({
              n: j + 1,
              label: c.label,
              at: c.at,
              href: `/meetings/${c.meetingId}?tab=transcript`,
            })),
          }
        : { role: "assistant", text: INSUFFICIENT, citations: [], insufficient: true }
    setMessages((m) => [...m, { role: "user", text: question }, answer])
  }

  const ask = (question: string) => {
    if (!isLive) return askDemo(question)
    if (pending || loadingThread) return
    const asked: Message = { role: "user", text: question }
    const thread = threadId
    setMessages((m) => [...m, asked])
    setPending(true)
    live
      .askKnowledge(question, thread)
      .then((res) => {
        // Câu hỏi đầu tiên: server vừa tạo hội thoại, từ giờ hỏi tiếp vào đó.
        if (res.threadId && res.threadId !== thread) selectThread(res.threadId)
        setMessages((m) => [
          ...m,
          toAnswer({ text: res.answer, list: res.list, insufficient: res.insufficient, citations: res.citations }),
        ])
        void fetchThreads()
      })
      .catch((err) => {
        // Bỏ câu hỏi chưa có trả lời và trả lại ô nhập để hỏi lại.
        setMessages((m) => m.filter((x) => x !== asked))
        setDraft((d) => d || question)
        if (err instanceof ApiError && err.status === 404 && thread) {
          newThread()
          void fetchThreads()
          toast.error("Cuộc trò chuyện không còn", { description: "Hỏi lại để bắt đầu cuộc trò chuyện mới." })
          return
        }
        toast.error(err instanceof ApiError && err.status === 503 ? "Dịch vụ hỏi đáp chưa sẵn sàng" : "Không hỏi được", {
          description: err instanceof ApiError && err.status === 503 ? "Thử lại sau ít phút." : errorText(err),
        })
      })
      .finally(() => setPending(false))
  }

  const suggestions = isLive ? LIVE_SUGGESTIONS : cannedAnswers.map((a) => a.question)

  return (
    <>
      <PageHeader title="Tri thức" />
      <div className="grid items-start gap-4.5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Panel>
          <PanelHeader title="Notebook" count={entries.length}>
            {uploadTargets.length > 0 && (
              <Button variant="soft" size="sm" onClick={() => setUploading(true)}>
                <Upload /> Tải tài liệu
              </Button>
            )}
          </PanelHeader>
          <Toolbar className="mt-3 mb-0 px-4">
            <Input
              className="max-w-60"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm trong notebook…"
              aria-label="Tìm trong notebook"
            />
            <ProjectPicker options={access.visibleProjectIds} value={selected} onChange={setSelected} />
            <NativeSelect value={type} onChange={(e) => setType(e.target.value as EntryType | "")} aria-label="Loại">
              <option value="">Mọi loại</option>
              {(isLive ? LIVE_TYPES : DEMO_TYPES).map((t) => (
                <option key={t}>{t}</option>
              ))}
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
                <TableRow key={n.id} className="cursor-pointer" onClick={() => router.push(n.href)}>
                  <TableCell className="min-w-50 whitespace-normal">
                    <div className="font-semibold">{n.title}</div>
                    {n.subtitle && <div className="text-[12px] text-muted-foreground">{n.subtitle}</div>}
                  </TableCell>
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
                  <TableCell colSpan={4} className="py-6 text-center whitespace-normal text-muted-foreground">
                    {isLive && sources === null ? (
                      "Đang tải nguồn…"
                    ) : isLive && sourcesError ? (
                      <span className="inline-flex flex-wrap items-center justify-center gap-2">
                        Chưa tải được nguồn: {sourcesError}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSources(null)
                            void fetchSources()
                          }}
                        >
                          Thử lại
                        </Button>
                      </span>
                    ) : isLive && allEntries.length === 0 ? (
                      "Chưa có nguồn nào được lập chỉ mục"
                    ) : (
                      "Không có mục phù hợp"
                    )}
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
          {isLive && (
            <ThreadSwitcher
              threads={threads}
              error={threadsError}
              activeId={threadId}
              disabled={pending}
              canStartNew={threadId !== null || messages.length > 0}
              onOpen={openThread}
              onNew={newThread}
              onRename={renameThread}
              onDelete={deleteThread}
              onRetry={() => {
                setThreads(null)
                void fetchThreads()
              }}
            />
          )}
          <div className="flex max-h-[60vh] min-h-70 flex-col gap-3.5 overflow-y-auto p-4.5" aria-live="polite">
            {loadingThread && <p className="text-[13px] text-muted-foreground">Đang tải cuộc trò chuyện…</p>}
            {messages.length === 0 && !loadingThread && (
              <p className="text-[13px] text-muted-foreground">
                Hỏi về quyết định, task, ai nói gì. Câu trả lời chỉ dựa trên các cuộc họp bạn có quyền xem và luôn kèm nguồn.
              </p>
            )}
            {messages.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className="max-w-[88%] self-end rounded-[16px_16px_4px_16px] bg-primary px-3.5 py-2.5 text-primary-foreground">
                  {m.text}
                </div>
              ) : m.redacted ? (
                <div
                  key={i}
                  className="flex max-w-[88%] items-start gap-2 rounded-[16px_16px_16px_4px] border border-dashed bg-muted/60 px-3.75 py-3 text-[13px] text-muted-foreground"
                >
                  <EyeOff className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                  {m.text}
                </div>
              ) : (
                <div
                  key={i}
                  className={cn(
                    "max-w-[88%] rounded-[16px_16px_16px_4px] bg-muted px-3.75 py-3 whitespace-pre-line",
                    m.insufficient && "text-muted-foreground"
                  )}
                >
                  <Rich text={m.text} />
                  {m.list && (
                    <ol className="my-1.5 list-decimal pl-4.5 whitespace-normal">
                      {m.list.map((li, j) => (
                        <li key={j}>
                          <Rich text={li} />
                        </li>
                      ))}
                    </ol>
                  )}
                  {m.citations.length > 0 && (
                    <div className="mt-2.5 flex flex-col gap-1.5 whitespace-normal">
                      {m.citations.map((c, j) => (
                        <Link
                          key={j}
                          href={c.href}
                          title={c.quote}
                          className="flex flex-col gap-0.5 rounded-lg border bg-card px-2.5 py-1.75 text-[12.5px] hover:border-primary-pastel"
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <b className="font-mono font-medium text-primary-text">[{c.n}]</b>
                            <span className="min-w-0 truncate">
                              {c.label}
                              {c.at && ` · ${c.at}`}
                              {c.kind && ` · ${c.kind}`}
                            </span>
                          </span>
                          {c.quote && <span className="line-clamp-2 text-[12px] text-muted-foreground">{c.quote}</span>}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )
            )}
            {pending && (
              <div
                role="status"
                className="flex max-w-[88%] items-center gap-2.5 rounded-[16px_16px_16px_4px] bg-muted px-3.75 py-3 text-[13px] text-muted-foreground"
              >
                <span className="flex gap-1" aria-hidden>
                  {[0, 1, 2].map((d) => (
                    <i
                      key={d}
                      className="size-1.5 animate-bounce rounded-full bg-current"
                      style={{ animationDelay: `${d * 150}ms` }}
                    />
                  ))}
                </span>
                Đang tìm trong các cuộc họp…
              </div>
            )}
            <div ref={endRef} />
          </div>
          <div className="flex flex-wrap gap-1.5 px-4 pb-3">
            {suggestions.map((q) => (
              <button
                key={q}
                type="button"
                disabled={pending || loadingThread}
                onClick={() => ask(q)}
                className="h-8 rounded-full border bg-card px-3.25 text-[13px] font-medium text-muted-foreground hover:border-primary-pastel hover:text-primary-text disabled:opacity-55"
              >
                {q}
              </button>
            ))}
          </div>
          <form
            className="flex gap-2 border-t px-4 py-3"
            onSubmit={(e) => {
              e.preventDefault()
              if (!draft.trim() || pending || loadingThread) return
              ask(draft.trim())
              setDraft("")
            }}
          >
            <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Hỏi về quyết định, task, ai nói gì…" aria-label="Câu hỏi" />
            <Button type="submit" disabled={pending || loadingThread}>
              Hỏi
            </Button>
          </form>
        </Panel>
      </div>
      {uploading && (
        <DocumentUploadDialog
          meetings={uploadTargets}
          onClose={() => setUploading(false)}
          onUploaded={() => {
            // AI đọc tài liệu bất đồng bộ: nạp lại ngay rồi thêm một lần sau vài giây.
            void fetchSources()
            setTimeout(() => void fetchSources(), 8000)
          }}
        />
      )}
    </>
  )
}
