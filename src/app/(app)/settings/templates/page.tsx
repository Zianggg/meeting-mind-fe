import type { Metadata } from "next"

import { MinutesTemplatesSettings } from "@/components/settings/admin-settings"
import { Guard } from "@/components/shared/guard"

export const metadata: Metadata = { title: "Mẫu biên bản" }

export default function Page() {
  return (
    <Guard need="admin">
      <MinutesTemplatesSettings />
    </Guard>
  )
}
