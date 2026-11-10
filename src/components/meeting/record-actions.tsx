"use client"

import { useRecording } from "@/components/providers/recording-store"
import { useUi } from "@/components/providers/ui-store"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { Meeting } from "@/lib/data/types"

/** Cuộc họp trực tiếp chưa có bản ghi: ghi âm ngay trên trình duyệt hoặc tải tệp có sẵn. */
export function canRecord(meeting: Meeting, canCreate: boolean) {
  return canCreate && meeting.sourceType === "in_person" && meeting.phase === "scheduled"
}

export function RecordActions({ meeting }: { meeting: Meeting }) {
  const { openDialog } = useUi()
  const rec = useRecording()
  if (rec.session?.meetingId === meeting.id) {
    return <Badge variant="bad">{rec.phase === "uploading" ? "Đang tải bản ghi lên…" : "● Đang ghi âm"}</Badge>
  }
  return (
    <>
      <Button variant="destructive" onClick={() => openDialog({ kind: "record", meetingId: meeting.id })} disabled={rec.active}>
        ● Bắt đầu ghi âm
      </Button>
      <Button variant="soft" onClick={() => openDialog({ kind: "upload", meetingId: meeting.id })}>
        Tải tệp ghi âm
      </Button>
    </>
  )
}
