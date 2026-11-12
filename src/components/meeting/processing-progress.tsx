"use client"

import { Check, CircleX, LoaderCircle } from "lucide-react"
import { cn } from "cn"

import type { Meeting } from "@/lib/data/types"

/**
 * Các bước sau khi kết thúc ghi âm. "Chuyển giọng nói" và "Tách người nói" chạy
 * trong cùng một job phiên âm; "Tạo biên bản" và "Trích xuất task" trong cùng
 * một job phân tích, nên mỗi cặp xong cùng lúc.
 */
export const finishSteps = [
  "Lưu bản ghi",
  "Chuyển giọng nói thành văn bản",
  "Tách người nói",
  "Tạo biên bản nháp",
  "Trích xuất task đề xuất",
] as const

/** Số bước đã xong: 0 đang lưu / tải lên, 1 đang phiên âm, 3 đang phân tích, 5 xong. */
export type FinishStage = 0 | 1 | 3 | 5

export function stageOf(meeting: Meeting | undefined): FinishStage {
  if (!meeting) return 1
  if (meeting.phase === "draft" || meeting.phase === "pending_review" || meeting.phase === "completed") return 5
  if (meeting.processing?.label === "Đang họp") return 0
  if (meeting.processing?.step === 2) return 3
  return 1
}

const activeOf = (stage: FinishStage): number[] => (stage === 0 ? [0] : stage === 1 ? [1, 2] : stage === 3 ? [3, 4] : [])

/** Thanh tiến độ chung và danh sách bước: xong ✓, đang chạy (vòng xoay), chờ (số thứ tự). */
export function ProcessingChecklist({ stage, failed = false }: { stage: FinishStage; failed?: boolean }) {
  const active = activeOf(stage)
  return (
    <div className="flex w-full flex-col gap-2.5">
      <div
        className="h-1.5 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label="Tiến độ xử lý"
        aria-valuemin={0}
        aria-valuemax={finishSteps.length}
        aria-valuenow={stage}
      >
        <i
          className={cn("block h-full rounded-full bg-primary transition-[width] duration-700", failed && "bg-bad")}
          style={{ width: `${Math.max(6, (stage / finishSteps.length) * 100)}%` }}
        />
      </div>
      <ol className="flex flex-col gap-1.5">
        {finishSteps.map((label, i) => {
          const done = i < stage
          const now = active.includes(i)
          return (
            <li
              key={label}
              className={cn(
                "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13.5px] font-semibold",
                done && "bg-ok-soft text-ok",
                now && (failed ? "bg-bad-soft text-bad" : "bg-primary-soft text-primary-text"),
                !done && !now && "bg-muted text-muted-foreground"
              )}
            >
              <span
                className={cn(
                  "grid size-5.5 shrink-0 place-items-center rounded-full text-[11px]",
                  done && "bg-ok text-white",
                  now && (failed ? "bg-bad text-white" : "bg-primary text-white"),
                  !done && !now && "bg-card ring-1 ring-border"
                )}
              >
                {done ? (
                  <Check className="size-3.5" strokeWidth={3} />
                ) : now ? (
                  failed ? (
                    <CircleX className="size-3.5" />
                  ) : (
                    <LoaderCircle className="size-3.5 animate-spin" />
                  )
                ) : (
                  i + 1
                )}
              </span>
              {label}
              {now && <span className="ml-auto text-xs font-medium">{failed ? "Lỗi" : "Đang chạy…"}</span>}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
