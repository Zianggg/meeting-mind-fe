"use client"

/**
 * Bảng Kanban kéo-thả theo mẫu Compound Component: `Board` giữ trạng thái kéo
 * (thẻ đang kéo, cột đang rê vào) trong một context; `Column`, `ColumnTitle`,
 * `Card`, `Empty` là các phần con tự đọc context đó.
 *
 * Vì sao chọn Compound Component: bảng gồm nhiều phần con phải dùng chung một
 * trạng thái kéo-thả, còn nội dung từng thẻ (tiêu đề, nhãn, avatar…) lại tuỳ
 * nơi dùng. Gom phần kéo-thả vào context thì nơi dùng chỉ việc ghép các phần
 * con như JSX bình thường, không phải truyền dragId/over/onDrop qua từng tầng,
 * và logic nghiệp vụ (ai được chuyển, chuyển sang "Bị chặn" thì hỏi lý do) tách
 * khỏi phần cơ chế kéo-thả. HOC hay Render Props không hợp bằng: HOC bọc cả
 * component nên không chia được vai trò cho từng cột/thẻ; Render Props buộc
 * lồng hàm trong hàm cho mỗi cột và mỗi thẻ.
 *
 * `createKanban<C>()` là generic theo kiểu mã cột (ví dụ TaskStatus): `onMove`
 * nhận đúng kiểu đó, không cần ép kiểu từ chuỗi.
 */
import { createContext, use, useState } from "react"
import { cn } from "cn"

import { CountChip } from "@/components/shared/panel"

type KanbanState<C extends string> = {
  /** id thẻ đang được kéo. */
  dragId: string | null
  /** Cột đang được rê thẻ vào (tô nền). */
  over: C | null
  start: (itemId: string) => void
  end: () => void
  hover: (column: C) => void
  leave: (column: C) => void
  drop: (column: C) => void
}

type BoardProps<C extends string> = Omit<React.ComponentProps<"div">, "onDrop"> & {
  /** Gọi khi thả thẻ `itemId` vào cột `to`; nơi dùng tự kiểm tra quyền, trạng thái. */
  onMove: (itemId: string, to: C) => void
}

type ColumnProps<C extends string> = Omit<React.ComponentProps<"section">, "id" | "onDragOver" | "onDragLeave" | "onDrop"> & {
  id: C
}

type CardProps = Omit<React.ComponentProps<"button">, "id" | "draggable" | "onDragStart" | "onDragEnd"> & {
  id: string
  /** Người xem được kéo thẻ này sang cột khác. */
  canDrag: boolean
}

export function createKanban<C extends string>() {
  const KanbanContext = createContext<KanbanState<C> | null>(null)

  function useKanban(part: string) {
    const ctx = use(KanbanContext)
    if (!ctx) throw new Error(`<Kanban.${part}> phải nằm trong <Kanban>`)
    return ctx
  }

  function Board({ onMove, className, children, ...props }: BoardProps<C>) {
    const [dragId, setDragId] = useState<string | null>(null)
    const [over, setOver] = useState<C | null>(null)
    const end = () => {
      setDragId(null)
      setOver(null)
    }
    const value: KanbanState<C> = {
      dragId,
      over,
      start: setDragId,
      end,
      hover: setOver,
      leave: (column) => setOver((o) => (o === column ? null : o)),
      drop: (column) => {
        end()
        if (dragId) onMove(dragId, column)
      },
    }
    return (
      <KanbanContext value={value}>
        <div className={cn("grid gap-3.5 overflow-x-auto pb-1.5", className)} {...props}>
          {children}
        </div>
      </KanbanContext>
    )
  }

  function Column({ id, className, ...props }: ColumnProps<C>) {
    const k = useKanban("Column")
    return (
      <section
        onDragOver={(e) => {
          if (!k.dragId) return
          e.preventDefault()
          k.hover(id)
        }}
        onDragLeave={() => k.leave(id)}
        onDrop={(e) => {
          e.preventDefault()
          k.drop(id)
        }}
        className={cn(
          "flex min-w-0 flex-col gap-2 rounded-2xl bg-muted p-2.5",
          k.over === id && "bg-primary-soft outline-2 -outline-offset-4 outline-primary-pastel outline-dashed",
          className
        )}
        {...props}
      />
    )
  }

  /** Tiêu đề cột: chấm màu, tên, số thẻ. */
  function ColumnTitle({ color, count, children }: { color: string; count: number; children: React.ReactNode }) {
    return (
      <h3 className="mx-1.5 my-1 flex items-center gap-2 text-[13px] font-bold">
        <i className="size-2 rounded-full" style={{ background: color }} />
        {children}
        <CountChip className="bg-card">{count}</CountChip>
      </h3>
    )
  }

  function Card({ id, canDrag, className, ...props }: CardProps) {
    const k = useKanban("Card")
    return (
      <button
        type="button"
        draggable={canDrag}
        onDragStart={(e) => {
          k.start(id)
          e.dataTransfer.effectAllowed = "move"
        }}
        onDragEnd={k.end}
        className={cn(
          "flex flex-col gap-2 rounded-xl border bg-card px-3 py-2.75 text-left text-[13px] shadow-card focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
          canDrag && "cursor-grab",
          className,
          k.dragId === id && "opacity-40"
        )}
        {...props}
      />
    )
  }

  function Empty({ children }: { children: React.ReactNode }) {
    return <p className="py-3.5 text-center text-[12.5px] text-faint">{children}</p>
  }

  return Object.assign(Board, { Column, ColumnTitle, Card, Empty })
}
