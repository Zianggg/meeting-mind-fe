import type { Metadata } from "next"

import { InvitedView } from "@/components/guest/invited-view"
import { Guard } from "@/components/shared/guard"

export const metadata: Metadata = { title: "Cuộc họp được mời" }

export default function InvitedPage() {
  return (
    <Guard need="guest">
      <InvitedView />
    </Guard>
  )
}
