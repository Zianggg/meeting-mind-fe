"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Maximize2, Pause, Play, Square } from "lucide-react"
import { cn } from "cn"

import { useRecording } from "@/components/providers/recording-store"
import { Button } from "@/components/ui/button"
import { hhmmss } from "@/lib/format"

/**
 * Thanh ghi âm nổi ở cuối màn hình khi rời màn ghi âm mà vẫn đang ghi hoặc chưa
 * tải bản ghi lên xong, để quay lại được và không quên đang ghi.
 */
export function RecordingBar() {
  const rec = useRecording()
  const pathname = usePathname()
  if (!rec.busy || !rec.session || pathname === "/record") return null
  const { phase, session } = rec
  // Đã bấm "Chạy nền": thanh tiến trình xử lý (FinishingDialog) báo thay ở cùng chỗ này.
  if (rec.finishing && (phase === "uploading" || phase === "failed")) return null

  return (
    <div data-print="hide" className="fixed inset-x-0 bottom-22 z-40 flex justify-center px-4 sm:right-30 sm:bottom-4" role="status" aria-live="polite">
      <div className="flex max-w-full flex-wrap items-center gap-3 rounded-2xl border bg-card px-4 py-2.5 shadow-float">
        <span
          className={cn(
            "size-2.5 shrink-0 rounded-full",
            phase === "recording" && "animate-pulse-ring bg-bad",
            phase === "paused" && "bg-warn",
            phase === "uploading" && "animate-pulse bg-primary",
            phase === "failed" && "bg-bad"
          )}
        />
        <span className="font-mono text-sm font-semibold tabular-nums">{hhmmss(rec.seconds)}</span>
        <span className="min-w-0 text-[13px]">
          <span className="font-semibold">
            {phase === "recording" && "Đang ghi"}
            {phase === "paused" && "Tạm dừng"}
            {phase === "uploading" && "Đang tải lên…"}
            {phase === "failed" && "Tải lên lỗi"}
          </span>{" "}
          · {session.title}
        </span>
        <div className="flex flex-wrap gap-1.5">
          {(phase === "recording" || phase === "paused") && (
            <>
              <Button variant="outline" size="sm" onClick={rec.togglePause}>
                {phase === "paused" ? (
                  <>
                    <Play /> Ghi tiếp
                  </>
                ) : (
                  <>
                    <Pause /> Tạm dừng
                  </>
                )}
              </Button>
              <Button variant="destructive" size="sm" onClick={rec.stop}>
                <Square /> Kết thúc
              </Button>
            </>
          )}
          <Button asChild variant="soft" size="sm">
            <Link href="/record">
              <Maximize2 /> Màn ghi âm
            </Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
