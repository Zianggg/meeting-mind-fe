import type { Metadata } from "next"

import { RecordView } from "@/components/record/record-view"

export const metadata: Metadata = { title: "Ghi âm" }

export default function RecordPage() {
  return <RecordView />
}
