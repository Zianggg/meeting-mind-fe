import type { Metadata } from "next"

import { MeetingDetail, type MeetingTab } from "@/components/meeting/meeting-detail"

const TABS: MeetingTab[] = ["overview", "transcript", "notes", "minutes", "tasks"]

export const metadata: Metadata = { title: "Cuộc họp" }

export default async function MeetingPage({ params, searchParams }: PageProps<"/meetings/[id]">) {
  const { id } = await params
  const { tab } = await searchParams
  const initialTab = TABS.find((t) => t === tab)

  // key theo tab để điều hướng sang "?tab=" khác trên cùng cuộc họp mở đúng tab.
  return <MeetingDetail key={`${id}-${initialTab ?? ""}`} id={id} initialTab={initialTab} />
}
