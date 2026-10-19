import type { Metadata } from "next"

import { MeetingsList } from "@/components/meetings/meetings-list"
import { Guard } from "@/components/shared/guard"

export const metadata: Metadata = { title: "Ghi âm cá nhân" }

export default function Page() {
  return (
    <Guard need="workspace">
      <MeetingsList view="personal" />
    </Guard>
  )
}
