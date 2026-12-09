import {
  type ApiMeeting,
  type ApiSegment,
  dateToIso,
  localInputToIso,
  NOTE_TAG_IN_MINUTES,
  registerPeople,
  replaceProjects,
  toAgenda,
  toApiNoteType,
  toApiUser,
  toComment,
  toMeeting,
  toMinutes,
  toNote,
  toParticipants,
  toReviews,
  toTask,
  toTranscript,
  toUiUser,
  todayIso,
} from "@/lib/api/adapters"
import { ME, people } from "@/lib/data/people"
import { projects } from "@/lib/data/projects"
import { workspaceMembers } from "@/lib/data/workspace"

// Múi giờ Asia/Ho_Chi_Minh (UTC+7) đặt trong jest.config.mjs.
const SELF = "backend-me"

beforeEach(() => {
  registerPeople(SELF, [
    { userId: SELF, role: "MEMBER", status: "active", fullname: "Trần Minh Đinh" },
    { userId: "u2", role: "ADMIN", status: "active", fullname: "Nguyễn Lan (thử)", email: "lan@x.vn" },
    { userId: "u3", role: "MEMBER", status: "invited", username: "hoang" },
  ])
})

const apiMeeting = (overrides: Partial<ApiMeeting> = {}): ApiMeeting => ({
  _id: "m1",
  title: "Họp sprint",
  projectId: "p1",
  sourceType: "in_person",
  accessScope: "project",
  status: "ended",
  scheduledStartAt: "2026-10-14T02:00:00.000Z",
  scheduledEndAt: "2026-10-14T03:30:00.000Z",
  createdById: SELF,
  phase: "completed",
  ...overrides,
})

describe("người dùng: id backend ↔ id giao diện", () => {
  it("người đang đăng nhập mang id ME, người khác giữ nguyên", () => {
    expect(toUiUser(SELF)).toBe(ME)
    expect(toUiUser("u2")).toBe("u2")
    expect(toUiUser(null)).toBeNull()
    expect(toApiUser(ME)).toBe(SELF)
    expect(toApiUser("u2")).toBe("u2")
    expect(toApiUser(undefined)).toBeNull()
  })

  it("registerPeople bỏ ghi chú trong ngoặc, lấy tên gọi và ghi thành viên workspace", () => {
    expect(people[ME]).toMatchObject({ name: "Trần Minh Đinh", shortName: "Đinh" })
    expect(people.u2).toMatchObject({ name: "Nguyễn Lan", fullName: "Nguyễn Lan (thử)", email: "lan@x.vn" })
    expect(people.u3.name).toBe("hoang")
    expect(workspaceMembers).toEqual([
      { userId: ME, role: "MEMBER", status: "active" },
      { userId: "u2", role: "ADMIN", status: "active" },
      { userId: "u3", role: "MEMBER", status: "invited" },
    ])
  })
})

describe("replaceProjects", () => {
  it("tạo mã dự án, trạng thái, và thêm chính mình với vai trò myRole", () => {
    replaceProjects([
      { _id: "p1", name: "Meeting Mind App", status: "active", myRole: "PM", createdById: SELF },
      {
        _id: "p2",
        name: "kho",
        status: "archived",
        myRole: null,
        members: [{ userId: "u2", role: "PM", discipline: "BA" }],
      },
    ])
    expect(projects).toHaveLength(2)
    expect(projects[0]).toMatchObject({ key: "MMA", status: "active", createdById: ME, members: [{ userId: ME, role: "PM" }] })
    expect(projects[1]).toMatchObject({ key: "K", status: "archived", members: [{ userId: "u2", role: "PM", discipline: "BA" }] })
  })
})

