"use client"

import { useUi } from "@/components/providers/ui-store"
import { Button } from "@/components/ui/button"
import { DEMO_TODAY } from "@/lib/data/meetings"
import type { Meeting } from "@/lib/data/types"

/** Ghi âm được khi cuộc họp trực tiếp diễn ra hôm nay và người xem được tạo cuộc họp. */
export function canRecordNow(meeting: Meeting, canCreate: boolean) {
  return canCreate && meeting.phase === "scheduled" && meeting.date === DEMO_TODAY && meeting.sourceType === "in_person"
}

export function RecordActions({ meeting }: { meeting: Meeting }) {
  const { openDialog } = useUi()
  return (
    <>
      <Button onClick={() => openDialog({ kind: "record-setup", preset: { kind: "meeting", meetingId: meeting.id } })}>
        ● Bắt đầu ghi âm
      </Button>
      <Button variant="soft" onClick={() => openDialog({ kind: "upload", meetingId: meeting.id })}>
        Tải tệp
      </Button>
    </>
  )
}
