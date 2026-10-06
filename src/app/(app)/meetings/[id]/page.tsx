import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { DeviceCard } from "@/components/meeting-detail/device-card"
import { SessionProvider } from "@/components/meeting-detail/session-context"
import { SessionHeader } from "@/components/meeting-detail/session-header"
import { SidePanel } from "@/components/meeting-detail/side-panel"
import { TranscriptPanel } from "@/components/meeting-detail/transcript-panel"
import { RagBanner } from "@/components/shared/rag-banner"
import { findMeeting, meetingIds } from "@/lib/data/meetings"

export function generateStaticParams() {
  return meetingIds.map((id) => ({ id }))
}

export async function generateMetadata({
  params,
}: PageProps<"/meetings/[id]">): Promise<Metadata> {
  const { id } = await params
  return { title: findMeeting(id)?.title ?? "Không tìm thấy cuộc họp" }
}

export default async function MeetingDetailPage({ params }: PageProps<"/meetings/[id]">) {
  const { id } = await params
  const meeting = findMeeting(id)
  if (!meeting) notFound()

  return (
    <SessionProvider initialStatus={meeting.status} initialElapsed={meeting.elapsed}>
      <div className="flex flex-col gap-6">
        <SessionHeader meeting={meeting} />
        <DeviceCard />
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,370px)]">
          <TranscriptPanel />
          <SidePanel />
        </div>
        <RagBanner />
      </div>
    </SessionProvider>
  )
}