describe("toMeeting", () => {
  it("đổi giờ sang giờ địa phương, tính thời lượng, phạm vi xem", () => {
    const m = toMeeting(apiMeeting({ accessScope: "restricted" }))
    expect(m).toMatchObject({
      id: "m1",
      date: "2026-10-14",
      time: "09:00",
      durationMin: 90,
      visibility: "participants",
      sourceType: "in_person",
      createdById: ME,
      serverChecked: true,
    })
    expect(m.error).toBeUndefined()
    expect(m.processing).toBeUndefined()
  })

  it("không có người tham dự thì người tạo là chủ trì", () => {
    expect(toMeeting(apiMeeting()).participants).toEqual([{ userId: ME, role: "host" }])
    expect(toMeeting(apiMeeting({ participants: [{ userId: null, role: "host" }] })).participants).toEqual([
      { userId: ME, role: "host" },
    ])
  })

  it("có người tham dự thì dùng danh sách đã lưu", () => {
    const m = toMeeting(apiMeeting({ participants: [{ userId: "u2", role: "secretary" }, { userId: SELF, role: "weird" }] }))
    expect(m.participants).toEqual([
      { userId: "u2", role: "secretary" },
      { userId: ME, role: "participant" },
    ])
  })

  it("nguồn lạ mặc định là bot Google Meet; thiếu giờ kết thúc thì thời lượng 0", () => {
    const m = toMeeting(apiMeeting({ sourceType: "zoom", scheduledEndAt: null }))
    expect(m.sourceType).toBe("meeting_link")
    expect(m.durationMin).toBe(0)
  })

  it.each([
    [{ phase: "processing", status: "in_progress" }, { step: 0, label: "Đang họp" }],
    [{ phase: "processing", latestJob: { type: "summarize", status: "running" } }, { step: 2, label: "Đang phân tích" }],
    [{ phase: "processing", latestJob: { type: "transcribe", status: "running" } }, { step: 1, label: "Đang chuyển giọng nói" }],
  ] as const)("bước xử lý theo trạng thái %#", (overrides, expected) => {
    expect(toMeeting(apiMeeting(overrides as Partial<ApiMeeting>)).processing).toMatchObject(expected)
  })

  it("phase failed mang lỗi của job hoặc câu mặc định", () => {
    expect(toMeeting(apiMeeting({ phase: "failed", latestJob: { type: "x", status: "failed", error: "Hết RAM" } })).error).toBe("Hết RAM")
    expect(toMeeting(apiMeeting({ phase: "failed" })).error).toBe("Xử lý thất bại")
  })
})

describe("toTranscript", () => {
  const seg = (o: Partial<ApiSegment>): ApiSegment => ({
    _id: "s",
    speakerLabel: "SPEAKER_00",
    speakerUserId: null,
    identityStatus: "unknown",
    startMs: 0,
    text: "Xin chào",
    sequence: 1,
    ...o,
  })

  it('sắp theo thứ tự; nhãn "You"/"Bạn" là người tạo cuộc họp', () => {
    const meeting = toMeeting(apiMeeting({ createdById: "u2" }))
    const lines = toTranscript(
      [
        seg({ sequence: 3, speakerLabel: "Bạn", startMs: 65_000 }),
        seg({ sequence: 1, speakerLabel: "You" }),
        seg({ sequence: 2, speakerLabel: "SPEAKER_01" }),
      ],
      meeting
    )
    expect(lines.map((l) => l.speaker)).toEqual(["u2", "SPEAKER_01", "u2"])
    expect(lines[2].at).toBe("00:01:05")
  })

  it("người đã gắn tài khoản là confirmed; tên khách tự nhập; giữ lời máy nghe khi AI sửa", () => {
    const meeting = toMeeting(apiMeeting())
    const lines = toTranscript(
      [
        seg({ sequence: 1, speakerUserId: SELF, identityStatus: "unknown" }),
        seg({ sequence: 2, speakerLabel: "SPEAKER_05", text: "Chốt hạn thứ sáu", rawText: "chốt hạng thứ sáu" }),
        seg({ sequence: 3, speakerUserId: "u2", identityStatus: "suggested", identityScore: 0.7, isOverlapping: true }),
      ],
      meeting,
      [{ speakerLabel: "SPEAKER_05", displayName: "Khách hàng A", userId: null }]
    )
    expect(lines[0]).toMatchObject({ speaker: ME, identityStatus: "confirmed", machineText: undefined })
    expect(lines[1]).toMatchObject({ speaker: "Khách hàng A", machineText: "chốt hạng thứ sáu" })
    expect(lines[2]).toMatchObject({ identityStatus: "suggested", identityScore: 0.7, overlapping: true })
  })
})

describe("toParticipants", () => {
  it("bỏ dòng không có userId, vai trò lạ thành participant", () => {
    expect(
      toParticipants([
        { userId: null, role: "host" },
        { userId: "u3", role: "presenter" },
        { userId: "u2", role: "boss" },
      ])
    ).toEqual([
      { userId: "u3", role: "presenter" },
      { userId: "u2", role: "participant" },
    ])
  })
})

