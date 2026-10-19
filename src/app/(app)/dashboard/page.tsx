import type { Metadata } from "next"

import { DashboardView } from "@/components/dashboard/dashboard-view"
import { Guard } from "@/components/shared/guard"

export const metadata: Metadata = { title: "Tổng quan" }

export default function DashboardPage() {
  return (
    <Guard need="workspace">
      <DashboardView />
    </Guard>
  )
}
