"use client"

import { useMemo } from "react"
import { useShallow } from "zustand/react/shallow"

import { useWorkspaceStore } from "@/components/providers/workspace-store"
import { TODAY } from "@/lib/data/meetings"
import { ME } from "@/lib/data/people"
import type { Meeting } from "@/lib/data/types"

const byStart = (a: Meeting, b: Meeting) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)

/**
 * Dữ liệu đã lọc theo quyền của người đang xem. Mọi màn hình đọc từ đây thay vì
 * đọc thẳng store, để không lộ dữ liệu ngoài quyền (§13.10).
 */
export function useViews() {
  // Chỉ subscribe 5 trường dùng ở dưới: đổi transcript, biên bản, ghi chú… không làm vẽ lại.
  const ws = useWorkspaceStore(
    useShallow((s) => ({ meetings: s.meetings, tasks: s.tasks, risks: s.risks, reviews: s.reviews, access: s.access }))
  )
  const { access } = ws

  return useMemo(() => {
    const meetings = ws.meetings.filter(access.canViewMeeting)
    const meetingById = new Map(ws.meetings.map((m) => [m.id, m]))
    // Task từ backend đã được lọc theo quyền ở server.
    const tasks = ws.tasks.filter((t) => t.serverChecked || access.canViewProject(t.projectId))
    const myTasks = tasks.filter((t) => t.assigneeId === ME)
    const openTasks = tasks.filter((t) => t.status !== "done")

    // Cảnh báo của project mình quản lý; Member chỉ thấy cảnh báo về task của mình (§13.8).
    const risks = ws.risks.filter((r) =>
      r.projectId ? access.canManageProject(r.projectId) || (r.userId === ME && access.canViewProject(r.projectId)) : access.canReview || r.userId === ME
    )

    const reviews = ws.reviews.filter((r) => {
      const m = meetingById.get(r.meetingId)
      return !!m && access.canViewMeeting(m)
    })
    const pendingReviews = reviews.filter((r) => {
      const m = meetingById.get(r.meetingId)
      return r.status === "pending" && !!m && access.canReviewMeeting(m)
    })
    const pendingMinutes = meetings.filter((m) => m.phase === "pending_review" && access.canReviewMeeting(m))

    // Cuộc họp chưa diễn ra (chưa ai ghi âm) từ hôm nay trở đi, kể cả cuộc họp hôm nay
    // đã qua giờ bắt đầu: vẫn sắp/đang tới, khớp với trang "Lịch họp sắp tới".
    const upcoming = meetings
      .filter((m) => (m.phase === "scheduled" || m.phase === "bot_scheduled") && m.date >= TODAY)
      .sort(byStart)

    return {
      access,
      meetings,
      meetingById,
      tasks,
      myTasks,
      openTasks,
      risks,
      reviews,
      pendingReviews,
      pendingMinutes,
      upcoming,
    }
  }, [ws.meetings, ws.tasks, ws.risks, ws.reviews, access])
}
