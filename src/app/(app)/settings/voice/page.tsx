import type { Metadata } from "next"

import { VoiceSettings } from "@/components/settings/settings-views"
import { Guard } from "@/components/shared/guard"

export const metadata: Metadata = { title: "Mẫu giọng" }

export default function Page() {
  return (
    <Guard need="admin">
      <VoiceSettings />
    </Guard>
  )
}
