import type { Metadata } from "next"

import { TaskBoard } from "@/components/review/task-board"

export const metadata: Metadata = { title: "Task Board" }

export default function TasksPage() {
  return <TaskBoard />
}
