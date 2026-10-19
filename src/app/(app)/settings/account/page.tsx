import type { Metadata } from "next"

import { AccountSettings } from "@/components/settings/settings-views"

export const metadata: Metadata = { title: "Tài khoản" }

/** Mở cho mọi vai trò, kể cả khách mời. */
export default function Page() {
  return <AccountSettings />
}
