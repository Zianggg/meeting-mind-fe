"use client"

import Link from "next/link"
import {
  ArrowRight,
  Bookmark,
  Check,
  CircleCheck,
  LoaderCircle,
  Pause,
  Play,
} from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"

import {
  PROCESSING_STEPS,
  formatClock,
  useSession,
} from "@/components/meeting-detail/session-context"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import type { MeetingRef } from "@/lib/data/meetings"

export function SessionHeader({ meeting }: { meeting: MeetingRef }) {
  const { status, paused } = useSession()

  return (
    <div className="flex flex-col gap-3">
      <Breadcrumb>
        <BreadcrumbList className="gap-1.5 text-[13px] sm:gap-2">
          <BreadcrumbItem>
            <span className="text-outline">Dự án:</span>
            <BreadcrumbLink asChild className="font-medium text-foreground">
              <Link href="/projects">{meeting.projectName}</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator>/</BreadcrumbSeparator>
          <BreadcrumbItem>
            {meeting.sprint ? (
              <span className="text-outline">{meeting.sprint}</span>
            ) : (
              <BreadcrumbLink asChild>
                <Link href="/meetings">Cuộc họp</Link>
              </BreadcrumbLink>
            )}
          </BreadcrumbItem>
          <BreadcrumbSeparator>/</BreadcrumbSeparator>
          <BreadcrumbItem aria-current="page" className="font-semibold text-primary">
            <StatusCrumb status={status} paused={paused} />
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <h1 className="font-heading text-[26px] leading-tight font-bold tracking-tight text-balance sm:text-[30px]">
        {meeting.title}
      </h1>

      {status === "recording" ? <RecordingControls /> : <ProcessingStepper />}
    </div>
  )
}

function StatusCrumb({ status, paused }: { status: MeetingRef["status"]; paused: boolean }) {
  if (status === "recording")
    return paused ? (
      <>
        <span className="size-2 rounded-full bg-warning-strong" />
        <span className="text-warning">Đã tạm dừng ghi âm</span>
      </>
    ) : (
      <>
        <span className="size-2 animate-pulse rounded-full bg-live" />
        Đang ghi âm trực tiếp
      </>
    )
  if (status === "processing")
    return (
      <>
        <LoaderCircle className="size-3.5 motion-safe:animate-spin" />
        AI đang xử lý bản ghi
      </>
    )
  return (
    <>
      <CircleCheck className="size-3.5 text-success" />
      <span className="text-success">Đã xử lý xong</span>
    </>
  )
}

function RecordingControls() {
  const { elapsed, paused, togglePause, endRecording } = useSession()
  const clock = formatClock(elapsed)

  return (
    <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
      <div
        role="timer"
        aria-label={`Thời lượng ghi âm ${clock}`}
        className={cn(
          "flex h-11 items-center gap-2.5 rounded-xl px-4 ring-1",
          paused ? "bg-warning-container ring-warning-border" : "bg-live-container ring-live/20"
        )}
      >
        <span
          className={cn(
            "size-2.5 rounded-full",
            paused ? "bg-warning-strong" : "animate-pulse bg-live"
          )}
        />
        <span className={cn("text-sm font-bold", paused ? "text-warning" : "text-live")}>
          {paused ? "TẠM DỪNG" : "REC"}
        </span>
        <span className="font-mono text-[15px] font-bold tabular-nums">{clock}</span>
      </div>

      <Button
        variant="outline"
        size="xl"
        className="rounded-xl bg-card"
        onClick={() =>
          toast.success(`Đã đánh dấu mốc ${clock}`, {
            description: "Mốc quan trọng sẽ hiện trên timeline khi nghe lại.",
          })
        }
      >
        <Bookmark data-icon="inline-start" className="text-warning-strong" />
        Đánh dấu mốc
      </Button>

      <Button variant="outline" size="xl" className="rounded-xl bg-card" onClick={togglePause}>
        {paused ? (
          <>
            <Play data-icon="inline-start" />
            Tiếp tục
          </>
        ) : (
          <>
            <Pause data-icon="inline-start" />
            Tạm dừng
          </>
        )}
      </Button>

      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button size="xl" className="rounded-xl">
            <CircleCheck data-icon="inline-start" />
            Kết thúc & Xử lý AI
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent className="gap-5 p-6">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-semibold">
              Kết thúc ghi âm và gửi AI xử lý?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Bản ghi {clock} sẽ được tải lên, phiên âm rồi phân tích. Biên bản
              và task nháp chỉ xuất hiện khi các bước này hoàn tất.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="-mx-6 -mb-6 px-6">
            <AlertDialogCancel size="lg">Tiếp tục ghi</AlertDialogCancel>
            <AlertDialogAction
              size="lg"
              onClick={() => {
                endRecording()
                toast.success("Đã kết thúc ghi âm", {
                  description: "Đang tải lên → phiên âm → phân tích.",
                })
              }}
            >
              Kết thúc & xử lý
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function ProcessingStepper() {
  const { status, step } = useSession()
  const finished = status === "processed"

  return (
    <div className="flex flex-col gap-4 rounded-2xl bg-card p-4 shadow-card ring-1 ring-border/70 lg:flex-row lg:items-center lg:gap-6 lg:px-5">
      <ol aria-label="Tiến trình xử lý cuộc họp" className="flex flex-1 items-center gap-2">
        {PROCESSING_STEPS.map((label, index) => {
          const done = finished ? index <= step : index < step
          const current = !finished && index === step
          return (
            <li
              key={label}
              aria-current={current ? "step" : undefined}
              className="flex flex-1 items-center gap-2 last:flex-none"
            >
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                  done && "bg-primary text-primary-foreground",
                  current && "text-primary ring-2 ring-primary",
                  !done && !current && "text-outline ring-1 ring-outline-variant"
                )}
              >
                {done ? (
                  <Check className="size-4" />
                ) : current ? (
                  <LoaderCircle className="size-4 motion-safe:animate-spin" />
                ) : (
                  index + 1
                )}
              </span>
              <span
                className={cn(
                  "text-sm whitespace-nowrap",
                  done || current ? "font-semibold text-foreground" : "text-outline"
                )}
              >
                {label}
              </span>
              {index < PROCESSING_STEPS.length - 1 && (
                <span
                  aria-hidden
                  className={cn(
                    "hidden h-0.5 min-w-4 flex-1 rounded-full sm:block",
                    done ? "bg-primary" : "bg-border"
                  )}
                />
              )}
            </li>
          )
        })}
      </ol>
      {finished ? (
        <Button asChild size="lg" className="self-start lg:self-auto">
          <Link href="/review">
            Xem đề xuất cần duyệt
            <ArrowRight data-icon="inline-end" />
          </Link>
        </Button>
      ) : (
        <p className="text-xs text-on-surface-variant lg:max-w-56">
          Biên bản và task nháp chỉ hiển thị khi xử lý xong — không báo hoàn tất sớm.
        </p>
      )}
    </div>
  )
}
