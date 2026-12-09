"use client"

import { useEffect, useRef, useState } from "react"
import { RotateCcw, SendHorizontal, X } from "lucide-react"
import { cn } from "cn"

import { MascotBot } from "@/components/layout/mascot-bot"
import { Button } from "@/components/ui/button"
import { api, getSession } from "@/lib/api/client"

/**
 * Trợ lý hướng dẫn sử dụng: bot linh vật ở góc phải là nút mở khung chat.
 * Câu hỏi gửi tới /assistant/chat (route phía máy chủ gọi Claude), chỉ trả lời
 * cách dùng MeetingMind. Hội thoại giữ trong bộ nhớ, chuyển trang vẫn còn.
 */

type Turn = { role: "user" | "assistant"; content: string }

const SUGGESTIONS = [
  "Họp xong sao chưa thấy task?",
  "Làm sao mời bot vào Google Meet?",
  "Gắn tên cho người nói thế nào?",
  "Ai được duyệt biên bản?",
]

const GREETING =
  "Chào bạn! Mình là trợ lý của MeetingMind. Hỏi mình cách dùng các chức năng trong web nhé: ghi âm, mời bot, duyệt task, biên bản…"

async function ask(messages: Turn[]): Promise<Response> {
  const send = () => {
    const session = getSession()
    const headers: Record<string, string> = { "Content-Type": "application/json" }
    if (session) {
      headers.Authorization = `Bearer ${session.accessToken}`
      if (session.workspaceId) headers["x-workspace-id"] = session.workspaceId
    }
    return fetch("/assistant/chat", { method: "POST", headers, body: JSON.stringify({ messages }) })
  }
  let res = await send()
  if (res.status === 401 && getSession()) {
    // Token hết hạn: gọi một API thường để client.ts tự đổi token, rồi hỏi lại.
    await api("/user/me").catch(() => null)
    res = await send()
  }
  return res
}

export function AssistantBot() {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [turns, setTurns] = useState<Turn[]>([])
  const [draft, setDraft] = useState("")
  const [loggedIn, setLoggedIn] = useState(true)
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (!open) return
    inputRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false)
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [turns, open])

  const toggle = () => {
    // Bản demo (không có phiên đăng nhập) không gọi được trợ lý: xét lại mỗi lần mở.
    if (!open) setLoggedIn(Boolean(getSession()))
    setOpen(!open)
  }

  async function submit(text: string) {
    const question = text.trim().slice(0, 1000)
    if (!question || busy) return
    const history: Turn[] = [...turns, { role: "user", content: question }]
    setTurns([...history, { role: "assistant", content: "" }])
    setDraft("")
    setBusy(true)
    const write = (content: string) =>
      setTurns((prev) => [...prev.slice(0, -1), { role: "assistant", content }])

    try {
      const res = await ask(history)
      if (!res.ok || !res.body) {
        const json = await res.json().catch(() => null)
        write(json?.message ?? "Trợ lý đang gặp sự cố, bạn thử lại sau ít phút nhé.")
        return
      }
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let answer = ""
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        answer += decoder.decode(value, { stream: true })
        write(answer)
      }
      if (!answer.trim()) write("Mình chưa trả lời được câu này, bạn hỏi lại cách khác nhé.")
    } catch {
      write("Không kết nối được tới trợ lý, bạn kiểm tra mạng rồi thử lại nhé.")
    } finally {
      setBusy(false)
      inputRef.current?.focus()
    }
  }

  return (
    <>
      {open && (
        <section
          id="assistant-panel"
          data-print="hide"
          aria-label="Trợ lý hướng dẫn MeetingMind"
          className="fixed right-3 bottom-22 z-40 sm:right-5 sm:bottom-30 flex h-[min(34rem,calc(100dvh-9rem))] w-[min(24rem,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-xl"
        >
          <header className="flex items-center gap-2 border-b px-4 py-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-semibold">Trợ lý MeetingMind</h2>
              <p className="text-xs text-muted-foreground">Hướng dẫn cách dùng web</p>
            </div>
            {turns.length > 0 && (
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setTurns([])}
                disabled={busy}
                aria-label="Bắt đầu cuộc trò chuyện mới"
                title="Trò chuyện mới"
              >
                <RotateCcw />
              </Button>
            )}
            <Button variant="ghost" size="icon-sm" onClick={() => setOpen(false)} aria-label="Đóng trợ lý" title="Đóng">
              <X />
            </Button>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-3 text-sm" aria-live="polite">
            <Bubble role="assistant">{GREETING}</Bubble>
            {!loggedIn ? (
              <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                Đăng nhập bằng tài khoản MeetingMind để hỏi trợ lý (bản demo không dùng được trợ lý).
              </p>
            ) : turns.length === 0 ? (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => submit(s)}
                    className="rounded-full border bg-primary-soft px-3 py-1 text-xs text-primary-text transition-colors hover:bg-primary-pastel"
                  >
                    {s}
                  </button>
                ))}
              </div>
            ) : (
              turns.map((t, i) => (
                <Bubble key={i} role={t.role}>
                  {t.content || <TypingDots />}
                </Bubble>
              ))
            )}
          </div>

          <form
            className="flex items-end gap-2 border-t p-3"
            onSubmit={(e) => {
              e.preventDefault()
              submit(draft)
            }}
          >
            <textarea
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  submit(draft)
                }
              }}
              rows={1}
              maxLength={1000}
              disabled={!loggedIn}
              placeholder="Hỏi cách dùng MeetingMind…"
              aria-label="Câu hỏi cho trợ lý"
              className="field-sizing-content max-h-28 min-h-9 flex-1 resize-none rounded-lg border border-input bg-card px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 dark:bg-input/30"
            />
            <Button type="submit" size="icon" disabled={!loggedIn || busy || !draft.trim()} aria-label="Gửi câu hỏi">
              <SendHorizontal />
            </Button>
          </form>
        </section>
      )}
      <MascotBot open={open} busy={busy} onToggle={toggle} />
    </>
  )
}

function Bubble({ role, children }: { role: Turn["role"]; children: React.ReactNode }) {
  return (
    <div className={cn("flex", role === "user" ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] rounded-2xl px-3 py-2 leading-relaxed whitespace-pre-wrap",
          role === "user" ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md bg-muted"
        )}
      >
        {children}
      </div>
    </div>
  )
}

function TypingDots() {
  return (
    <span className="inline-flex gap-1 py-1" aria-label="Đang trả lời">
      {[0, 150, 300].map((d) => (
        <span key={d} className="size-1.5 animate-bounce rounded-full bg-muted-foreground" style={{ animationDelay: `${d}ms` }} />
      ))}
    </span>
  )
}
