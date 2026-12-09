"use client"

import dynamic from "next/dynamic"

import { TaskDrawer } from "@/components/overlays/task-drawer"
import { useUi } from "@/components/providers/ui-store"

/*
 * Hộp thoại chỉ cần khi người dùng bấm mở, nên mỗi tệp hộp thoại là một chunk
 * riêng (next/dynamic), không nằm trong bundle đầu mà mọi trang trong app phải tải.
 * Chunk tải khi `dialog.kind` tương ứng được bật lần đầu; các hộp thoại chung một
 * tệp dùng chung một chunk. Không cần fallback: hộp thoại hiện ra khi chunk về
 * (lần đầu, thường vài chục ms), không có nội dung sai nào hiện trước.
 */
const NewMeetingDialog = dynamic(() => import("@/components/overlays/meeting-dialogs").then((m) => m.NewMeetingDialog))
const UploadDialog = dynamic(() => import("@/components/overlays/meeting-dialogs").then((m) => m.UploadDialog))
const BotDialog = dynamic(() => import("@/components/overlays/meeting-dialogs").then((m) => m.BotDialog))
const RecordDialog = dynamic(() => import("@/components/overlays/record-dialog").then((m) => m.RecordDialog))
const NewProjectDialog = dynamic(() => import("@/components/overlays/misc-dialogs").then((m) => m.NewProjectDialog))
const AddProjectMemberDialog = dynamic(() =>
  import("@/components/overlays/misc-dialogs").then((m) => m.AddProjectMemberDialog)
)
const InviteDialog = dynamic(() => import("@/components/overlays/misc-dialogs").then((m) => m.InviteDialog))
const ShareDialog = dynamic(() => import("@/components/overlays/misc-dialogs").then((m) => m.ShareDialog))
const IgnoreRiskDialog = dynamic(() => import("@/components/overlays/misc-dialogs").then((m) => m.IgnoreRiskDialog))
const BlockReasonDialog = dynamic(() => import("@/components/overlays/misc-dialogs").then((m) => m.BlockReasonDialog))
const RejectMinutesDialog = dynamic(() =>
  import("@/components/overlays/misc-dialogs").then((m) => m.RejectMinutesDialog)
)
const ClarifyDialog = dynamic(() => import("@/components/overlays/clarification-dialogs").then((m) => m.ClarifyDialog))
const AnswerClarificationDialog = dynamic(() =>
  import("@/components/overlays/clarification-dialogs").then((m) => m.AnswerClarificationDialog)
)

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
