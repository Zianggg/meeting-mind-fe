"use client"

import Link from "next/link"
import { Download, Pause, Play, RotateCcw, Square, Trash2 } from "lucide-react"
import { cn } from "cn"

import { useRecording } from "@/components/providers/recording-store"
import { Button } from "@/components/ui/button"
import { hhmmss } from "@/lib/format"

/** Thanh ghi âm nổi ở cuối màn hình, hiện ở mọi trang khi đang ghi hoặc chưa tải lên xong. */
export function RecordingBar() {
  const rec = useRecording()
  if (!rec.active || !rec.session) return null
  const { phase, session } = rec

  return (
    <div className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4" role="status" aria-live="polite">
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
          ·{" "}
          <Link href={`/meetings/${session.meetingId}`} className="text-primary-text hover:underline">
            {session.title}
          </Link>
          {phase === "failed" && rec.error && <span className="block text-xs text-bad">{rec.error}</span>}
        </span>

        {(phase === "recording" || phase === "paused") && (
          <div className="flex gap-1.5">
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
              <Square /> Kết thúc &amp; tải lên
            </Button>
          </div>
        )}

        {phase === "failed" && (
          <div className="flex gap-1.5">
            <Button size="sm" onClick={rec.retryUpload}>
              <RotateCcw /> Thử lại
            </Button>
            <Button variant="outline" size="sm" onClick={rec.download}>
              <Download /> Lưu về máy
            </Button>
            <Button variant="ghost" size="sm" onClick={rec.discard} aria-label="Bỏ bản ghi">
              <Trash2 />
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
