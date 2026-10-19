"use client"

import Link from "next/link"
import { Lock } from "lucide-react"
import { toast } from "sonner"

import { useWorkspace } from "@/components/providers/workspace-store"
import { EmptyState } from "@/components/shared/empty-state"
import { Panel } from "@/components/shared/panel"
import { Button } from "@/components/ui/button"
import { homeFor } from "@/lib/navigation"
import type { Access } from "@/lib/permissions"

export function NoAccess({
  title = "Bạn chưa có quyền xem trang này",
  description,
  requestable,
}: {
  title?: string
  description?: string
  /** Hiện nút xin quyền đọc gửi tới PM. */
  requestable?: boolean
}) {
  const { access } = useWorkspace()
  return (
    <Panel>
      <EmptyState icon={Lock} title={title} description={description} className="py-17">
        <Button asChild variant="soft">
          <Link href={homeFor(access)}>Về trang chính</Link>
        </Button>
        {requestable && <Button onClick={() => toast.success("Đã gửi yêu cầu cấp quyền đọc tới PM")}>Yêu cầu quyền đọc</Button>}
      </EmptyState>
    </Panel>
  )
}

const rules = {
  /** Mọi thành viên workspace, trừ khách mời. */
  workspace: (a: Access) => !a.isGuest,
  guest: (a: Access) => a.isGuest,
  /** Có ít nhất một project để duyệt (PM hoặc Admin). */
  review: (a: Access) => a.canReview,
  admin: (a: Access) => a.canAdminWorkspace,
}

export type GuardRule = keyof typeof rules

/** Ẩn nội dung trang khi vai trò hiện tại không được phép (§13.10). */
export function Guard({ need, children }: { need: GuardRule; children: React.ReactNode }) {
  const { access } = useWorkspace()
  return rules[need](access) ? children : <NoAccess />
}
