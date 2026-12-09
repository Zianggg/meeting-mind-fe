"use client"

import { useEffect, useState } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { toast } from "sonner"

import { BotControl } from "@/components/meeting/bot-control"
import { minutesStatusLabel, useVisibleNotes } from "@/components/meeting/meeting-meta"
import { RecordActions, canRecord } from "@/components/meeting/record-actions"
import { OverviewTab } from "@/components/meeting/overview-tab"
import { TranscriptTab } from "@/components/meeting/transcript-tab"
import { useUi } from "@/components/providers/ui-store"
import { useWorkspace } from "@/components/providers/workspace-store"
import { EmptyState } from "@/components/shared/empty-state"
import { NoAccess } from "@/components/shared/guard"
import { DateTile, PhaseBadge, ProjectTag } from "@/components/shared/labels"
import { Panel } from "@/components/shared/panel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { sourceLabel } from "@/lib/data/meetings"
import type { Meeting } from "@/lib/data/types"
import { addMinutes, relativeDay } from "@/lib/format"

/*
 * Tab mặc định (Thông tin với cuộc họp sắp tới, Transcript với cuộc họp đã ghi)
 * nạp sẵn. Ghi chú, Biên bản, Task chỉ cần khi bấm sang tab đó (Radix Tabs không
 * gắn tab ẩn), nên tách chunk riêng: lần đầu mở tab (bấm hoặc "?tab=...") thấy
 * khung chờ ngắn thay vì nội dung sai, các lần sau hiện ngay.
 */
const NotesTab = dynamic(() => import("@/components/meeting/notes-tab").then((m) => m.NotesTab), {
  loading: TabLoading,
})
const MinutesTab = dynamic(() => import("@/components/meeting/minutes-tab").then((m) => m.MinutesTab), {
  loading: TabLoading,
})
const TasksTab = dynamic(() => import("@/components/meeting/tasks-tab").then((m) => m.TasksTab), {
  loading: TabLoading,
})
/** Bản in chỉ hiện khi in (print:block): tải sau khi trang đã tương tác được. */
const PrintableMinutes = dynamic(
  () => import("@/components/meeting/printable-minutes").then((m) => m.PrintableMinutes),
  { ssr: false }
)

export type MeetingTab = "overview" | "transcript" | "notes" | "minutes" | "tasks"

const tabCount = "rounded-full px-1.75 text-[11px]"

export function MeetingDetail({ id, initialTab }: { id: string; initialTab?: MeetingTab }) {
  const { access, meetings, reviews, tasks, loadMeeting } = useWorkspace()
  const meeting = meetings.find((m) => m.id === id)

  // Cuộc họp lấy từ backend: nạp transcript, đề xuất AI, biên bản khi mở và
  // khi giai đoạn đổi (xử lý xong thì có transcript, biên bản).
  useEffect(() => {
    if (meeting) loadMeeting(meeting)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ nạp lại khi đổi cuộc họp hoặc giai đoạn
  }, [meeting?.id, meeting?.phase, loadMeeting])
  const notes = useVisibleNotes(id)
  const upcoming = meeting?.phase === "scheduled" || meeting?.phase === "bot_scheduled"
  const [tab, setTab] = useState<MeetingTab>(initialTab ?? (upcoming ? "overview" : "transcript"))

  if (!meeting) {
    return (
      <Panel>
        <EmptyState title="Không tìm thấy cuộc họp" description="Cuộc họp đã bị xóa hoặc đường dẫn không đúng.">
          <Button asChild variant="soft">
            <Link href="/meetings">Về danh sách cuộc họp</Link>
          </Button>
        </EmptyState>
      </Panel>
    )
  }

  // Có mặt trong danh sách tham dự không đồng nghĩa có quyền xem nội dung (§13.4).
  if (!access.canViewMeeting(meeting)) {
    return (
      <NoAccess
        title="Bạn chưa có quyền đọc nội dung cuộc họp này"
        description={
          meeting.visibility === "private"
            ? "Đây là ghi âm cá nhân, chỉ người tạo xem được."
            : "Quyền đọc xét theo dự án và chế độ hiển thị của cuộc họp."
        }
      />
    )
  }

  // Họp online qua Bot Google Meet không có màn ghi âm để ghi chú trong lúc họp nên bỏ tab Ghi chú
  // (kể cả khi mở thẳng "?tab=notes").
  const showNotes = meeting.sourceType !== "meeting_link"
  const activeTab: MeetingTab = tab === "notes" && !showNotes ? (upcoming ? "overview" : "transcript") : tab

  const meetingReviews = reviews.filter((r) => r.meetingId === id)
  const taskCount = meetingReviews.length
    ? meetingReviews.filter((r) => r.status === "pending").length || meetingReviews.length
    : tasks.filter((t) => t.meetingId === id).length

  return (
    <>
      {/* Khi in chỉ in biên bản (PrintableMinutes), không in giao diện. */}
      <PrintableMinutes meeting={meeting} />
      <div data-print="hide">
        <MeetingHeader meeting={meeting} />
        <Tabs value={activeTab} onValueChange={(v) => setTab(v as MeetingTab)} className="gap-4.5">
          <TabsList>
            <TabsTrigger value="overview">Thông tin</TabsTrigger>
            <TabsTrigger value="transcript">Transcript</TabsTrigger>
            {showNotes && (
              <TabsTrigger value="notes">
                Ghi chú <span className={`${tabCount} bg-primary-soft text-primary-text`}>{notes.length}</span>
              </TabsTrigger>
            )}
            <TabsTrigger value="minutes">
              Biên bản{" "}
              <span className={`${tabCount} bg-primary-soft text-primary-text`}>
                {/* Ghi âm cá nhân không có bước duyệt: chỉ báo đã có biên bản. */}
                {!meeting.minutesStatus ? "—" : meeting.projectId ? minutesStatusLabel[meeting.minutesStatus] : "Có"}
              </span>
            </TabsTrigger>
            <TabsTrigger value="tasks">
              Task <span className={`${tabCount} bg-ai-soft text-ai`}>{taskCount}</span>
            </TabsTrigger>
          </TabsList>
          <TabsContent value="overview">
            <OverviewTab meeting={meeting} />
          </TabsContent>
          <TabsContent value="transcript">
            <TranscriptTab meeting={meeting} />
          </TabsContent>
          {showNotes && (
            <TabsContent value="notes">
              <NotesTab meeting={meeting} />
            </TabsContent>
          )}
          <TabsContent value="minutes">
            <MinutesTab meeting={meeting} />
          </TabsContent>
          <TabsContent value="tasks">
            <TasksTab meeting={meeting} />
          </TabsContent>
        </Tabs>
      </div>
    </>
  )
}

