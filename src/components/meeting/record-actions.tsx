"use client"

import Link from "next/link"

import { useRecording } from "@/components/providers/recording-store"
import { useUi } from "@/components/providers/ui-store"
import { Button } from "@/components/ui/button"
import type { Meeting } from "@/lib/data/types"
import type { Access } from "@/lib/permissions"

/**
 * Cuộc họp trực tiếp chưa chốt biên bản: ai cũng tự ghi âm trên trình duyệt
 * hoặc tải tệp của mình lên. Mỗi người ghi có transcript và biên bản nháp riêng.
 */
export function canRecord(meeting: Meeting, access: Access) {
  return (
    access.canRecordMeeting(meeting) &&
    (meeting.sourceType === "in_person" || meeting.sourceType === "upload") &&
    // Xử lý xong vẫn ghi tiếp được (mỗi lần ghi là một phiên ghi âm riêng); chỉ
    // khi biên bản đã được duyệt thì cuộc họp mới khép lại.
    meeting.minutesStatus !== "approved" &&
    meeting.phase !== "bot_scheduled"
  )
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
      {/* Cuộc họp nhập bản ghi (tải tệp lên) không ghi âm trực tiếp: chỉ tải thêm tệp. */}
      {meeting.sourceType !== "upload" && (
        <Button variant="destructive" onClick={() => openDialog({ kind: "record", meetingId: meeting.id })} disabled={rec.busy}>
          ● Bắt đầu ghi âm
        </Button>
      )}
      <Button variant="soft" onClick={() => openDialog({ kind: "upload", meetingId: meeting.id })}>
        Tải tệp ghi âm
      </Button>
    </>
  )
}
