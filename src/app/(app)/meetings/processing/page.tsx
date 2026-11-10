import type { Metadata } from "next"

import { MeetingsList } from "@/components/meetings/meetings-list"

export const metadata: Metadata = { title: "Đang xử lý" }

export default function Page() {
  return <MeetingsList view="processing" />
}
