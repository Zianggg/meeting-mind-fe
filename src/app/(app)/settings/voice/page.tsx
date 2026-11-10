import type { Metadata } from "next"

import { VoiceSettings } from "@/components/settings/voice-settings"

export const metadata: Metadata = { title: "Giọng nói của tôi" }

export default function Page() {
  return <VoiceSettings />
}
