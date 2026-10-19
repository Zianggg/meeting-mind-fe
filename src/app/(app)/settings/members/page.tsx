import type { Metadata } from "next"

import { MembersSettings } from "@/components/settings/settings-views"
import { Guard } from "@/components/shared/guard"

export const metadata: Metadata = { title: "Thành viên & quyền" }

export default function Page() {
  return (
    <Guard need="admin">
      <MembersSettings />
    </Guard>
  )
}
