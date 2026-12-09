"use client"

/**
 * Trạng thái mở/đóng của hộp thoại và drawer task, dùng Zustand thay cho Context:
 * - Phần lớn màn hình chỉ cần action (`openDialog`, `openTask`), lấy qua selector
 *   thì không vẽ lại khi hộp thoại mở/đóng; chỉ OverlayHost, TaskDrawer (đọc
 *   `dialog`, `taskId`) vẽ lại.
 * - Không cần Provider bọc; mở được hộp thoại từ ngoài React
 *   (`useUiStore.getState().openDialog(...)`), ví dụ trong callback sau khi gọi API.
 */

import { create } from "zustand"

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

export type UiState = {
  /** Task đang mở trong drawer. */
  taskId: string | null
  openTask: (id: string) => void
  closeTask: () => void
  /** Hộp thoại đang mở (mỗi lúc một hộp). */
  dialog: DialogState | null
  openDialog: (dialog: DialogState) => void
  closeDialog: () => void
  /** Đóng hết, dùng khi rời app (đăng xuất, hết phiên). */
  resetUi: () => void
}

export const useUiStore = create<UiState>()((set) => ({
  taskId: null,
  openTask: (taskId) => set({ taskId }),
  closeTask: () => set({ taskId: null }),
  dialog: null,
  openDialog: (dialog) => set({ dialog }),
  closeDialog: () => set({ dialog: null }),
  resetUi: () => set({ taskId: null, dialog: null }),
}))

/**
 * Toàn bộ state + action như bản Context cũ (vẽ lại khi hộp thoại/drawer đổi).
 * Chỉ cần action thì dùng `useUiStore((s) => s.openDialog)`.
 */
export function useUi(): UiState {
  return useUiStore()
}
