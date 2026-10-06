import type { Metadata } from "next"

import { RiskList } from "@/components/risks/risk-list"

export const metadata: Metadata = { title: "Cảnh báo rủi ro" }

export default function RisksPage() {
  return <RiskList />
}
