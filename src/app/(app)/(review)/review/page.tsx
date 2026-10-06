import type { Metadata } from "next"

import { ProposalQueue } from "@/components/review/proposal-queue"
import { TaskBoard } from "@/components/review/task-board"

export const metadata: Metadata = { title: "Hàng đợi duyệt AI" }

export default function ReviewPage() {
  return (
    <>
      <ProposalQueue />
      <TaskBoard />
    </>
  )
}
