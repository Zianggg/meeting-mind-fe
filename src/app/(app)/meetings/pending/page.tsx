import type { Metadata } from "next"

import { MeetingsList } from "@/components/meetings/meetings-list"
import { Guard } from "@/components/shared/guard"

export const metadata: Metadata = { title: "Chờ duyệt biên bản" }

export default function Page() {
  return (
    <Guard need="review">
      <MeetingsList view="pending" />
    </Guard>
  )
}
