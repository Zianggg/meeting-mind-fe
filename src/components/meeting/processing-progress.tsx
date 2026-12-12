"use client"

import { useEffect, useState } from "react"
import { Check, CircleX, LoaderCircle } from "lucide-react"
import { cn } from "cn"

import type { Meeting } from "@/lib/data/types"
import { estimatePct, stepPct, trackPct, type FinishStage } from "@/lib/processing-pct"

export type { FinishStage }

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

export function stageOf(meeting: Meeting | undefined): FinishStage {
  if (!meeting) return 1
  if (meeting.phase === "draft" || meeting.phase === "pending_review" || meeting.phase === "completed") return 5
  if (meeting.processing?.label === "Đang họp") return 0
  if (meeting.processing?.step === 2) return 3
  return 1
}

const activeOf = (stage: FinishStage): number[] => (stage === 0 ? [0] : stage === 1 ? [1, 2] : stage === 3 ? [3, 4] : [])

/**
 * Phần trăm ước lượng, tự tăng mỗi nửa giây (xem processing-pct.ts). `meetingId`
 * null: không theo dõi (cuộc họp còn đang diễn ra, hoặc đã lỗi).
 */
export function useProcessingPct(meetingId: string | null, stage: FinishStage, audioSeconds?: number): number {
  const [shown, setShown] = useState<{ key: string; pct: number } | null>(null)
  const key = `${meetingId}:${stage}`
  useEffect(() => {
    if (!meetingId) return
    const tick = () => setShown({ key, pct: trackPct(meetingId, stage, Date.now(), audioSeconds) })
    tick()
    if (stage === 5) return
    const id = setInterval(tick, 500)
    return () => clearInterval(id)
  }, [meetingId, stage, audioSeconds, key])
  return shown?.key === key ? shown.pct : estimatePct(stage, 0)
}

/** Cuộc họp còn đang diễn ra: chưa có gì để xử lý nên không có phần trăm. */
export const isLiveNow = (meeting: Meeting) => meeting.processing?.label === "Đang họp"

/** Thanh tiến độ chung và danh sách bước: xong ✓, đang chạy (vòng xoay), chờ (số thứ tự). */
export function ProcessingChecklist({
  meetingId,
  stage,
  audioSeconds,
  failed = false,
}: {
  /** null: không hiện phần trăm. */
  meetingId: string | null
  stage: FinishStage
  audioSeconds?: number
  failed?: boolean
}) {
  const active = activeOf(stage)
  const tracked = !!meetingId && !failed
  const pct = useProcessingPct(tracked ? meetingId : null, stage, audioSeconds)
  return (
    <div className="flex w-full flex-col gap-2.5">
      {tracked && (
        <div className="flex items-baseline justify-between gap-3 text-[13px] text-muted-foreground">
          <span>{stage === 5 ? "Đã xong" : "Đã xử lý khoảng"}</span>
          <b className="font-mono text-lg text-foreground tabular-nums">{pct}%</b>
        </div>
      )}
      <div
        className="h-1.5 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-label="Tiến độ xử lý"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <i
          className={cn("block h-full rounded-full bg-primary transition-[width] duration-700", failed && "bg-bad")}
          style={{ width: `${Math.max(6, pct)}%` }}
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
              {now && (
                <span className="ml-auto text-xs font-semibold tabular-nums">
                  {failed ? "Lỗi" : tracked ? `${stepPct(stage, pct)}%` : "Đang chạy…"}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
