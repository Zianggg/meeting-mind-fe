"use client"

import { ChevronDown } from "lucide-react"
import { cn } from "cn"

import { useWorkspace } from "@/components/providers/workspace-store"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { MeetingRecordInfo } from "@/lib/api/live"
import type { Meeting } from "@/lib/data/types"

const statusTag: Record<string, string> = {
  draft: "Nháp",
  pending_approval: "Chờ duyệt",
  approved: "Đã duyệt",
}

/** Nhóm bản ghi thành tab nhỏ: của mình, của thư ký, của người khác (người duyệt mới thấy). */
type Group = "mine" | "secretary" | "others"

const groupOf = (r: MeetingRecordInfo): Group => (r.mine ? "mine" : r.designated ? "secretary" : "others")

const statusOf = (r: MeetingRecordInfo) =>
  r.official ? "Đã duyệt" : r.minutesStatus ? statusTag[r.minutesStatus] : undefined

/** Tên một phiên trong danh sách thả xuống: "Phiên ghi âm 2 · Nháp". */
const optionName = (r: MeetingRecordInfo) =>
  [r.mine ? `Phiên ghi âm ${r.recordingNo}` : `${r.recordedByName} · phiên ghi âm ${r.recordingNo}`, statusOf(r)]
    .filter(Boolean)
    .join(" · ")

/** Phiên đang xem, ghi gọn trên tab: "Phiên 2 · Nháp" / "Lan · phiên 1 · Chờ duyệt". */
const sessionName = (r: MeetingRecordInfo) =>
  [r.mine ? `Phiên ${r.recordingNo}` : `${r.recordedByName} · phiên ${r.recordingNo}`, statusOf(r)].filter(Boolean).join(" · ")

/**
 * Các bản ghi của cuộc họp mình xem được, mỗi lần ghi âm là một phiên. Hai tab
 * nhỏ "của tôi" / "của thư ký" (thêm "người khác" khi mình là người duyệt), mỗi
 * tab bấm vào là sổ xuống danh sách phiên (gồm cả bản nháp). Chọn phiên nào thì tab Transcript và
 * Biên bản cùng hiện phiên đó.
 */
export function RecordPicker({ meeting }: { meeting: Meeting }) {
  const { records, selectRecord } = useWorkspace()
  const rec = records[meeting.id]
  if (!rec?.list.length) return null

  const selected = rec.list.find((r) => r.id === rec.selectedId) ?? rec.list[0]
  const active = groupOf(selected)
  const iAmSecretary = rec.list.some((r) => r.mine && r.designated)
  const groups = (
    [
      { key: "mine", label: iAmSecretary ? "Phiên ghi âm của tôi (thư ký)" : "Phiên ghi âm của tôi" },
      { key: "secretary", label: "Phiên ghi âm của thư ký" },
      { key: "others", label: "Phiên ghi âm người khác" },
    ] as const
  )
    .map((g) => ({ ...g, items: rec.list.filter((r) => groupOf(r) === g.key) }))
    .filter((g) => g.items.length)

  return (
    <div className="mb-3.5 flex flex-wrap items-center gap-2 text-[13px]">
      <div className="flex flex-wrap rounded-full bg-muted p-0.5" role="tablist" aria-label="Phiên ghi âm">
        {groups.map((g) => {
          const on = g.key === active
          return (
            <DropdownMenu key={g.key}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  role="tab"
                  aria-selected={on}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                    on ? "bg-background text-primary-text shadow-sm" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {g.label}
                  {/* Tab đang mở ghi luôn phiên đang xem để khỏi cần ô chọn riêng. */}
                  {on ? (
                    <span className="font-medium text-foreground">· {sessionName(selected)}</span>
                  ) : (
                    <span className="ml-0.5 text-faint">{g.items.length}</span>
                  )}
                  <ChevronDown className="size-3.5 opacity-70" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="min-w-60">
                <DropdownMenuRadioGroup
                  value={on ? selected.id : ""}
                  onValueChange={(id) => id !== selected.id && selectRecord(meeting.id, id)}
                >
                  {g.items.map((r) => (
                    <DropdownMenuRadioItem key={r.id} value={r.id}>
                      {optionName(r)}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          )
        })}
      </div>
      {selected.designated && (
        <Badge variant="info" dot={false} title="Người được chỉ định ghi âm: ai tham dự cũng xem được transcript sau khi PM duyệt">
          Thư ký
        </Badge>
      )}
    </div>
  )
}

/** Bản ghi đang mở của cuộc họp (nếu có). */
export function useSelectedRecord(meetingId: string) {
  const { records } = useWorkspace()
  const rec = records[meetingId]
  return rec?.list.find((r) => r.id === rec.selectedId) ?? null
}
