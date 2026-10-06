import {
  CircleEllipsis,
  Eye,
  IdCard,
  Shield,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react"

import { people, type Person } from "@/lib/data/people"

export type WorkspaceRole = "admin" | "pm" | "member" | "viewer"
export type MemberStatus = "active" | "invited" | "disabled"

export type Member = {
  person: Person
  email: string
  role: WorkspaceRole
  title: string
  department: string
  voiceScore: number | null
  status: MemberStatus
  isSelf?: boolean
}

export const roleMeta: Record<
  WorkspaceRole,
  { label: string; icon: LucideIcon; emphasis: boolean }
> = {
  admin: { label: "Workspace Admin", icon: ShieldCheck, emphasis: true },
  pm: { label: "PM / Team Lead", icon: Shield, emphasis: true },
  member: { label: "Member", icon: IdCard, emphasis: false },
  viewer: { label: "Viewer", icon: Eye, emphasis: false },
}

/** Icon cho thành viên chưa nhận lời mời. */
export const pendingRoleIcon = CircleEllipsis

export const statusMeta: Record<MemberStatus, { label: string; dot: string }> = {
  active: { label: "Active", dot: "bg-avatar-teal" },
  invited: { label: "Invited", dot: "bg-tertiary" },
  disabled: { label: "Vô hiệu hoá", dot: "bg-outline" },
}

export const memberStats = {
  total: 28,
  others: 24,
  pendingInvites: 3,
  inviteDeadline: "48h",
  voiceRegistered: 24,
  voicePercent: 85.7,
  voiceMissing: 4,
  speakerModel: "AI Speaker ID v2.4",
  statusCounts: { all: 28, active: 25, invited: 3, disabled: 0 },
}

export const departments = [
  "Bộ phận Sản phẩm",
  "Kỹ thuật & Hạ tầng",
  "Trải nghiệm người dùng",
  "Đảm bảo chất lượng",
  "Kỹ thuật & Giao diện",
]

export const members: Member[] = [
  {
    person: people.myHoang,
    email: "my.hoang@company.com",
    role: "admin",
    title: "Product Lead",
    department: "Bộ phận Sản phẩm",
    voiceScore: 99.8,
    status: "active",
    isSelf: true,
  },
  {
    person: people.tranNam,
    email: "nam.tran@company.com",
    role: "pm",
    title: "Backend Architect",
    department: "Kỹ thuật & Hạ tầng",
    voiceScore: 99.4,
    status: "active",
  },
  {
    person: people.leKhanh,
    email: "khanh.le@company.com",
    role: "member",
    title: "UX Research",
    department: "Trải nghiệm người dùng",
    voiceScore: 98.6,
    status: "active",
  },
  {
    person: people.nguyenLan,
    email: "lan.nguyen@company.com",
    role: "member",
    title: "QA Lead",
    department: "Đảm bảo chất lượng",
    voiceScore: 97.9,
    status: "active",
  },
  {
    person: people.dangTuan,
    email: "tuan.dang@company.com",
    role: "member",
    title: "Frontend Engineer",
    department: "Kỹ thuật & Giao diện",
    voiceScore: null,
    status: "invited",
  },
]
