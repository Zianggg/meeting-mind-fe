"use client"

import { useRef, useState } from "react"
import { ChevronDown, MessagesSquare, Pencil, Plus, Trash2 } from "lucide-react"
import { cn } from "cn"

import { CountChip } from "@/components/shared/panel"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import type { KnowledgeThreadSummary } from "@/lib/api/live"

const pad = (n: number) => String(n).padStart(2, "0")

/** Chỉ gọi trong handler (lúc mở danh sách), không gọi khi render. */
const clockNow = () => Date.now()

/** "5 phút trước", "Hôm qua", quá một tuần thì ngày cụ thể. */
function timeAgo(iso: string, now: number) {
  const at = new Date(iso).getTime()
  if (!Number.isFinite(at)) return ""
  const min = Math.floor((now - at) / 60_000)
  if (min < 1) return "Vừa xong"
  if (min < 60) return `${min} phút trước`
  const hours = Math.floor(min / 60)
  if (hours < 24) return `${hours} giờ trước`
  const days = Math.floor(hours / 24)
  if (days === 1) return "Hôm qua"
  if (days < 7) return `${days} ngày trước`
  const d = new Date(at)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
}

/**
 * Thanh chọn hội thoại hỏi đáp: nút mở danh sách (đổi tên tại chỗ, xoá có xác
 * nhận) và nút mở hội thoại mới. Dạng danh sách thả xuống thay vì cột riêng để
 * khung hỏi đáp vẫn đủ rộng khi đứng cạnh notebook.
 */
