import type { ActionItem, Meeting } from "@/lib/data/types"

/** Task mẫu cho test; ghi đè trường cần thiết. */
export function task(overrides: Partial<ActionItem> = {}): ActionItem {
  return {
    id: "t1",
    title: "Viết báo cáo",
    projectId: "p1",
    meetingId: "m1",
    assigneeId: "u1",
    deadline: null,
    status: "todo",
    priority: "medium",
    comments: [],
    files: [],
    ...overrides,
  }
}

/** Cuộc họp mẫu cho test. */
export function meeting(overrides: Partial<Meeting> = {}): Meeting {
  return {
    id: "m1",
    title: "Họp tiến độ",
    projectId: "p1",
    date: "2026-10-10",
    time: "09:00",
    durationMin: 60,
    sourceType: "in_person",
    visibility: "project",
    phase: "completed",
    participants: [],
    createdById: "u9",
    ...overrides,
  }
}
