/**
 * Số liệu cho các biểu đồ ở Tổng quan và trang dự án. Tính từ danh sách cuộc họp,
 * task mà người xem được phép thấy (đã lọc ở useViews), nên mỗi vai trò thấy số
 * của phạm vi mình.
 */
import { TODAY } from "@/lib/data/meetings"
import type { ActionItem, Meeting, MeetingPhase, SourceType, TaskStatus } from "@/lib/data/types"
import { addDays, shortDate } from "@/lib/format"
import { isOverdue } from "@/lib/risks"

export type Point = { key: string; label: string; value: number; hint?: string }

/** Thứ Hai của tuần chứa ngày iso. */
export function mondayOf(iso: string) {
  const sinceMonday = (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7
  return addDays(iso, -sinceMonday)
}

/** Số cuộc họp mỗi tuần, `weeks` tuần gần nhất tính cả tuần này. */
export function meetingsPerWeek(meetings: Meeting[], weeks = 8): Point[] {
  const thisWeek = mondayOf(TODAY)
  return Array.from({ length: weeks }, (_, i) => {
    const start = addDays(thisWeek, (i - weeks + 1) * 7)
    const end = addDays(start, 6)
    const value = meetings.filter((m) => m.date >= start && m.date <= end).length
    return {
      key: start,
      label: i === weeks - 1 ? "Tuần này" : shortDate(start),
      value,
      hint: `${shortDate(start)} – ${shortDate(end)}`,
    }
  })
}

/** Task chưa xong theo hạn: cột đầu là đã quá hạn, sau đó từng ngày từ hôm nay. */
export function deadlinesAhead(tasks: ActionItem[], days = 14): { overdue: number; days: Point[] } {
  const open = tasks.filter((t) => t.status !== "done" && t.deadline)
  return {
    overdue: open.filter(isOverdue).length,
    days: Array.from({ length: days }, (_, i) => {
      const day = addDays(TODAY, i)
      return {
        key: day,
        label: i === 0 ? "Hôm nay" : shortDate(day),
        value: open.filter((t) => t.deadline === day).length,
        hint: shortDate(day),
      }
    }),
  }
}

export function countBy<T, K extends string>(items: T[], keyOf: (item: T) => K, keys: readonly K[]) {
  const counts = Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>
  for (const item of items) {
    const k = keyOf(item)
    if (k in counts) counts[k] += 1
  }
  return counts
}

export const sourceTypes: SourceType[] = ["meeting_link", "in_person", "live_caption", "upload"]

/** Các chặng của một cuộc họp sau khi họp xong, theo thứ tự xử lý. */
export const minutesStages: { label: string; phases: MeetingPhase[] }[] = [
  { label: "Đang xử lý", phases: ["processing"] },
  { label: "Biên bản nháp", phases: ["draft", "awaiting_minutes"] },
  { label: "Chờ duyệt", phases: ["pending_review"] },
  { label: "Đã duyệt", phases: ["completed"] },
]

export type Workload = { id: string; total: number; parts: Record<TaskStatus, number>; overdue: number }

/** Task theo người thực hiện, nhiều việc chưa xong nhất lên đầu. */
export function workloadByAssignee(tasks: ActionItem[], limit = 6): Workload[] {
  const rows = new Map<string, Workload>()
  for (const t of tasks) {
    const id = t.assigneeId ?? ""
    const row = rows.get(id) ?? {
      id,
      total: 0,
      overdue: 0,
      parts: { todo: 0, in_progress: 0, blocked: 0, done: 0 },
    }
    row.total += 1
    row.parts[t.status] += 1
    if (isOverdue(t)) row.overdue += 1
    rows.set(id, row)
  }
  return [...rows.values()]
    .sort((a, b) => b.total - b.parts.done - (a.total - a.parts.done) || b.total - a.total)
    .slice(0, limit)
}