describe("toReviews / toMinutes", () => {
  const meeting = () => toMeeting(apiMeeting())

  it("chỉ lấy action_item, báo phần còn thiếu, độ tin cậy theo điểm", () => {
    const transcript = toTranscript(
      [{ _id: "s1", speakerLabel: "A", speakerUserId: "u2", identityStatus: "confirmed", startMs: 5000, text: "t", sequence: 1 }],
      meeting()
    )
    const reviews = toReviews(
      [
        { _id: "r1", type: "action_item", status: "pending", payload: { title: "Viết API", assigneeHint: "Lan", confidence: 0.9, transcriptSequence: 1 } },
        { _id: "r2", type: "action_item", status: "lạ", payload: { assigneeId: "u2", deadlineRawText: "cuối tuần", confidence: 0.6, priority: "high" } },
        { _id: "r3", type: "action_item", status: "approved", payload: { title: "X", assigneeId: "u2", deadline: "2026-10-20", confidence: 0.1 } },
        { _id: "r4", type: "action_item", status: "pending", payload: { title: "Y", assigneeId: "u2" } },
        { _id: "d1", type: "decision", status: "pending", payload: { title: "Dùng Postgres" } },
      ],
      meeting(),
      transcript
    )
    expect(reviews.map((r) => r.id)).toEqual(["r1", "r2", "r3", "r4"])
    expect(reviews[0]).toMatchObject({
      missing: 'Người thực hiện: AI gợi ý "Lan", chưa khớp tài khoản',
      confidence: "high",
      source: { speaker: "u2", at: "00:00:05" },
    })
    expect(reviews[1]).toMatchObject({
      title: "(chưa có tiêu đề)",
      status: "pending",
      priority: "high",
      confidence: "medium",
      missing: 'Deadline "cuối tuần" cần chốt ngày',
    })
    expect(reviews[2]).toMatchObject({ status: "approved", confidence: "low", missing: undefined, priority: "medium" })
    expect(reviews[3].missing).toBe("Thiếu deadline")
  })

  it("biên bản lấy quyết định từ đề xuất khi chưa sửa tay, ghi lần không duyệt", () => {
    const minutes = toMinutes(
      {
        _id: "v1",
        versionNo: 2,
        summary: null,
        openIssues: null,
        status: "draft",
        rejectedReason: "Thiếu số liệu",
        rejectedById: SELF,
        rejectedAt: "2026-10-14T05:00:00Z",
      },
      [
        { _id: "d1", type: "decision", status: "pending", payload: { title: "Dùng Postgres" } },
        { _id: "o1", type: "open_issue", status: "pending", payload: { title: "Chọn hosting" } },
      ]
    )
    expect(minutes).toMatchObject({
      summary: "",
      decisions: ["Dùng Postgres"],
      openIssues: ["Chọn hosting"],
      sections: [],
      templateName: null,
      rejected: { reason: "Thiếu số liệu", by: ME },
    })
  })
})

describe("task, ghi chú, agenda, bình luận", () => {
  it("toTask: urgent → high, bỏ liên kết skipped, lý do bị chặn lấy từ mô tả", () => {
    const t = toTask({
      _id: "t1",
      title: "Sửa lỗi",
      description: "Chờ server",
      projectId: null,
      meetingId: null,
      assigneeId: SELF,
      deadline: "2026-10-20T16:59:00.000Z",
      priority: "urgent",
      status: "blocked",
      needsReviewReason: "speaker_changed",
      externalLinks: [
        { provider: "trello", status: "synced", externalUrl: "https://trello.com/c/1" },
        { provider: "telegram", status: "skipped" },
      ],
    })
    expect(t).toMatchObject({
      projectId: "",
      meetingId: "",
      assigneeId: ME,
      deadline: "2026-10-20",
      priority: "high",
      blockedReason: "Chờ server",
      needsReviewReason: "speaker_changed",
      externalLinks: [{ provider: "trello", status: "synced", url: "https://trello.com/c/1", error: undefined }],
    })
    expect(toTask({ _id: "t2", title: "", projectId: "p", meetingId: "m", assigneeId: null, deadline: null, priority: "???", status: "todo" })).toMatchObject({
      priority: "medium",
      deadline: null,
      blockedReason: undefined,
      externalLinks: [],
    })
  })

  it("toNote, toApiNoteType, toAgenda, toComment", () => {
    expect(
      toNote({ _id: "n1", type: "lạ", visibility: "private", authorId: SELF, body: "Ý", recordingMs: 61_500, tags: [NOTE_TAG_IN_MINUTES] })
    ).toEqual({ id: "n1", type: "info", at: "00:01:01", authorId: ME, visibility: "private", body: "Ý", allowInMinutes: true })
    expect(toApiNoteType("mark")).toBe("info")
    expect(toApiNoteType("decision")).toBe("decision")
    expect(toAgenda([{ title: "Mở đầu" }, { title: "Demo", plannedMinutes: 15 }])).toEqual([
      { title: "Mở đầu", plannedMinutes: 0 },
      { title: "Demo", plannedMinutes: 15 },
    ])
    expect(toComment({ _id: "c", authorId: "u2", body: "OK", createdAt: "2026-10-14T02:05:00Z" })).toEqual({
      authorId: "u2",
      body: "OK",
      at: "14/10 09:05",
    })
  })

  it("chuyển ngày giờ input sang ISO", () => {
    expect(dateToIso(null)).toBeNull()
    expect(dateToIso("2026-10-20")).toBe("2026-10-20T16:59:00.000Z")
    expect(localInputToIso("2026-10-14T09:00")).toBe("2026-10-14T02:00:00.000Z")
    expect(todayIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})
