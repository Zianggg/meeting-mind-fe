import type { Metadata } from "next"

import { StorageSettings } from "@/components/settings/settings-views"
import { Guard } from "@/components/shared/guard"

export const metadata: Metadata = { title: "Lưu trữ dữ liệu" }

export default function Page() {
  return (
    <Guard need="admin">
      <StorageSettings />
    </Guard>
  )
}
