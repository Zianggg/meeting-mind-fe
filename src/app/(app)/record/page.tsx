import type { Metadata } from "next"

import { RecordView } from "@/components/record/record-view"
import { Guard } from "@/components/shared/guard"

export const metadata: Metadata = { title: "Ghi âm" }

export default function RecordPage() {
  return (
    <Guard need="workspace">
      <RecordView />
    </Guard>
  )
}
