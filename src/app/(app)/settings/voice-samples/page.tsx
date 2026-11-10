import type { Metadata } from "next"

import { VoiceSamplesSettings } from "@/components/settings/admin-settings"
import { Guard } from "@/components/shared/guard"

export const metadata: Metadata = { title: "Mẫu giọng" }

export default function Page() {
  return (
    <Guard need="admin">
      <VoiceSamplesSettings />
    </Guard>
  )
}
