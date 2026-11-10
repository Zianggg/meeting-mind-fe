"use client"

import { AnswerClarificationDialog, ClarifyDialog } from "@/components/overlays/clarification-dialogs"
import { BotDialog, NewMeetingDialog, UploadDialog } from "@/components/overlays/meeting-dialogs"
import {
  BlockReasonDialog,
  IgnoreRiskDialog,
  InviteDialog,
  AddProjectMemberDialog,
  NewProjectDialog,
  RejectMinutesDialog,
  ShareDialog,
} from "@/components/overlays/misc-dialogs"
import { RecordDialog } from "@/components/overlays/record-dialog"
import { TaskDrawer } from "@/components/overlays/task-drawer"
import { useUi } from "@/components/providers/ui-store"

/** Gắn drawer task và mọi hộp thoại dùng chung vào một chỗ. */
export function OverlayHost() {
  const { dialog, closeDialog } = useUi()

  return (
    <>
      <TaskDrawer />
      {dialog?.kind === "new-meeting" && <NewMeetingDialog onClose={closeDialog} />}
      {dialog?.kind === "upload" && <UploadDialog meetingId={dialog.meetingId} onClose={closeDialog} />}
      {dialog?.kind === "bot" && <BotDialog onClose={closeDialog} />}
      {dialog?.kind === "record" && <RecordDialog meetingId={dialog.meetingId} onClose={closeDialog} />}
      {dialog?.kind === "new-project" && <NewProjectDialog onClose={closeDialog} />}
      {dialog?.kind === "project-member" && <AddProjectMemberDialog projectId={dialog.projectId} onClose={closeDialog} />}
      {dialog?.kind === "invite" && <InviteDialog onClose={closeDialog} />}
      {dialog?.kind === "share" && <ShareDialog meetingId={dialog.meetingId} onClose={closeDialog} />}
      {dialog?.kind === "ignore-risk" && (
        <IgnoreRiskDialog riskKey={dialog.riskKey} title={dialog.title} onClose={closeDialog} />
      )}
      {dialog?.kind === "block-reason" && <BlockReasonDialog taskId={dialog.taskId} onClose={closeDialog} />}
      {dialog?.kind === "reject-minutes" && <RejectMinutesDialog meetingId={dialog.meetingId} onClose={closeDialog} />}
      {dialog?.kind === "clarify" && <ClarifyDialog reviewId={dialog.reviewId} onClose={closeDialog} />}
      {dialog?.kind === "answer-clarification" && (
        <AnswerClarificationDialog clarificationId={dialog.clarificationId} onClose={closeDialog} />
      )}
    </>
  )
}
