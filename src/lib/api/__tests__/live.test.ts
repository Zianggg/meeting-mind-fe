import { getSession, saveSession } from "@/lib/api/client"
import * as live from "@/lib/api/live"
import { TODAY } from "@/lib/data/meetings"
import { ME } from "@/lib/data/people"
import { projects } from "@/lib/data/projects"

import { bodyOf, mockFetch, ok, reply, session } from "./fetch-mock"

const SELF = "backend-me"

beforeEach(() => localStorage.clear())

/** Đường dẫn (bỏ query) và phương thức của từng lời gọi. */
const calls = (fn: jest.Mock) => fn.mock.calls.map(([u, init]) => `${(init as RequestInit).method} ${String(u).split("?")[0]}`)

describe("đăng nhập (signIn)", () => {
  const me = { _id: SELF, username: "dinh", fullname: "Trần Đinh" }

  it("lưu phiên, chọn workspace có dự án và trả vai trò pm khi là PM một dự án", async () => {
    const fetchMock = mockFetch((url, init) => {
      if (url === "/api/auth/login") return ok({ accessToken: "a1", refreshToken: "r1" })
      if (url === "/api/user/me") return ok(me)
      if (url === "/api/me/workspaces")
        return ok([
          { _id: "empty", name: "Trống", role: "OWNER", projectCount: 0, joinedAt: "2026-10-01" },
          { _id: "team", name: "Nhóm", role: "MEMBER", projectCount: 2, joinedAt: "2026-09-01" },
        ])
      if (url.startsWith("/api/me/projects")) {
        expect((init.headers as Record<string, string>).Authorization).toBe("Bearer a1")
        return ok([{ _id: "p1", name: "A", status: "active", myRole: "PM" }])
      }
    })

    const { session: s, role } = await live.signIn("dinh", "secret")

    expect(role).toBe("pm")
    expect(s).toMatchObject({ userId: SELF, workspaceId: "team", workspaceRole: "MEMBER", accessToken: "a1" })
    expect(getSession()).toEqual(s)
    expect(localStorage.getItem("mm.lastWorkspace")).toBe("team")
    expect(bodyOf(fetchMock, 0)).toEqual({ username: "dinh", password: "secret", platform: "Web" })
  })

  it("Owner/Admin của workspace là admin; ưu tiên workspace dùng lần trước", async () => {
    localStorage.setItem("mm.lastWorkspace", "old")
    mockFetch((url) => {
      if (url === "/api/auth/login") return ok({ accessToken: "a", refreshToken: "r" })
      if (url === "/api/user/me") return ok(me)
      if (url === "/api/me/workspaces")
        return ok([
          { _id: "new", name: "Mới", role: "MEMBER", projectCount: 1, joinedAt: "2026-10-05" },
          { _id: "old", name: "Cũ", role: "ADMIN", projectCount: 3, joinedAt: "2026-01-01" },
        ])
      if (url.startsWith("/api/me/projects")) return ok([])
    })
    const { session: s, role } = await live.signIn("dinh", "secret")
    expect(s.workspaceId).toBe("old")
    expect(role).toBe("admin")
  })

  it("chưa thuộc workspace nào thì tự tạo workspace riêng", async () => {
    let created = false
    const fetchMock = mockFetch((url) => {
      if (url === "/api/auth/login") return ok({ accessToken: "a", refreshToken: "r" })
      if (url === "/api/user/me") return ok(me)
      if (url === "/api/workspace") {
        created = true
        return ok({ _id: "own" })
      }
      if (url === "/api/me/workspaces") return ok(created ? [{ _id: "own", name: "Riêng", role: "OWNER" }] : [])
      if (url.startsWith("/api/me/projects")) return ok([])
    })
    const { session: s, role } = await live.signIn("dinh", "secret")
    expect(s.workspaceId).toBe("own")
    expect(role).toBe("admin")
    const createCall = fetchMock.mock.calls.findIndex(([u]) => u === "/api/workspace")
    expect(bodyOf(fetchMock, createCall)).toMatchObject({ name: "Workspace của Trần Đinh", plan: "free" })
    expect(bodyOf(fetchMock, createCall).slug).toMatch(/^workspace-cua-tran-dinh-/)
  })

  it("sai mật khẩu: lỗi 401 từ máy chủ được ném ra, không lưu phiên", async () => {
    mockFetch(() => reply(401, { success: false, message: "Unauthorized" }))
    await expect(live.signIn("dinh", "sai")).rejects.toMatchObject({ status: 401 })
    expect(getSession()).toBeNull()
  })
})

