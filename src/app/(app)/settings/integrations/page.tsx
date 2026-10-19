import type { Metadata } from "next"

import { IntegrationSettings } from "@/components/settings/settings-views"
import { Guard } from "@/components/shared/guard"

export const metadata: Metadata = { title: "Tích hợp" }

export default function Page() {
  return (
    <Guard need="admin">
      <IntegrationSettings />
    </Guard>
  )
}
