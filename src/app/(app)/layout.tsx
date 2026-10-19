import { cookies } from "next/headers"

import { AppShell } from "@/components/layout/app-shell"
import { ROLE_COOKIE, parseRole } from "@/lib/session"

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const role = parseRole((await cookies()).get(ROLE_COOKIE)?.value) ?? "pm"
  return <AppShell initialRole={role}>{children}</AppShell>
}
