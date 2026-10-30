import { ME } from "@/lib/data/people"
import { projects } from "@/lib/data/projects"
import type { ActionItem, DemoRole, Meeting, ProjectRole, WorkspaceRole } from "@/lib/data/types"

/**
 * Phân quyền theo vai trò kết hợp phạm vi tài nguyên (PROJECT_OVERVIEW §13).
 * Quyền của người dùng = quyền workspace + quyền trong từng project + điều kiện
 * bổ sung (người tạo, assignee…). Backend mới là nơi quyết định; ở đây chỉ dùng
 * để ẩn/hiện thao tác cho khớp ma trận quyền.
 */

export const demoRoles: Record<
  DemoRole,
  { label: string; hint: string; letter: string; tone: string; workspaceRole: WorkspaceRole | "GUEST" }
> = {
  admin: {
    label: "Admin workspace",
    hint: "Owner/Admin: quản trị thành viên, tích hợp, lưu trữ",
    letter: "A",
    tone: "bg-[#EFEAFF] text-[#6A4FE0]",
    workspaceRole: "ADMIN",
  },
  pm: {
    label: "Project Manager",
    hint: "PM ở Mobile App, Cổng thanh toán, Web bán hàng; Member ở Web Admin",
    letter: "P",
    tone: "bg-[#E3ECFF] text-[#2E5DCC]",
    workspaceRole: "MEMBER",
  },
  member: {
    label: "Thành viên",
    hint: "Member ở các project được thêm vào",
    letter: "T",
    tone: "bg-[#DFF3EA] text-[#1F8F5E]",
    workspaceRole: "MEMBER",
  },
  guest: {
    label: "Khách mời",
    hint: "Chỉ xem cuộc họp và tài liệu được chia sẻ",
    letter: "K",
    tone: "bg-[#FFF1DA] text-[#B26A0A]",
    workspaceRole: "GUEST",
  },
}

export type Access = ReturnType<typeof createAccess>

export function createAccess(role: DemoRole) {
  const isAdmin = role === "admin"
  const isGuest = role === "guest"

  const projectRole = (projectId: string | null): ProjectRole | null => {
    if (!projectId || isGuest) return null
    const membership = projects.find((p) => p.id === projectId)?.members.find((m) => m.userId === ME)
    if (!membership) return null
    // Góc nhìn "Thành viên": mọi membership của My hạ xuống MEMBER.
    return role === "member" ? "MEMBER" : membership.role
  }

  const canViewProject = (projectId: string) => isAdmin || projectRole(projectId) !== null
  const canManageProject = (projectId: string | null) =>
    projectId ? isAdmin || projectRole(projectId) === "PM" : false

  const canViewMeeting = (meeting: Meeting) => {
    // Danh sách từ backend đã lọc theo quyền thật; không xét lại bằng dữ liệu mẫu.
    if (meeting.serverChecked) return true
    if (isGuest) return false
    // Meeting cá nhân: chỉ người tạo xem được, kể cả Admin (§13.4).
    if (meeting.visibility === "private" || !meeting.projectId) return meeting.createdById === ME
    if (!canViewProject(meeting.projectId)) return false
    if (meeting.visibility === "participants" && !isAdmin && !canManageProject(meeting.projectId)) {
      return meeting.participants.some((p) => p.userId === ME)
    }
    return true
  }

  /** Duyệt biên bản, duyệt/loại đề xuất AI, chạy lại AI (§13.5). */
  const canManageMeeting = (meeting: Meeting) =>
    meeting.projectId ? canManageProject(meeting.projectId) : meeting.createdById === ME

  /** Sửa transcript, gán tên người nói: PM/Admin hoặc người tạo cuộc họp (§13.4). */
  const canEditTranscript = (meeting: Meeting) =>
    canManageMeeting(meeting) || (meeting.createdById === ME && canViewMeeting(meeting))

  /**
   * Task của cuộc họp không thuộc dự án (chỉ có ở dữ liệu backend): giao diện
   * không đủ thông tin quyền theo cuộc họp, để backend quyết định khi gọi.
   */
  const standaloneTask = (task: ActionItem) => !!task.serverChecked && !task.projectId

  /** Cập nhật trạng thái: PM/Admin hoặc assignee (§13.6). */
  const canUpdateTaskStatus = (task: ActionItem) =>
    standaloneTask(task) ||
    canManageProject(task.projectId) ||
    (task.assigneeId === ME && projectRole(task.projectId) === "MEMBER")

  /** Gán người, đổi deadline/priority: chỉ PM/Admin. */
  const canPlanTask = (task: ActionItem) => standaloneTask(task) || canManageProject(task.projectId)

  const visibleProjectIds = projects.filter((p) => canViewProject(p.id)).map((p) => p.id)
  const managedProjectIds = projects.filter((p) => canManageProject(p.id)).map((p) => p.id)

  return {
    role,
    isAdmin,
    isGuest,
    workspaceRole: demoRoles[role].workspaceRole,
    projectRole,
    canViewProject,
    canManageProject,
    canViewMeeting,
    canManageMeeting,
    canEditTranscript,
    canUpdateTaskStatus,
    canPlanTask,
    visibleProjectIds,
    managedProjectIds,
    /** Có ít nhất một project để duyệt → hiện mục duyệt trên menu. */
    // Admin duyệt được cả cuộc họp không thuộc dự án nào (chỉ có ở dữ liệu thật).
    canReview: isAdmin || managedProjectIds.length > 0,
    /** Viewer/khách không tạo cuộc họp hay upload (§13.4). */
    canCreateMeeting: !isGuest,
    /** Tạo project chỉ Owner/Admin (§13.3). */
    canCreateProject: isAdmin,
    /** Các trang cấu hình workspace (§13.2, §13.7). */
    canAdminWorkspace: isAdmin,
  }
}
