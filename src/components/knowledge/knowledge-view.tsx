"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { EyeOff, Upload } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"

import { ThreadSwitcher } from "@/components/knowledge/knowledge-threads"
import { DocumentUploadDialog } from "@/components/knowledge/meeting-documents"
import type { PreviewDoc } from "@/components/knowledge/document-preview"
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
import { shortDate } from "@/lib/format"
import { matchesSearch } from "@/lib/text"

// Chỉ tải khi mở xem trước (kèm mammoth cho .docx).
const DocumentPreview = dynamic(
  () => import("@/components/knowledge/document-preview").then((m) => m.DocumentPreview),
  { ssr: false }
)

const INSUFFICIENT = "Chưa đủ thông tin trong các cuộc họp bạn có quyền xem."

type EntryType = "Transcript" | "Biên bản" | "Quyết định" | "Công việc" | "Ghi chú" | "Tài liệu"

/** Một hàng notebook: một nguồn đã lập chỉ mục ở backend. */
type Entry = {
  id: string
  title: string
  /** Tên cuộc họp khi tiêu đề nguồn khác tên cuộc họp. */
  subtitle?: string
  type: EntryType
  projectId: string | null
  date: string
  href: string
  /** Nguồn là tài liệu tải lên: bấm thì xem trước thay vì mở cuộc họp. */
  doc?: PreviewDoc
}

type ShownCitation = {
  n: number
  label: string
  href: string
  at?: string
  kind?: string
  quote?: string
  doc?: PreviewDoc
}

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

const TYPES: EntryType[] = ["Transcript", "Biên bản", "Quyết định", "Công việc", "Tài liệu"]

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

/** Câu gợi ý dùng được với mọi workspace. */
const SUGGESTIONS = [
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
  doc: c.sourceType === "document" ? { id: c.sourceId, name: c.meetingTitle, meetingId: c.meetingId } : undefined,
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
  const { access, meetings } = useWorkspace()
  const [query, setQuery] = useState(initialQuery)
  const [selected, setSelected] = useState<string[]>([])
  const [type, setType] = useState<EntryType | "">("")
  const [draft, setDraft] = useState("")
  const [messages, setMessages] = useState<Message[]>([])
  const [pending, setPending] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [preview, setPreview] = useState<PreviewDoc | null>(null)
  // Nguồn đã lập chỉ mục ở ai-service (Core lọc theo quyền). null = đang tải.
  const [sources, setSources] = useState<live.KnowledgeSource[] | null>(null)
  const [sourcesError, setSourcesError] = useState<string | null>(null)
  // Hội thoại lưu ở server. Trang chỉ render phía client sau khi nạp workspace
  // (WorkspaceProvider) nên đọc localStorage ngay lúc khởi tạo được.
  const [threads, setThreads] = useState<live.KnowledgeThreadSummary[] | null>(null)
  const [threadsError, setThreadsError] = useState<string | null>(null)
  const [threadId, setThreadId] = useState<string | null>(() => rememberedThread())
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
    void fetchSources()
  }, [fetchSources])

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
    void fetchThreads()
    if (activeRef.current) void loadThread(activeRef.current, true)
  }, [fetchThreads, loadThread])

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

  // Core đã lọc nguồn theo quyền ở server: nguồn ngoài quyền không bao giờ tới đây (§6.12).
  const allEntries: Entry[] = (sources ?? [])
        .map((s) => ({
          id: `${s.sourceType}:${s.sourceId}`,
          title: s.title || s.meetingTitle,
          subtitle: s.title && s.title !== s.meetingTitle ? s.meetingTitle : undefined,
          type: sourceLabel[s.sourceType] ?? "Tài liệu",
          projectId: s.projectId,
          date: localDay(s.meetingDate ?? s.indexedAt),
          href: `/meetings/${s.meetingId}?tab=${sourceTab[s.sourceType] ?? "overview"}`,
          doc:
            s.sourceType === "document"
              ? { id: s.sourceId, name: s.title || s.meetingTitle, meetingId: s.meetingId }
              : undefined,
        }))
        .sort((a, b) => b.date.localeCompare(a.date))
  const entries = allEntries.filter(
    (n) =>
      inSelection(selected, n.projectId) && (!type || n.type === type) && matchesSearch(query, n.title, n.subtitle ?? "")
  )

  // Cuộc họp gắn được tài liệu: quyền thật do backend xét (ngang sửa biên bản).
  const uploadTargets = meetings.filter((m) => m.serverChecked && access.canEditTranscript(m))

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" })
  }, [messages.length, pending])

  const ask = (question: string) => {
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

  const suggestions = SUGGESTIONS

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
              {TYPES.map((t) => (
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
                <TableRow
                  key={n.id}
                  className="cursor-pointer"
                  title={n.doc ? "Xem trước tài liệu" : undefined}
                  onClick={() => (n.doc ? setPreview(n.doc) : router.push(n.href))}
                >
                  {/* Tên tệp dài không dấu cách (tai-lieu-hop-….md) phải tự xuống dòng, không đẩy bảng tràn ngang. */}
                  <TableCell className="w-[48%] min-w-44 whitespace-normal [overflow-wrap:anywhere]">
                    <div className="line-clamp-2 font-semibold">{n.title}</div>
                    {n.subtitle && <div className="line-clamp-2 text-[12px] text-muted-foreground">{n.subtitle}</div>}
                  </TableCell>
                  <TableCell>
                    <Badge variant={typeTone[n.type]}>{n.type}</Badge>
                  </TableCell>
                  <TableCell className="max-w-48 min-w-32 whitespace-normal">
                    <ProjectTag projectId={n.projectId} className="items-start whitespace-normal [&>i]:mt-1.25" />
                  </TableCell>
                  <TableCell className="font-mono">{shortDate(n.date)}</TableCell>
                </TableRow>
              ))}
              {entries.length === 0 && (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={4} className="py-6 text-center whitespace-normal text-muted-foreground">
                    {sources === null ? (
                      "Đang tải nguồn…"
                    ) : sourcesError ? (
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
                    ) : allEntries.length === 0 ? (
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
                      {m.citations.map((c, j) => {
                        const body = (
                          <>
                            <span className="flex min-w-0 items-center gap-2">
                              <b className="font-mono font-medium text-primary-text">[{c.n}]</b>
                              <span className="min-w-0 truncate">
                                {c.label}
                                {c.at && ` · ${c.at}`}
                                {c.kind && ` · ${c.kind}`}
                              </span>
                            </span>
                            {c.quote && <span className="line-clamp-2 text-[12px] text-muted-foreground">{c.quote}</span>}
                          </>
                        )
                        const cls =
                          "flex flex-col gap-0.5 rounded-lg border bg-card px-2.5 py-1.75 text-left text-[12.5px] hover:border-primary-pastel"
                        const doc = c.doc
                        // Trích từ tài liệu: mở xem trước ngay, tên tệp lấy từ notebook.
                        return doc ? (
                          <button
                            key={j}
                            type="button"
                            title={c.quote}
                            className={cls}
                            onClick={() =>
                              setPreview({
                                ...doc,
                                name: sources?.find((s) => s.sourceId === doc.id)?.title || doc.name,
                              })
                            }
                          >
                            {body}
                          </button>
                        ) : (
                          <Link key={j} href={c.href} title={c.quote} className={cls}>
                            {body}
                          </Link>
                        )
                      })}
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
      {preview && <DocumentPreview doc={preview} onClose={() => setPreview(null)} />}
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
