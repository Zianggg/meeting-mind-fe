import type { Discipline, Project, ProjectStatus } from "@/lib/data/types"

/** Dự án của workspace, nạp từ backend (adapters.ts). */
export const projects: Project[] = []

/** Màu và tên dùng cho ghi âm cá nhân (meeting không thuộc project). */
export const personalProject = { name: "Cá nhân", color: "#9AA5BD", key: "—" }

export function getProject(id: string | null) {
  return id ? projects.find((p) => p.id === id) : undefined
}

export function projectPm(project: Project) {
  return project.members.find((m) => m.role === "PM")?.userId ?? ""
}

export const projectStatusLabel: Record<ProjectStatus, string> = {
  active: "Đang hoạt động",
  archived: "Đã lưu trữ",
}

export const disciplineLabel: Record<Discipline, string> = {
  BACKEND: "Backend",
  FRONTEND: "Frontend",
  QA: "QA",
  BA: "BA",
  DESIGN: "Designer",
  CLIENT: "Khách hàng",
}

export const minutesTemplates = ["Họp tiến độ", "Lập kế hoạch", "Họp khách hàng", "Tổng kết"]
