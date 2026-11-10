import type { Metadata } from "next"

import { WorkPage } from "@/components/work/work-view"

export const metadata: Metadata = { title: "Task board" }

export default function Page() {
  return <WorkPage view="board" />
}
