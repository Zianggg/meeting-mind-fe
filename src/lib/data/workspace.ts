import type { WorkspaceRole } from "@/lib/data/types"

/** Thành viên workspace (workspace_members). PM là vai trò trong project, không ở đây. */
export type WorkspaceMember = {
  userId: string
  role: WorkspaceRole | "GUEST"
  status: "active" | "invited" | "disabled"
}

/** Thành viên workspace, nạp từ backend (registerPeople trong adapters.ts). */
export const workspaceMembers: WorkspaceMember[] = []

export const workspaceRoleMeta: Record<WorkspaceMember["role"], { label: string; tone: "ai" | "info" | "default" | "warn" }> = {
  OWNER: { label: "Owner", tone: "ai" },
  ADMIN: { label: "Admin", tone: "ai" },
  MEMBER: { label: "Member", tone: "info" },
  VIEWER: { label: "Viewer", tone: "default" },
  GUEST: { label: "Khách mời", tone: "warn" },
}
