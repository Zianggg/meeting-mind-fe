import type { Discipline, Project, ProjectStatus } from "@/lib/data/types"

export const projects: Project[] = [
  {
    id: "mob",
    name: "Mobile App",
    key: "MOB",
    description: "Ứng dụng di động cho khách hàng cuối.",
    status: "active",
    color: "#5B8DEF",
    jiraKey: "MOB",
    minutesTemplate: "Họp tiến độ",
    members: [
      { userId: "my", role: "PM" },
      { userId: "nam", role: "MEMBER", discipline: "BACKEND" },
      { userId: "lan", role: "MEMBER", discipline: "QA" },
      { userId: "phuc", role: "MEMBER", discipline: "FRONTEND" },
      { userId: "ha", role: "MEMBER", discipline: "DESIGN" },
    ],
  },
  {
    id: "web",
    name: "Web Admin",
    key: "WEB",
    description: "Trang quản trị nội bộ.",
    status: "active",
    color: "#9B87F5",
    jiraKey: "WEB",
    minutesTemplate: "Họp tiến độ",
    // My là PM ở Mobile App nhưng chỉ là thành viên ở đây (PROJECT_OVERVIEW §13).
    members: [
      { userId: "hung", role: "PM", discipline: "FRONTEND" },
      { userId: "my", role: "MEMBER" },
      { userId: "phuc", role: "MEMBER", discipline: "FRONTEND" },
      { userId: "lan", role: "MEMBER", discipline: "QA" },
      { userId: "nam", role: "MEMBER", discipline: "BACKEND" },
    ],
  },
  {
    id: "pay",
    name: "Cổng thanh toán",
    key: "PAY",
    description: "Kết nối ngân hàng và đối soát giao dịch.",
    status: "active",
    color: "#3DB3A3",
    minutesTemplate: "Lập kế hoạch",
    members: [
      { userId: "my", role: "PM" },
      { userId: "tuan", role: "MEMBER", discipline: "BACKEND" },
      { userId: "nam", role: "MEMBER", discipline: "BACKEND" },
      { userId: "thao", role: "MEMBER", discipline: "BA" },
    ],
  },
  {
    id: "data",
    name: "Data Platform",
    key: "DATA",
    description: "Pipeline dữ liệu sự kiện.",
    status: "active",
    color: "#EE9F5A",
    minutesTemplate: "Họp tiến độ",
    members: [
      { userId: "thao", role: "PM", discipline: "BA" },
      { userId: "tuan", role: "MEMBER", discipline: "BACKEND" },
    ],
  },
  {
    id: "shop",
    name: "Web bán hàng",
    key: "SHOP",
    description: "Trang thương mại điện tử, đã bàn giao.",
    status: "archived",
    color: "#7DBE6A",
    minutesTemplate: "Tổng kết",
    members: [
      { userId: "my", role: "PM" },
      { userId: "phuc", role: "MEMBER", discipline: "FRONTEND" },
      { userId: "ha", role: "MEMBER", discipline: "DESIGN" },
    ],
  },
]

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
