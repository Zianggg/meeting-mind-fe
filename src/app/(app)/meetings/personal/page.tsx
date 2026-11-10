import type { Metadata } from "next"

import { MeetingsList } from "@/components/meetings/meetings-list"

export const metadata: Metadata = { title: "Ghi âm cá nhân" }

export default function Page() {
  return <MeetingsList view="personal" />
}
