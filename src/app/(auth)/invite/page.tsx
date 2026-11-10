import type { Metadata } from "next"

import { InviteView } from "@/components/auth/invite-view"

export const metadata: Metadata = { title: "Lời mời" }

/** Link trong email mời: /invite?token=… */
export default async function InvitePage({ searchParams }: PageProps<"/invite">) {
  const { token } = await searchParams
  return <InviteView token={typeof token === "string" ? token : ""} />
}
