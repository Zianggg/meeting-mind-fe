import type { Metadata } from "next"

import { InviteView } from "@/components/auth/invite-view"

/** Link mang token riêng của từng người: không lập chỉ mục. */
export const metadata: Metadata = { title: "Lời mời", robots: { index: false, follow: false } }

/** Link trong email mời: /invite?token=… */
export default async function InvitePage({ searchParams }: PageProps<"/invite">) {
  const { token } = await searchParams
  return <InviteView token={typeof token === "string" ? token : ""} />
}
