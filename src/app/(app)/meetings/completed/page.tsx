import type { Metadata } from "next"

import { MeetingsList } from "@/components/meetings/meetings-list"

export const metadata: Metadata = { title: "Đã hoàn tất" }

export default function Page() {
  return <MeetingsList view="completed" />
}
