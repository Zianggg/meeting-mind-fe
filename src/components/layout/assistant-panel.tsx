"use client"

import { useEffect, useRef } from "react"
import { RotateCcw, SendHorizontal, X } from "lucide-react"
import { cn } from "cn"

import { Button } from "@/components/ui/button"

/**
 * Khung chat của trợ lý hướng dẫn. Tách khỏi assistant-bot.tsx để nạp theo yêu
 * cầu (next/dynamic): chỉ tải khi người dùng bấm bot lần đầu. Hội thoại do
 * AssistantBot giữ nên đóng khung (gỡ component này) vẫn không mất.
 */

export type Turn = { role: "user" | "assistant"; content: string }

const SUGGESTIONS = [
  "Họp xong sao chưa thấy task?",
  "Làm sao mời bot vào Google Meet?",
  "Gắn tên cho người nói thế nào?",
  "Ai được duyệt biên bản?",
]

const GREETING =
  "Chào bạn! Mình là trợ lý của MeetingMind. Hỏi mình cách dùng các chức năng trong web nhé: ghi âm, mời bot, duyệt task, biên bản…"

export function AssistantPanel({
  turns,
  busy,
  loggedIn,
  draft,
  onDraftChange,
  onSubmit,
  onReset,
  onClose,
}: {
  turns: Turn[]
  busy: boolean
  loggedIn: boolean
  draft: string
  onDraftChange: (draft: string) => void
  onSubmit: (text: string) => void
  onReset: () => void
  onClose: () => void
}) {
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // Khung chỉ gắn khi đang mở: Esc để đóng.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])

  // Mở khung và trả lời xong thì đưa con trỏ về ô nhập.
  useEffect(() => {
    inputRef.current?.focus()
  }, [busy])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [turns])

  return (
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
            onClick={onReset}
            disabled={busy}
            aria-label="Bắt đầu cuộc trò chuyện mới"
            title="Trò chuyện mới"
          >
            <RotateCcw />
          </Button>
        )}
        <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Đóng trợ lý" title="Đóng">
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
                onClick={() => onSubmit(s)}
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
          onSubmit(draft)
        }}
      >
        <textarea
          ref={inputRef}
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              onSubmit(draft)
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
