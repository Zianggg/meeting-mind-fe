"use client"

import { cn } from "cn"

import { useWorkspace } from "@/components/providers/workspace-store"
import { Badge } from "@/components/ui/badge"
import type { MeetingRecordInfo } from "@/lib/api/live"
import type { Meeting } from "@/lib/data/types"

const statusTag: Record<string, string> = {
  draft: "Nháp",
  pending_approval: "Chờ duyệt",
  approved: "Đã duyệt",
}

/** Ghi âm nhiều lần thì đánh số: "Bản ghi của tôi 2". */
const recordName = (r: MeetingRecordInfo, many: boolean) =>
  `${r.mine ? "Bản ghi của tôi" : r.recordedByName}${many ? ` ${r.recordingNo}` : ""}`

/**
 * Các bản ghi của cuộc họp mình xem được — mỗi người ghi âm một bản: của mình,
 * của thư ký, bản đã duyệt; người duyệt thấy mọi bản. Chọn bản nào thì tab
 * Transcript và Biên bản cùng hiện bản đó.
 */
export function RecordPicker({ meeting }: { meeting: Meeting }) {
  const { records, selectRecord } = useWorkspace()
  const rec = records[meeting.id]
  if (!rec?.list.length) return null

  return (
    <div className="mb-3.5 flex flex-wrap items-center gap-2 text-[13px]">
      <span className="font-semibold text-muted-foreground">Bản ghi</span>
      {rec.list.map((r) => {
        const active = r.id === rec.selectedId
        return (
          <button
            key={r.id}
            type="button"
            aria-pressed={active}
            onClick={() => !active && selectRecord(meeting.id, r.id)}
            className={cn(
              "flex items-center gap-1.5 rounded-full border px-3 py-1.25 font-semibold transition-colors",
              active
                ? "border-primary-pastel bg-primary-soft text-primary-text"
                : "bg-background text-foreground hover:bg-muted"
            )}
          >
            {recordName(r, rec.list.filter((x) => x.recordedById === r.recordedById).length > 1)}
            {r.official ? (
              <Badge variant="ok" dot={false}>
                Đã duyệt
              </Badge>
            ) : (
              r.minutesStatus && (
                <Badge variant={r.minutesStatus === "pending_approval" ? "warn" : "default"} dot={false}>
                  {statusTag[r.minutesStatus]}
                </Badge>
              )
            )}
            {r.designated && (
              <Badge variant="info" dot={false} title="Người được chỉ định ghi âm: ai tham dự cũng xem được transcript sau khi PM duyệt">
                Thư ký
              </Badge>
            )}
          </button>
        )
      })}
    </div>
  )
}

/** Bản ghi đang mở của cuộc họp (nếu có). */
export function useSelectedRecord(meetingId: string) {
  const { records } = useWorkspace()
  const rec = records[meetingId]
  return rec?.list.find((r) => r.id === rec.selectedId) ?? null
}
