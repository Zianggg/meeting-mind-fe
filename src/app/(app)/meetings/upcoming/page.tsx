import type { Metadata } from "next"

import { MeetingsList } from "@/components/meetings/meetings-list"
import { Guard } from "@/components/shared/guard"

export const metadata: Metadata = { title: "Lịch họp sắp tới" }

export default function Page() {
  return (
    <Guard need="workspace">
      <MeetingsList view="upcoming" />
    </Guard>
  )
}