describe("chuyển workspace", () => {
  it("đổi workspace trong phiên và ghi nhớ lựa chọn", () => {
    live.switchWorkspace({ _id: "x", name: "X", role: "ADMIN" })
    expect(getSession()).toBeNull() // chưa đăng nhập: bỏ qua
    saveSession(session())
    live.switchWorkspace({ _id: "x", name: "X", role: "ADMIN" })
    expect(getSession()).toMatchObject({ workspaceId: "x", workspaceName: "X", workspaceRole: "ADMIN" })
    expect(localStorage.getItem("mm.lastWorkspace")).toBe("x")
  })
})

describe("loadWorkspace", () => {
  it("nạp song song và chuyển dữ liệu sang kiểu giao diện", async () => {
    const fetchMock = mockFetch((url) => {
      const path = url.split("?")[0]
      switch (path) {
        case "/api/me/members":
          return ok([{ userId: SELF, role: "MEMBER", status: "active", fullname: "Trần Đinh" }])
        case "/api/me/projects":
          return ok([{ _id: "p1", name: "Dự án A", status: "active", myRole: "PM" }])
        case "/api/me/meetings":
          return ok([
            { _id: "m1", title: "Họp", projectId: "p1", sourceType: "upload", accessScope: "project", status: "ended", scheduledStartAt: "2026-10-14T02:00:00Z", createdById: SELF, phase: "pending_review" },
          ])
        case "/api/me/tasks":
          return ok([{ _id: "t1", title: "Việc", projectId: "p1", meetingId: "m1", assigneeId: SELF, deadline: null, priority: "low", status: "todo" }])
        case "/api/me/review-items":
          return ok([
            { _id: "r1", meetingId: "m1", type: "action_item", status: "pending", payload: { title: "Đề xuất" } },
            { _id: "r2", meetingId: "khác", type: "action_item", status: "pending", payload: { title: "Không thuộc" } },
          ])
        case "/api/workflow/clarifications":
          return ok([
            {
              _id: "c1",
              reviewItemId: "r1",
              meetingId: "m1",
              askedById: "u2",
              recipientId: SELF,
              question: "Ai làm?",
              status: "pending",
              meeting: { _id: "m1", title: "Họp", projectId: "p1", startAt: null },
              task: { title: "Đề xuất", proposerId: "u2", assigneeId: null, assigneeHint: "Lan", deadline: "2026-10-20T00:00:00Z", deadlineRawText: null },
              quote: { text: "Lan làm nhé", startMs: 3_723_000, speakerUserId: null, speakerLabel: "SPEAKER_01" },
            },
          ])
      }
    })

    const data = await live.loadWorkspace(session({ userId: SELF }))

    expect(fetchMock).toHaveBeenCalledTimes(6)
    expect(data.role).toBe("pm")
    expect(projects.map((p) => p.id)).toEqual(["p1"])
    expect(data.meetings[0]).toMatchObject({ id: "m1", createdById: ME, sourceType: "upload" })
    expect(data.tasks[0]).toMatchObject({ id: "t1", assigneeId: ME, priority: "low" })
    expect(data.reviews.map((r) => r.id)).toEqual(["r1"])
    expect(data.clarifications[0]).toMatchObject({
      recipientId: ME,
      task: { open: true, deadline: "2026-10-20" },
      quote: { at: "01:02:03", speaker: "SPEAKER_01" },
    })
    expect(TODAY).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})

describe("chi tiết cuộc họp", () => {
  it("loadMeetingDetail ghép transcript, đề xuất, biên bản, ghi chú, người tham dự", async () => {
    mockFetch((url) => {
      if (url.startsWith("/api/workflow/meetings/m1/content"))
        return ok({
          records: [{ id: "rec1", source: "stt", recordedById: SELF, createdAt: null, designated: true, recordingNo: 1, official: false, mine: true, minutesStatus: "draft" }],
          selectedId: "rec1",
          transcript: [{ _id: "s1", speakerLabel: "You", speakerUserId: null, identityStatus: "unknown", startMs: 0, text: "Chào", sequence: 1 }],
          minutes: { _id: "v1", versionNo: 1, summary: "Tóm tắt", openIssues: [{ title: "Hosting" }], status: "draft" },
          reviewItems: [{ _id: "r1", type: "action_item", status: "pending", payload: { title: "Làm", transcriptSequence: 1 } }],
          can: { editTranscript: true, reanalyze: true, editMinutes: true, submit: true, approve: false, reject: false },
        })
      if (url === "/api/workflow/meetings/m1/info") return ok({ agenda: [{ title: "Mở đầu", plannedMinutes: 5 }], participants: [{ userId: "u2", role: "host" }] })
      if (url === "/api/workflow/meetings/m1/notes") return ok([{ _id: "n1", type: "idea", visibility: "shared", authorId: "u2", body: "Ý tưởng" }])
    })
    const meeting = { id: "m1", createdById: "u2" } as Parameters<typeof live.loadMeetingDetail>[0]
    const detail = await live.loadMeetingDetail(meeting, "rec1")
    expect(detail.transcript[0].speaker).toBe("u2")
    expect(detail.reviews[0].source.speaker).toBe("u2")
    expect(detail.minutes).toMatchObject({ summary: "Tóm tắt", openIssues: ["Hosting"] })
    expect(detail.notes[0].type).toBe("idea")
    expect(detail.agenda).toEqual([{ title: "Mở đầu", plannedMinutes: 5 }])
    expect(detail.participants).toEqual([{ userId: "u2", role: "host" }])
    expect(detail.records.list[0]).toMatchObject({ recordedByName: "Không rõ người ghi" })
  })

  it("changeMinutesStatus chọn đúng route theo bước chuyển, bước sai thì báo lỗi", async () => {
    const fetchMock = mockFetch(() => ok(null))
    await live.changeMinutesStatus("m1", "draft", "pending_approval", "v1")
    await live.changeMinutesStatus("m1", "pending_approval", "approved")
    await live.changeMinutesStatus("m1", "approved", "draft")
    expect(calls(fetchMock)).toEqual([
      "POST /api/workflow/meetings/m1/minutes/submit",
      "POST /api/workflow/meetings/m1/minutes/approve",
      "POST /api/workflow/meetings/m1/minutes/new-draft",
    ])
    expect(bodyOf(fetchMock, 0)).toEqual({ versionId: "v1" })
    expect(() => live.changeMinutesStatus("m1", "approved", "pending_approval")).toThrow("Bước chuyển trạng thái biên bản không hợp lệ")
  })
})

describe("ghi dữ liệu: đổi id giao diện sang id backend", () => {
  beforeEach(() => {
    saveSession(session())
  })

  it("updateTask chỉ gửi trường có thay đổi, deadline thành ISO cuối ngày", async () => {
    const fetchMock = mockFetch(() => ok(null))
    await live.updateTask("t1", { status: "blocked", blockedReason: "Chờ", assigneeId: "u2", deadline: "2026-10-20" })
    expect(calls(fetchMock)).toEqual(["PUT /api/workflow/tasks/t1"])
    expect(bodyOf(fetchMock)).toEqual({
      status: "blocked",
      blockedReason: "Chờ",
      assigneeId: "u2",
      deadline: "2026-10-20T16:59:00.000Z",
    })
  })

  it("createMeeting gửi workspace hiện tại và giờ ISO, trả id cuộc họp", async () => {
    const fetchMock = mockFetch(() => ok({ _id: "new-m" }))
    const id = await live.createMeeting({
      title: "Họp mới",
      projectId: null,
      when: "2026-10-14T09:00",
      sourceType: "meeting_link",
      meetingUrl: "https://meet.google.com/abc",
      participantIds: ["u2"],
    })
    expect(id).toBe("new-m")
    expect(bodyOf(fetchMock)).toMatchObject({
      workspaceId: "ws1",
      title: "Họp mới",
      scheduledStartAt: "2026-10-14T02:00:00.000Z",
      participantIds: ["u2"],
    })
    expect(bodyOf(fetchMock).projectId).toBeUndefined()
  })

  it("addNote đổi mốc HH:MM:SS sang mili giây, loại mark thành info", async () => {
    const fetchMock = mockFetch(() => ok(null))
    await live.addNote("m1", { body: "Chú ý", type: "mark", visibility: "shared", at: "00:01:30" })
    expect(bodyOf(fetchMock)).toEqual({ body: "Chú ý", type: "info", visibility: "shared", recordingMs: 90_000 })
  })

  it("matchLiveVoices và identifyLiveSpeaker đổi người khớp giọng sang id giao diện", async () => {
    mockFetch((url) =>
      url.endsWith("live-voices")
        ? ok({ matches: { "Người nói 1": { userId: "u2", score: 0.8 } } })
        : ok({ embedding: [0.1], seconds: undefined, match: null })
    )
    await expect(live.matchLiveVoices("m1", { "Người nói 1": [0.1] })).resolves.toEqual({ "Người nói 1": "u2" })
    await expect(live.identifyLiveSpeaker("m1", new Blob(["x"]))).resolves.toEqual({ embedding: [0.1], seconds: 0, matchedUser: null })
  })

  it("lỗi nghiệp vụ từ máy chủ được chuyển nguyên văn tiếng Việt", async () => {
    mockFetch(() => reply(403, { success: false, message: "Bạn không có quyền duyệt biên bản này" }))
    await expect(live.rejectMinutes("m1", "Thiếu")).rejects.toThrow("Bạn không có quyền duyệt biên bản này")
  })

  it.each<[string, () => Promise<unknown>, string]>([
    ["listWorkspaces", () => live.listWorkspaces(), "GET /api/me/workspaces"],
    ["retryProcessing", () => live.retryProcessing("m1"), "POST /api/workflow/meetings/m1/retry"],
    ["setMeetingApprover", () => live.setMeetingApprover("m1", null), "PUT /api/workflow/meetings/m1/approver"],
    ["approveReview", () => live.approveReview("r1", { title: "Mới", priority: "high" }), "POST /api/workflow/review-items/r1/approve"],
    ["rejectReview", () => live.rejectReview("r1", "Trùng"), "POST /api/workflow/review-items/r1/reject"],
    ["inviteBot", () => live.inviteBot("m1"), "POST /api/workflow/meetings/m1/bot"],
    ["stopBot", () => live.stopBot("m1"), "POST /api/workflow/meetings/m1/bot/stop"],
    ["askKnowledge", () => live.askKnowledge("Hạn nộp?", null), "POST /api/workflow/knowledge/ask"],
    ["deleteMeetingDocument", () => live.deleteMeetingDocument("f1"), "DELETE /api/workflow/documents/f1"],
    ["removeProjectMember", () => live.removeProjectMember("p1", "u2"), "DELETE /api/workflow/projects/p1/members/u2"],
  ])("%s gọi đúng endpoint", async (_name, run, expected) => {
    const fetchMock = mockFetch(() => ok({}))
    await run()
    expect(calls(fetchMock)).toEqual([expected])
  })
})
