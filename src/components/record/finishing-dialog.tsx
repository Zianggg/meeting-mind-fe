"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { CircleAlert, CircleCheck, LoaderCircle, type LucideIcon, type LucideProps } from "lucide-react"
import { cn } from "cn"

import { ProcessingChecklist, stageOf, type FinishStage } from "@/components/meeting/processing-progress"
import { InfoCard, Modal } from "@/components/overlays/modal"
import { useRecording } from "@/components/providers/recording-store"
import { useWorkspace } from "@/components/providers/workspace-store"
import { DateTile } from "@/components/shared/labels"
import { Button } from "@/components/ui/button"
import { TODAY } from "@/lib/data/meetings"
import { getProject } from "@/lib/data/projects"

const Spinner = ((props: LucideProps) => <LoaderCircle {...props} className={cn(props.className, "animate-spin")} />) as LucideIcon

/** Hỏi lại server dày hơn chu kỳ chung (10 giây) trong lúc hộp thoại mở. */
const POLL_MS = 4000

/**
 * Bấm "Kết thúc" trên màn ghi âm: theo dõi từ lúc lưu bản ghi đến khi có biên bản
 * nháp và task đề xuất. "Chạy nền" chỉ đóng hộp thoại, server vẫn xử lý tiếp.
 */
export function FinishingDialog() {
  const router = useRouter()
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

  if (!f) return null
  const project = meeting ? getProject(meeting.projectId) : undefined
  const minutes = Math.max(1, Math.round(f.seconds / 60))
  const openMeeting = (tab: string) => {
    rec.closeFinishing()
    router.push(`/meetings/${f.meetingId}?tab=${tab}`)
  }

  return (
    <Modal
      onOpenChange={(open) => !open && rec.closeFinishing()}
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
            <Button variant="outline" onClick={rec.closeFinishing}>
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
      <ProcessingChecklist stage={stage} failed={failed} />
      {uploadFailed && rec.error && <p className="text-[13px] text-bad">Tải bản ghi lên không được: {rec.error}</p>}
      {!uploadFailed && meeting?.phase === "failed" && <p className="text-[13px] text-bad">{meeting.error}</p>}
      {!done && !failed && (
        <p className="text-xs text-muted-foreground">
          Bấm “Chạy nền” để làm việc khác; trang cuộc họp tự cập nhật khi xử lý xong.
        </p>
      )}
    </Modal>
  )
}
