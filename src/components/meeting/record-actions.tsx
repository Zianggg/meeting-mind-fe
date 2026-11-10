"use client"

import Link from "next/link"

import { useRecording } from "@/components/providers/recording-store"
import { useUi } from "@/components/providers/ui-store"
import { Button } from "@/components/ui/button"
import type { Meeting } from "@/lib/data/types"

/** Cuộc họp trực tiếp chưa có bản ghi: ghi âm ngay trên trình duyệt hoặc tải tệp có sẵn. */
export function canRecord(meeting: Meeting, canCreate: boolean) {
  return canCreate && meeting.sourceType === "in_person" && meeting.phase === "scheduled"
}

export function RecordActions({ meeting }: { meeting: Meeting }) {
  const { openDialog } = useUi()
  const rec = useRecording()
  // Cuộc họp này đã có phiên ghi (sẵn sàng hoặc đang ghi): quay lại màn ghi âm.
  if (rec.session?.meetingId === meeting.id) {
    return (
      <Button asChild variant="destructive">
        <Link href="/record">{rec.phase === "ready" ? "Mở màn ghi âm" : "● Đang ghi · mở màn ghi âm"}</Link>
      </Button>
    )
  }
  return (
    <>
      <Button variant="destructive" onClick={() => openDialog({ kind: "record", meetingId: meeting.id })} disabled={rec.busy}>
        ● Bắt đầu ghi âm
      </Button>
      <Button variant="soft" onClick={() => openDialog({ kind: "upload", meetingId: meeting.id })}>
        Tải tệp ghi âm
      </Button>
    </>
  )
}
