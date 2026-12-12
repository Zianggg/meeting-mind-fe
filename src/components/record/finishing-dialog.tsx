"use client"

import { useEffect } from "react"
import { usePathname, useRouter } from "next/navigation"
import { CircleAlert, CircleCheck, LoaderCircle, Maximize2, X, type LucideIcon, type LucideProps } from "lucide-react"
import { cn } from "cn"

import { ProcessingChecklist, stageOf, useProcessingPct, type FinishStage } from "@/components/meeting/processing-progress"
import { InfoCard, Modal } from "@/components/overlays/modal"
import { useRecording } from "@/components/providers/recording-store"
import { useWorkspace } from "@/components/providers/workspace-store"
import { DateTile } from "@/components/shared/labels"
import { Button } from "@/components/ui/button"
import { TODAY } from "@/lib/data/meetings"
import { getProject } from "@/lib/data/projects"

const Spinner = ((props: LucideProps) => <LoaderCircle {...props} className={cn(props.className, "animate-spin")} />) as LucideIcon

/** Hỏi lại server dày hơn chu kỳ chung (10 giây): cả lượt xử lý thường chỉ 10–20 giây. */
const POLL_MS = 2500

/**
 * Bấm "Kết thúc" trên màn ghi âm: theo dõi từ lúc lưu bản ghi đến khi có biên bản
 * nháp và task đề xuất. "Chạy nền" thu hộp thoại thành thanh nhỏ có phần trăm ở
 * cuối màn hình, theo người dùng qua các trang; server vẫn xử lý tiếp.
 */
export function FinishingDialog() {
  const router = useRouter()
  const pathname = usePathname()
  const rec = useRecording()
  const { meetings, reloadWorkspace } = useWorkspace()
  const f = rec.finishing
  const meeting = f ? meetings.find((m) => m.id === f.meetingId) : undefined
  const ownSession = !!f && rec.session?.meetingId === f.meetingId
  const uploading = ownSession && rec.phase === "uploading"
  const uploadFailed = ownSession && rec.phase === "failed"
  const stage: FinishStage = uploading || uploadFailed ? 0 : stageOf(meeting)
  const failed = uploadFailed || meeting?.phase === "failed"
  const done = stage === 5

  const watching = !!f && !uploading && !uploadFailed && !done && !failed
  useEffect(() => {
    if (!watching) return
    const id = setInterval(() => void reloadWorkspace(), POLL_MS)
    return () => clearInterval(id)
  }, [watching, reloadWorkspace])

  const pct = useProcessingPct(f && !failed ? f.meetingId : null, stage, f?.seconds)

  if (!f) return null
  const project = meeting ? getProject(meeting.projectId) : undefined
  const minutes = Math.max(1, Math.round(f.seconds / 60))
  const openMeeting = (tab: string) => {
    rec.closeFinishing()
    router.push(`/meetings/${f.meetingId}?tab=${tab}`)
  }

  // Đóng lúc còn đang chạy (Esc, dấu ✕, "Chạy nền") thì thu nhỏ, đừng để mất dấu việc xử lý.
  const dismiss = () => (done || failed ? rec.closeFinishing() : rec.minimizeFinishing(true))

  if (f.minimized) {
    // Đang ghi cuộc họp khác ở ngoài màn ghi âm: nhường chỗ cho thanh ghi âm.
    if ((rec.phase === "recording" || rec.phase === "paused") && pathname !== "/record") return null
    return (
      <div
        data-print="hide"
        className="fixed inset-x-0 bottom-22 z-40 flex justify-center px-4 sm:right-30 sm:bottom-4"
      >
        <div className="flex max-w-full flex-wrap items-center gap-3 rounded-2xl border bg-card px-4 py-2.5 shadow-float">
          {done ? (
            <CircleCheck className="size-4.5 shrink-0 text-ok" />
          ) : failed ? (
            <CircleAlert className="size-4.5 shrink-0 text-bad" />
          ) : (
            <LoaderCircle className="size-4.5 shrink-0 animate-spin text-primary" />
          )}
          <span className="min-w-0 text-[13px]" role="status">
            <span className="font-semibold">
              {done ? "Đã xử lý xong" : failed ? "Xử lý lỗi" : uploading ? "Đang tải lên" : "Đang xử lý"}
            </span>{" "}
            · {f.title}
          </span>
          {!done && !failed && (
            <>
              <span className="h-1.5 w-24 overflow-hidden rounded-full bg-muted" aria-hidden>
                <i className="block h-full rounded-full bg-primary transition-[width] duration-700" style={{ width: `${Math.max(6, pct)}%` }} />
              </span>
              <span className="font-mono text-sm font-semibold tabular-nums">khoảng {pct}%</span>
            </>
          )}
          <div className="flex gap-1.5">
            {done ? (
              <Button variant="soft" size="sm" onClick={() => openMeeting("minutes")}>
                Xem biên bản
              </Button>
            ) : (
              <Button variant="soft" size="sm" onClick={() => rec.minimizeFinishing(false)}>
                <Maximize2 /> Chi tiết
              </Button>
            )}
            {(done || (failed && !uploadFailed)) && (
              <Button variant="ghost" size="sm" onClick={rec.closeFinishing} aria-label="Đóng">
                <X />
              </Button>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <Modal
      onOpenChange={(open) => !open && dismiss()}
      icon={done ? CircleCheck : failed ? CircleAlert : Spinner}
      tone={done ? "ok" : failed ? "bad" : "primary"}
      title={done ? "Đã xử lý xong cuộc họp" : failed ? "Chưa hoàn tất được cuộc họp" : "Đang hoàn tất cuộc họp"}
      footer={
        uploadFailed ? (
          <>
            <Button variant="outline" onClick={rec.download}>
              Lưu về máy
            </Button>
            <Button onClick={rec.retryUpload}>Thử tải lại</Button>
          </>
        ) : failed ? (
          <Button variant="outline" onClick={rec.closeFinishing}>
            Đóng
          </Button>
        ) : done ? (
          <>
            <Button variant="outline" onClick={() => openMeeting("transcript")}>
              Xem transcript
            </Button>
            <Button onClick={() => openMeeting("minutes")}>Xem biên bản</Button>
          </>
        ) : (
          <>
            <Button variant="outline" onClick={dismiss}>
              Chạy nền
            </Button>
            <Button disabled>Đang xử lý…</Button>
          </>
        )
      }
    >
      <InfoCard icon={<DateTile date={meeting?.date ?? TODAY} />}>
        <b>{f.title}</b>
        <br />
        <span className="font-mono text-xs text-muted-foreground">
          {minutes} phút · {f.notes} ghi chú · {project?.name ?? "Cá nhân"}
        </span>
      </InfoCard>
      <ProcessingChecklist meetingId={f.meetingId} stage={stage} audioSeconds={f.seconds} failed={failed} />
      {uploadFailed && rec.error && <p className="text-[13px] text-bad">Tải bản ghi lên không được: {rec.error}</p>}
      {!uploadFailed && meeting?.phase === "failed" && <p className="text-[13px] text-bad">{meeting.error}</p>}
      {!done && !failed && (
        <p className="text-xs text-muted-foreground">
          Phần trăm là ước lượng. Bấm “Chạy nền” để làm việc khác; tiến độ vẫn hiện ở cuối màn hình.
        </p>
      )}
    </Modal>
  )
}