function MeetingHeader({ meeting }: { meeting: Meeting }) {
  const { access, records, minutes, setMinutesStatus } = useWorkspace()
  const { openDialog } = useUi()
  const manage = access.canManageMeeting(meeting)
  // Thao tác duyệt theo bản ghi đang mở (backend quyết định ai được làm gì).
  const can = records[meeting.id]?.can
  const minutesStatus = minutes[meeting.id]?.status

  let actions: React.ReactNode = null
  // Người duyệt: duyệt hoặc không duyệt (nêu lý do) bản ghi đang mở.
  const approveActions = can?.approve ? (
    <>
      {can.reject && (
        <Button variant="destructive" onClick={() => openDialog({ kind: "reject-minutes", meetingId: meeting.id })}>
          Không duyệt
        </Button>
      )}
      <Button
        onClick={() => {
          setMinutesStatus(meeting.id, "approved")
          toast.success("Đã duyệt biên bản", { description: "Mọi người trong cuộc họp giờ xem được biên bản này." })
        }}
      >
        Duyệt
      </Button>
    </>
  ) : null
  // Ghi âm tiếp (mỗi lần một phiên) cho tới khi biên bản được duyệt — kể cả khi
  // mình cũng là người duyệt (thư ký kiêm người tạo cuộc họp của dự án chưa có PM).
  const recordActions = canRecord(meeting, access) ? (
    <>
      {/* Thư ký gửi biên bản nháp của mình cho người duyệt ngay từ đầu trang. */}
      {can?.submit && !can.approve && (
        <Button
          onClick={() => {
            setMinutesStatus(meeting.id, "pending_approval")
            toast("Đã gửi duyệt")
          }}
        >
          Gửi duyệt
        </Button>
      )}
      <RecordActions meeting={meeting} />
    </>
  ) : null
  // Cuộc họp Google Meet thật: mời / dừng bot ghi âm, xem trạng thái bot.
  if (meeting.serverChecked && meeting.sourceType === "meeting_link") actions = <BotControl meeting={meeting} />
  else if (approveActions || recordActions)
    actions = (
      <>
        {recordActions}
        {approveActions}
      </>
    )
  else if (meeting.phase === "scheduled")
    actions = (
      <Badge variant="info">
        Diễn ra {relativeDay(meeting.date).toLowerCase()} lúc {meeting.time}
      </Badge>
    )
  else if (meeting.phase === "bot_scheduled" && manage)
    actions = <Button onClick={() => openDialog({ kind: "bot" })}>Cấu hình bot</Button>
  else if (meeting.phase === "failed" && manage)
    actions = <Button onClick={() => openDialog({ kind: "upload", meetingId: meeting.id })}>Tải tệp khác</Button>
  else if (minutesStatus === "pending_approval") actions = <Badge variant="warn">Chờ PM hoặc Admin duyệt</Badge>
  else if (meeting.minutesStatus === "approved")
    actions = (
      <>
        {manage && (
          <Button variant="soft" onClick={() => openDialog({ kind: "share", meetingId: meeting.id })}>
            Chia sẻ biên bản
          </Button>
        )}
        <Button onClick={() => window.print()}>In / lưu PDF</Button>
      </>
    )

  return (
    <div className="mb-4.5 flex flex-wrap items-center gap-3.5">
      <DateTile date={meeting.date} size="lg" />
      <div className="min-w-0 flex-1 basis-48">
        <h1 className="text-2xl font-bold tracking-tight">{meeting.title}</h1>
        <div className="mt-1 flex flex-wrap items-center gap-2.5 text-[13px] text-muted-foreground">
          <ProjectTag projectId={meeting.projectId} />
          <span>
            {relativeDay(meeting.date)} · {meeting.time} – {addMinutes(meeting.time, meeting.durationMin)}
          </span>
          <span>{sourceLabel[meeting.sourceType]}</span>
          <PhaseBadge phase={meeting.phase} meeting={meeting} />
        </div>
      </div>
      {actions && <div className="ml-auto flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

/** Khung chờ khi chunk của tab chưa về (chỉ ở lần đầu mở tab đó). */
function TabLoading() {
  return (
    <Panel className="flex flex-col gap-3 p-4.5" aria-busy aria-label="Đang tải">
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-11/12" />
      <Skeleton className="h-4 w-4/5" />
    </Panel>
  )
}
