import type { Metadata } from "next"

import { ActivityLogSettings } from "@/components/settings/admin-settings"
import { Guard } from "@/components/shared/guard"

export const metadata: Metadata = { title: "Nhật ký hoạt động" }

export default function Page() {
  return (
    <Guard need="admin">
      <ActivityLogSettings />
    </Guard>
  )
}
