"use client"

import { BotDialog, NewMeetingDialog, UploadDialog } from "@/components/overlays/meeting-dialogs"
import {
  BlockReasonDialog,
  DocumentDialog,
  IgnoreRiskDialog,
  InviteDialog,
  NewProjectDialog,
  ShareDialog,
} from "@/components/overlays/misc-dialogs"
import { FinishingDialog, RecordSetupDialog, StopRecordingDialog } from "@/components/overlays/recording-dialogs"
import { TaskDrawer } from "@/components/overlays/task-drawer"
import { useUi } from "@/components/providers/ui-store"

/** Gắn drawer task và mọi hộp thoại dùng chung vào một chỗ. */
export function OverlayHost() {
  const { dialog, closeDialog } = useUi()

  return (
    <>
      <TaskDrawer />
      <FinishingDialog />
      {dialog?.kind === "new-meeting" && <NewMeetingDialog onClose={closeDialog} />}
      {dialog?.kind === "upload" && <UploadDialog meetingId={dialog.meetingId} onClose={closeDialog} />}
      {dialog?.kind === "bot" && <BotDialog onClose={closeDialog} />}
      {dialog?.kind === "new-project" && <NewProjectDialog onClose={closeDialog} />}
      {dialog?.kind === "invite" && <InviteDialog projectId={dialog.projectId} onClose={closeDialog} />}
      {dialog?.kind === "record-setup" && <RecordSetupDialog preset={dialog.preset} onClose={closeDialog} />}
      {dialog?.kind === "stop-recording" && <StopRecordingDialog onClose={closeDialog} />}
      {dialog?.kind === "share" && <ShareDialog meetingId={dialog.meetingId} onClose={closeDialog} />}
      {dialog?.kind === "document" && <DocumentDialog name={dialog.name} onClose={closeDialog} />}
      {dialog?.kind === "ignore-risk" && (
        <IgnoreRiskDialog riskKey={dialog.riskKey} title={dialog.title} onClose={closeDialog} />
      )}
      {dialog?.kind === "block-reason" && <BlockReasonDialog taskId={dialog.taskId} onClose={closeDialog} />}
    </>
  )
}
