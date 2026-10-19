import type { Metadata } from "next"

import { Guard } from "@/components/shared/guard"
import { WorkPage } from "@/components/work/work-view"

export const metadata: Metadata = { title: "Task tồn" }

export default function Page() {
  return (
    <Guard need="review">
      <WorkPage view="backlog" />
    </Guard>
  )
}
