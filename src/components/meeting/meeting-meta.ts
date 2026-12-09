import { useWorkspace } from "@/components/providers/workspace-store"
import type { BadgeVariant } from "@/components/ui/badge"
import { ME } from "@/lib/data/people"
import type { MinutesStatus, NoteType } from "@/lib/data/types"

/*
 * Nhãn và hook dùng chung giữa các tab cuộc họp, trang ghi âm và đầu trang chi
 * tiết. Đặt riêng (không nằm trong notes-tab / minutes-tab) để ai cần nhãn không
 * kéo theo cả component tab, nhờ vậy các tab nạp theo yêu cầu (next/dynamic) được.
 */

export const noteTypeMeta: Record<NoteType, { label: string; tone: BadgeVariant }> = {
  info: { label: "Thông tin", tone: "default" },
  decision: { label: "Quyết định", tone: "ok" },
  action: { label: "Đầu việc", tone: "info" },
  question: { label: "Câu hỏi", tone: "warn" },
  idea: { label: "Ý tưởng", tone: "ai" },
  clarify: { label: "Cần làm rõ", tone: "warn" },
  mark: { label: "Đánh dấu", tone: "info" },
}

export const minutesStatusLabel: Record<MinutesStatus, string> = {
  draft: "Nháp",
  pending_approval: "Chờ duyệt",
  approved: "Đã duyệt",
}

/** Ghi chú cá nhân của người khác không hiển thị (§6.7). */
export function useVisibleNotes(meetingId: string) {
  const { notes } = useWorkspace()
  return (notes[meetingId] ?? []).filter((n) => n.visibility === "shared" || n.authorId === ME)
}
