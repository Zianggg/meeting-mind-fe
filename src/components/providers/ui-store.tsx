"use client"

import { createContext, use, useMemo, useState } from "react"


/** Các hộp thoại dùng chung, mở được từ bất kỳ màn hình nào. */
export type DialogState =
  | { kind: "new-meeting" }
  | { kind: "upload"; meetingId?: string }
  /** Không có meetingId: ghi âm nhanh, tạo cuộc họp mới rồi ghi. */
  | { kind: "record"; meetingId?: string }
  | { kind: "project-member"; projectId: string }
  | { kind: "bot" }
  | { kind: "new-project" }
  | { kind: "invite" }
  | { kind: "share"; meetingId: string }
  | { kind: "ignore-risk"; riskKey: string; title: string }
  | { kind: "block-reason"; taskId: string }
  | { kind: "reject-minutes"; meetingId: string }
  | { kind: "clarify"; reviewId: string }
  | { kind: "answer-clarification"; clarificationId: string }

type UiStore = {
  taskId: string | null
  openTask: (id: string) => void
  closeTask: () => void
  dialog: DialogState | null
  openDialog: (dialog: DialogState) => void
  closeDialog: () => void
}

const UiContext = createContext<UiStore | null>(null)

export function UiProvider({ children }: { children: React.ReactNode }) {
  const [taskId, setTaskId] = useState<string | null>(null)
  const [dialog, setDialog] = useState<DialogState | null>(null)

  const store = useMemo<UiStore>(
    () => ({
      taskId,
      openTask: setTaskId,
      closeTask: () => setTaskId(null),
      dialog,
      openDialog: setDialog,
      closeDialog: () => setDialog(null),
    }),
    [taskId, dialog]
  )

  return <UiContext value={store}>{children}</UiContext>
}

export function useUi() {
  const store = use(UiContext)
  if (!store) throw new Error("useUi phải nằm trong UiProvider")
  return store
}
