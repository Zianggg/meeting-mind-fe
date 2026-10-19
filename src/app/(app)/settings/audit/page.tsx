import type { Metadata } from "next"

import { AuditSettings } from "@/components/settings/settings-views"
import { Guard } from "@/components/shared/guard"

export const metadata: Metadata = { title: "Nhật ký hoạt động" }

export default function Page() {
  return (
    <Guard need="admin">
      <AuditSettings />
    </Guard>
  )
}
