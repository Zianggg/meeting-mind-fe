import type { Metadata } from "next"

import { Guard } from "@/components/shared/guard"
import { WorkPage } from "@/components/work/work-view"

export const metadata: Metadata = { title: "Task board" }

export default function Page() {
  return (
    <Guard need="workspace">
      <WorkPage view="board" />
    </Guard>
  )
}
