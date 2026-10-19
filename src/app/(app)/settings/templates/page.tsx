import type { Metadata } from "next"

import { TemplateSettings } from "@/components/settings/settings-views"
import { Guard } from "@/components/shared/guard"

export const metadata: Metadata = { title: "Mẫu biên bản" }

export default function Page() {
  return (
    <Guard need="admin">
      <TemplateSettings />
    </Guard>
  )
}
