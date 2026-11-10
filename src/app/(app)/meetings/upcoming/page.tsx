import type { Metadata } from "next"

import { MeetingsList } from "@/components/meetings/meetings-list"

export const metadata: Metadata = { title: "Lịch họp sắp tới" }

export default function Page() {
  return <MeetingsList view="upcoming" />
}
