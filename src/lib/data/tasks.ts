import type { Confidence, Priority, ReviewStatus, TaskStatus } from "@/lib/data/types"

export const taskStatusMeta: Record<TaskStatus, { label: string; tone: "default" | "info" | "bad" | "ok"; color: string }> = {
  todo: { label: "Todo", tone: "default", color: "var(--faint)" },
  in_progress: { label: "In Progress", tone: "info", color: "var(--primary)" },
  blocked: { label: "Blocked", tone: "bad", color: "var(--bad)" },
  done: { label: "Done", tone: "ok", color: "var(--ok)" },
}

export const taskStatuses: TaskStatus[] = ["todo", "in_progress", "blocked", "done"]

export const priorityMeta: Record<Priority, { label: string; tone: "bad" | "warn" | "default" }> = {
  high: { label: "Cao", tone: "bad" },
  medium: { label: "Trung bình", tone: "warn" },
  low: { label: "Thấp", tone: "default" },
}

export const reviewStatusMeta: Record<ReviewStatus, { label: string; tone: "ai" | "ok" | "bad" | "warn" | "default" }> = {
  pending: { label: "Đề xuất", tone: "ai" },
  approved: { label: "Đã duyệt", tone: "ok" },
  rejected: { label: "Bị loại", tone: "bad" },
  needs_clarification: { label: "Cần làm rõ", tone: "warn" },
  merged: { label: "Đã gộp", tone: "default" },
}

export const confidenceLabel: Record<Confidence, string> = {
  high: "Cao",
  medium: "Trung bình",
  low: "Thấp",
}
