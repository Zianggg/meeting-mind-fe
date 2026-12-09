import { ME } from "@/lib/data/people"
import { projects } from "@/lib/data/projects"
import type { UiRole } from "@/lib/data/types"
import { createAccess, roleProfiles } from "@/lib/permissions"

import { meeting, task } from "./fixtures"

/*
 * Dữ liệu: ME là PM ở "pm-proj", Member ở "mem-proj", Viewer ở "view-proj",
 * không thuộc "other".
 */
beforeEach(() => {
  projects.splice(
    0,
    projects.length,
    ...(
      [
        ["pm-proj", "PM"],
        ["mem-proj", "MEMBER"],
        ["view-proj", "VIEWER"],
        ["other", null],
      ] as const
    ).map(([id, role]) => ({
      id,
      name: id,
      key: id.slice(0, 3).toUpperCase(),
      status: "active" as const,
      color: "#000",
      minutesTemplate: "Họp tiến độ",
      members: role ? [{ userId: ME, role }, { userId: "u2", role: "MEMBER" as const }] : [{ userId: "u2", role: "PM" as const }],
    }))
  )
})

describe("roleProfiles", () => {
  it("admin ánh xạ quyền workspace ADMIN, pm/member là MEMBER", () => {
    expect(roleProfiles.admin.workspaceRole).toBe("ADMIN")
    expect(roleProfiles.pm.workspaceRole).toBe("MEMBER")
    expect(createAccess("member").workspaceRole).toBe("MEMBER")
  })
})

describe("ma trận vai trò × phạm vi dự án", () => {
  // [vai trò, dự án, xem được, quản lý được, vai trò trong dự án]
  it.each<[UiRole, string, boolean, boolean, string | null]>([
    ["admin", "pm-proj", true, true, "PM"],
    ["admin", "other", true, true, null],
    ["pm", "pm-proj", true, true, "PM"],
    ["pm", "mem-proj", true, false, "MEMBER"],
    ["pm", "other", false, false, null],
    ["member", "pm-proj", true, false, "MEMBER"], // góc nhìn Thành viên hạ PM xuống MEMBER
    ["member", "view-proj", true, false, "MEMBER"],
    ["member", "other", false, false, null],
  ])("%s ở %s: xem=%s, quản lý=%s, vai trò=%s", (role, projectId, view, manage, projectRole) => {
    const access = createAccess(role)
    expect(access.canViewProject(projectId)).toBe(view)
    expect(access.canManageProject(projectId)).toBe(manage)
    expect(access.projectRole(projectId)).toBe(projectRole)
  })

  it("danh sách dự án xem được / quản lý được và các cờ toàn workspace", () => {
    const admin = createAccess("admin")
    expect(admin.visibleProjectIds).toHaveLength(4)
    expect(admin).toMatchObject({ canReview: true, canCreateProject: true, canAdminWorkspace: true })

    const pm = createAccess("pm")
    expect(pm.visibleProjectIds).toEqual(["pm-proj", "mem-proj", "view-proj"])
    expect(pm.managedProjectIds).toEqual(["pm-proj"])
    expect(pm).toMatchObject({ canReview: true, canCreateProject: false, canAdminWorkspace: false })

    const member = createAccess("member")
    expect(member.managedProjectIds).toEqual([])
    expect(member.canReview).toBe(false)
    expect(member.canCreateMeeting).toBe(true)
    expect(member.canManageProject(null)).toBe(false)
  })
})

describe("quyền trên cuộc họp", () => {
  it("cuộc họp cá nhân chỉ người tạo xem được, kể cả Admin", () => {
    const personal = meeting({ projectId: null, createdById: "u2" })
    expect(createAccess("admin").canViewMeeting(personal)).toBe(false)
    expect(createAccess("member").canViewMeeting({ ...personal, createdById: ME })).toBe(true)
  })

  it("cuộc họp chỉ người tham dự: Member phải có tên trong danh sách, PM luôn xem", () => {
    const restricted = meeting({ projectId: "mem-proj", visibility: "participants" })
    expect(createAccess("member").canViewMeeting(restricted)).toBe(false)
    expect(createAccess("member").canViewMeeting({ ...restricted, participants: [{ userId: ME, role: "participant" }] })).toBe(true)
    expect(createAccess("pm").canViewMeeting({ ...restricted, projectId: "pm-proj" })).toBe(true)
    expect(createAccess("pm").canViewMeeting({ ...restricted, projectId: "other" })).toBe(false)
  })

  it("danh sách từ backend (serverChecked) luôn xem được", () => {
    expect(createAccess("member").canViewMeeting(meeting({ projectId: "other", serverChecked: true }))).toBe(true)
  })

  it("duyệt biên bản, đề xuất AI, ghi âm, sửa transcript theo vai trò", () => {
    const pmMeeting = meeting({ projectId: "pm-proj" })
    const memMeeting = meeting({ projectId: "mem-proj" })
    const pm = createAccess("pm")
    const member = createAccess("member")

    expect(pm.canApproveMinutes(pmMeeting)).toBe(true)
    expect(pm.canApproveMinutes(memMeeting)).toBe(false)
    expect(createAccess("admin").canApproveMinutes(meeting({ projectId: null }))).toBe(true)

    // Backend chọn người duyệt riêng cho cuộc họp: canApprove thắng vai trò.
    expect(member.canReviewMeeting({ ...memMeeting, canApprove: true })).toBe(true)
    expect(member.canReviewMeeting(memMeeting)).toBe(false)
    expect(member.canManageMeeting(meeting({ projectId: null, createdById: ME }))).toBe(true)

    expect(member.canRecordMeeting(memMeeting)).toBe(true)
    expect(pm.canRecordMeeting(meeting({ projectId: "view-proj" }))).toBe(false)
    expect(member.canRecordMeeting(meeting({ projectId: null }))).toBe(true)

    expect(member.canEditTranscript({ ...memMeeting, createdById: ME })).toBe(true)
    expect(member.canEditTranscript(memMeeting)).toBe(false)
  })
})

describe("quyền trên task", () => {
  it("Member chỉ đổi trạng thái task được giao cho mình; chỉ PM/Admin lập kế hoạch", () => {
    const member = createAccess("member")
    const mine = task({ projectId: "mem-proj", assigneeId: ME })
    const others = task({ projectId: "mem-proj", assigneeId: "u2" })
    expect(member.canUpdateTaskStatus(mine)).toBe(true)
    expect(member.canUpdateTaskStatus(others)).toBe(false)
    expect(member.canPlanTask(mine)).toBe(false)
    expect(createAccess("pm").canPlanTask(task({ projectId: "pm-proj" }))).toBe(true)
    expect(createAccess("admin").canUpdateTaskStatus(others)).toBe(true)
  })

  it("task của cuộc họp ngoài dự án (backend đã lọc) để backend quyết định", () => {
    const standalone = task({ projectId: "", serverChecked: true, assigneeId: "u2" })
    expect(createAccess("member").canUpdateTaskStatus(standalone)).toBe(true)
    expect(createAccess("member").canPlanTask(standalone)).toBe(true)
  })
})
