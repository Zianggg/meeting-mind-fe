import type { Metadata } from "next"

import { ClarificationsView } from "@/components/work/clarifications-view"

export const metadata: Metadata = { title: "Yêu cầu làm rõ" }

export default function Page() {
  return <ClarificationsView />
}
