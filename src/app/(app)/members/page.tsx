import type { Metadata } from "next"
import { AudioLines, Clock, Download, Users } from "lucide-react"

import { InviteMemberDialog } from "@/components/members/invite-member-dialog"
import { MembersTable } from "@/components/members/members-table"
import { PageHeader } from "@/components/shared/page-header"
import { StatCard, StatValue } from "@/components/shared/stat-card"
import { ToastButton } from "@/components/shared/toast-button"
import { AvatarStack } from "@/components/shared/user-avatar"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { memberStats as stats, members } from "@/lib/data/members"

export const metadata: Metadata = { title: "Thành viên & Phân quyền" }

export default function MembersPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Thành viên & Phân quyền"
        actions={
          <>
            <ToastButton
              variant="outline"
              size="xl"
              className="rounded-xl bg-card"
              message="Đã xuất danh sách thành viên"
              description={`${stats.total} thành viên · định dạng CSV`}
            >
              <Download data-icon="inline-start" />
              Xuất danh sách
            </ToastButton>
            <InviteMemberDialog />
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <StatCard label="Tổng số thành viên" icon={Users} iconTone="info">
          <p className="flex items-baseline gap-2">
            <StatValue>{stats.total}</StatValue>
            <span className="text-xs font-semibold text-primary">nhân sự hoạt động</span>
          </p>
          <div className="mt-auto flex items-center gap-3 pt-2">
            <AvatarStack people={members.slice(0, 4).map((member) => member.person)} max={4} />
            <span className="text-xs text-on-surface-variant">
              +{stats.others} thành viên khác
            </span>
          </div>
        </StatCard>

        <StatCard label="Lời mời đang chờ" icon={Clock} iconTone="soft">
          <p className="flex items-baseline gap-2">
            <StatValue>{stats.pendingInvites}</StatValue>
            <span className="text-xs text-on-surface-variant">lời mời chưa nhận</span>
          </p>
          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2 text-xs">
            <span className="flex items-center gap-1.5 text-on-surface-variant">
              <span className="size-1.5 rounded-full bg-primary" />
              Hạn cuối lời mời gần nhất: {stats.inviteDeadline}
            </span>
            <ToastButton
              variant="link"
              size="xs"
              className="h-auto px-0 font-semibold"
              message="Đã gửi lại tất cả lời mời"
              description={`${stats.pendingInvites} email đang chờ phản hồi`}
            >
              Gửi lại tất cả
            </ToastButton>
          </div>
        </StatCard>

        <StatCard label="Mẫu giọng nói đã đăng ký" icon={AudioLines} iconTone="brand">
          <p className="flex items-baseline gap-2">
            <StatValue>
              {stats.voiceRegistered}
              <span className="text-xl font-semibold text-on-surface-variant">
                /{stats.total}
              </span>
            </StatValue>
            <Badge variant="secondary" className="font-semibold">
              {stats.voicePercent}%
            </Badge>
          </p>
          <Progress
            value={stats.voicePercent}
            aria-label="Tỷ lệ thành viên đã đăng ký mẫu giọng nói"
            className="h-2 bg-surface-container"
          />
          <div className="flex items-start justify-between gap-3 text-xs text-on-surface-variant">
            <span>
              {stats.voiceMissing} tài khoản cần thu mẫu giọng nói
            </span>
            <span className="shrink-0 font-mono font-medium text-primary">
              {stats.speakerModel}
            </span>
          </div>
        </StatCard>
      </div>

      <MembersTable />
    </div>
  )
}