export function ThreadSwitcher({
  threads,
  error,
  activeId,
  disabled,
  canStartNew,
  onOpen,
  onNew,
  onRename,
  onDelete,
  onRetry,
}: {
  /** null = đang tải. */
  threads: KnowledgeThreadSummary[] | null
  error: string | null
  activeId: string | null
  /** Đang chờ trả lời: đổi hội thoại lúc này thì câu trả lời rơi nhầm chỗ. */
  disabled: boolean
  canStartNew: boolean
  onOpen: (id: string) => void
  onNew: () => void
  onRename: (id: string, title: string) => void
  onDelete: (id: string) => void
  onRetry: () => void
}) {
  const [open, setOpen] = useState(false)
  // Mốc "bây giờ" chốt lúc mở danh sách: tính thời gian tương đối khi render là không thuần.
  const [now, setNow] = useState(0)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [confirming, setConfirming] = useState<string | null>(null)
  // Ô đổi tên đã xử lý xong (Enter lưu hoặc Esc huỷ): ô biến mất có thể kéo
  // theo một blur nữa, blur đó không được lưu lần hai hay lưu bản đã huỷ.
  const renameDone = useRef(false)

  const active = threads?.find((t) => t.threadId === activeId)
  const label = activeId ? (active?.title ?? "Cuộc trò chuyện") : "Cuộc trò chuyện mới"

  const toggle = (next: boolean) => {
    setOpen(next)
    if (next) setNow(clockNow())
    else {
      setRenaming(null)
      setConfirming(null)
    }
  }

  const startRename = (id: string) => {
    renameDone.current = false
    setConfirming(null)
    setRenaming(id)
  }

  const commitRename = (thread: KnowledgeThreadSummary, value: string) => {
    if (renameDone.current) return
    renameDone.current = true
    setRenaming(null)
    const title = value.trim()
    if (title && title !== thread.title) onRename(thread.threadId, title)
  }

  return (
    <div className="flex min-w-0 items-center gap-2 border-b px-4 py-2.5">
      <Popover open={open} onOpenChange={toggle}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            disabled={disabled}
            className="min-w-0 flex-1 justify-start"
            aria-label={`Cuộc trò chuyện: ${label}`}
          >
            <MessagesSquare />
            <span className="min-w-0 truncate">{label}</span>
            {threads && threads.length > 0 && <CountChip className="ml-auto">{threads.length}</CountChip>}
            <ChevronDown className={cn("size-3", !(threads && threads.length > 0) && "ml-auto")} />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-[min(360px,calc(100vw-32px))] gap-1 p-1.5"
          // Esc khi đang đổi tên chỉ huỷ đổi tên, không đóng cả danh sách.
          onEscapeKeyDown={(e) => {
            if (renaming || confirming) {
              e.preventDefault()
              renameDone.current = true
              setRenaming(null)
              setConfirming(null)
            }
          }}
        >
          <div className="px-2.5 pt-1.5 pb-1 text-[12px] font-semibold text-muted-foreground">Cuộc trò chuyện của bạn</div>
          <div className="flex max-h-80 flex-col gap-px overflow-y-auto">
            {threads?.map((t) => {
              const isActive = t.threadId === activeId
              if (renaming === t.threadId) {
                return (
                  <div key={t.threadId} className="px-1.5 py-1">
                    <Input
                      autoFocus
                      defaultValue={t.title}
                      maxLength={200}
                      aria-label="Tên cuộc trò chuyện"
                      onFocus={(e) => e.currentTarget.select()}
                      onBlur={(e) => commitRename(t, e.currentTarget.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault()
                          commitRename(t, e.currentTarget.value)
                        }
                      }}
                    />
                  </div>
                )
              }
              if (confirming === t.threadId) {
                return (
                  <div key={t.threadId} className="flex items-center gap-2 rounded-md bg-bad-soft/60 px-2.5 py-2">
                    <span className="min-w-0 flex-1 truncate text-[13px]">
                      Xóa “<b className="font-semibold">{t.title}</b>”?
                    </span>
                    <Button
                      variant="danger"
                      size="xs"
                      onClick={() => {
                        setConfirming(null)
                        onDelete(t.threadId)
                      }}
                    >
                      Xóa
                    </Button>
                    <Button variant="ghost" size="xs" onClick={() => setConfirming(null)}>
                      Hủy
                    </Button>
                  </div>
                )
              }
              return (
                <div
                  key={t.threadId}
                  className={cn(
                    "group flex min-w-0 items-center gap-1 rounded-md pr-1 hover:bg-muted",
                    isActive && "bg-primary-soft hover:bg-primary-soft"
                  )}
                >
                  <button
                    type="button"
                    aria-current={isActive || undefined}
                    className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-md px-2.5 py-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    onClick={() => {
                      toggle(false)
                      if (!isActive) onOpen(t.threadId)
                    }}
                  >
                    <span className={cn("truncate text-[13px] font-semibold", isActive && "text-primary-text")}>
                      {t.title || "Cuộc trò chuyện"}
                    </span>
                    <span className="text-[11.5px] text-muted-foreground">
                      {timeAgo(t.updatedAt || t.createdAt, now)}
                      {t.messageCount > 0 && ` · ${t.messageCount} tin`}
                    </span>
                  </button>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Đổi tên ${t.title}`}
                    title="Đổi tên"
                    onClick={() => startRename(t.threadId)}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Xóa ${t.title}`}
                    title="Xóa"
                    className="hover:text-bad"
                    onClick={() => {
                      setRenaming(null)
                      setConfirming(t.threadId)
                    }}
                  >
                    <Trash2 />
                  </Button>
                </div>
              )
            })}
            {threads === null && <p className="px-2.5 py-2 text-[13px] text-muted-foreground">Đang tải…</p>}
            {threads?.length === 0 && !error && (
              <p className="px-2.5 py-2 text-[13px] text-muted-foreground">Chưa có cuộc trò chuyện nào</p>
            )}
            {error && (
              <p className="flex flex-wrap items-center gap-2 px-2.5 py-2 text-[13px] text-muted-foreground">
                Chưa tải được danh sách: {error}
                <Button variant="outline" size="xs" onClick={onRetry}>
                  Thử lại
                </Button>
              </p>
            )}
          </div>
        </PopoverContent>
      </Popover>
      <Button variant="soft" size="sm" disabled={disabled || !canStartNew} onClick={onNew}>
        <Plus /> Cuộc trò chuyện mới
      </Button>
    </div>
  )
}
