import {
  type ApiAgendaItem,
  type ApiComment,
  type ApiMeeting,
  type ApiMember,
  type ApiMinutesVersion,
  type ApiNote,
  type ApiParticipant,
  type ApiProject,
  type ApiReviewItem,
  type ApiSegment,
  type ApiTask,
  type LiveMinutes,
  dateToIso,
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
import { api, apiBlob, getSession, saveSession, type Session } from "@/lib/api/client"
import { setToday } from "@/lib/data/meetings"
import { ME } from "@/lib/data/people"
import type {
  ActionItem,
  AgendaItem,
  Discipline,
  UiRole,
  Meeting,
  MinutesStatus,
  Note,
  NoteType,
  Participant,
  Priority,
  ProjectRole,
  ReviewItem,
  SourceType,
  TaskComment,
  TaskStatus,
  TranscriptSegment,
  WorkspaceRole,
} from "@/lib/data/types"

/**
 * Mọi lời gọi core-service của giao diện. Component không gọi `api` trực tiếp
 * mà đi qua store (workspace-store.tsx) hoặc các hàm ở đây.
 */

const workspaceId = () => getSession()?.workspaceId ?? ""

/* ---------- Đăng nhập, đăng ký ---------- */

export type Workspace = { _id: string; name: string; role: WorkspaceRole; projectCount?: number; joinedAt?: string }

const LAST_WORKSPACE = "mm.lastWorkspace"

const rememberWorkspace = (id: string) => {
  try {
    localStorage.setItem(LAST_WORKSPACE, id)
  } catch {
    // Trình duyệt chặn lưu: lần sau chọn theo quy tắc mặc định.
  }
}

/**
 * Workspace mở khi đăng nhập: workspace được chỉ định (lời mời), không thì
 * workspace dùng lần trước — trừ khi đó là workspace còn trống trong khi
 * mình đã thuộc workspace khác có dự án (vd. vừa được thêm vào nhóm).
 */
function pickWorkspace(list: Workspace[], prefer?: string) {
  const wanted = prefer ? list.find((w) => w._id === prefer) : undefined
  if (wanted) return wanted
  let last: string | null = null
  try {
    last = localStorage.getItem(LAST_WORKSPACE)
  } catch {
    last = null
  }
  const withProjects = list.filter((w) => (w.projectCount ?? 0) > 0)
  const previous = list.find((w) => w._id === last)
  if (previous && ((previous.projectCount ?? 0) > 0 || !withProjects.length)) return previous
  const pool = withProjects.length ? withProjects : list
  return [...pool].sort((a, b) => String(b.joinedAt ?? "").localeCompare(String(a.joinedAt ?? "")))[0]
}

/** Các workspace mình thuộc (để chuyển qua lại). */
export const listWorkspaces = () => api<Workspace[]>("/me/workspaces")

/** Chuyển sang workspace khác: đổi phiên rồi tải lại trang để nạp dữ liệu mới. */
export function switchWorkspace(w: Workspace) {
  const session = getSession()
  if (!session) return
  saveSession({ ...session, workspaceId: w._id, workspaceName: w.name, workspaceRole: w.role })
  rememberWorkspace(w._id)
}

type Tokens = { accessToken: string; refreshToken: string }

/**
 * Đăng nhập rồi chọn workspace (vừa nhận lời mời nếu có, không thì workspace
 * đầu tiên). Có `invite` thì nhận lời mời ngay sau khi có token. Trả về vai
 * trò giao diện để dựng menu: Owner/Admin → admin, là PM ở ít nhất một dự án → pm.
 */
export async function signIn(username: string, password: string, invite?: string): Promise<{ session: Session; role: UiRole }> {
  const tokens = await api<Tokens>("/auth/login", {
    method: "POST",
    body: { username, password, platform: "Web" },
    anonymous: true,
  })
  return finishSignIn(tokens, username, invite)
}

/** Đăng nhập bằng ID token Google; tài khoản mới được tạo kèm workspace riêng, hoặc vào workspace được mời. */
export async function signInWithGoogle(credential: string, invite?: string) {
  const res = await api<Tokens & { workspaceId?: string }>("/auth/google", {
    method: "POST",
    body: { credential, inviteToken: invite, platform: "Web" },
    anonymous: true,
  })
  return finishSignIn(res, "", undefined, res.workspaceId)
}

async function finishSignIn(
  tokens: Tokens,
  username: string,
  invite?: string,
  preferWorkspaceId?: string
): Promise<{ session: Session; role: UiRole }> {
  // Lưu token trước để các lời gọi sau có Authorization.
  const draft: Session = {
    ...tokens,
    userId: "",
    username,
    workspaceId: "",
    workspaceName: "",
    workspaceRole: "MEMBER",
  }
  saveSession(draft)

  const joined = invite ? await acceptInvite(invite) : null
  const [me, found] = await Promise.all([
    api<{ _id: string; username: string; fullname?: string; email?: string }>("/user/me"),
    api<Workspace[]>("/me/workspaces"),
  ])
  let workspaces = found
  // Chưa thuộc workspace nào (vd. admin của bản cài mới): tạo workspace riêng như lúc đăng ký.
  if (!workspaces.length) {
    await createOwnWorkspace(`Workspace của ${me.fullname || me.username}`)
    workspaces = await api<Workspace[]>("/me/workspaces")
  }
  const workspace = pickWorkspace(workspaces, joined?.workspaceId ?? preferWorkspaceId)
  if (!workspace) throw new Error("Tài khoản chưa thuộc workspace nào")
  rememberWorkspace(workspace._id)

  const session: Session = {
    ...draft,
    userId: me._id,
    username: me.username,
    fullname: me.fullname,
    email: me.email,
    workspaceId: workspace._id,
    workspaceName: workspace.name,
    workspaceRole: workspace.role,
  }
  saveSession(session)

  const projects = await api<ApiProject[]>("/me/projects", { query: { workspaceId: workspace._id } })
  return { session, role: uiRoleOf(workspace.role, projects) }
}

/** Owner/Admin → admin, là PM ở ít nhất một dự án → pm, còn lại → member. */
function uiRoleOf(workspaceRole: string, projects: ApiProject[]): UiRole {
  if (workspaceRole === "OWNER" || workspaceRole === "ADMIN") return "admin"
  return projects.some((p) => p.myRole === "PM") ? "pm" : "member"
}

const slugOf = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "workspace"

/** Workspace mới mà người đang đăng nhập là chủ sở hữu. */
function createOwnWorkspace(name: string) {
  return api("/workspace", {
    method: "POST",
    body: {
      name,
      slug: `${slugOf(name)}-${Date.now().toString(36)}`,
      plan: "free",
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Ho_Chi_Minh",
    },
  })
}

/** Đăng ký: cách đăng nhập máy chủ đang bật. */
export const authProviders = () =>
  api<{ google: string | null; inviteByEmail: boolean; botName?: string }>("/auth/providers", { anonymous: true })

export type InviteInfo = { workspaceName: string; inviterName: string; email: string; role: WorkspaceRole }

/** Ai mời, vào workspace nào; dùng được trước khi đăng nhập. */
export const describeInvite = (token: string) =>
  api<InviteInfo>("/auth/invite", { query: { token }, anonymous: true })

/** Đang đăng nhập sẵn: nhận lời mời rồi chuyển sang workspace được mời. */
export async function acceptInviteAndSwitch(token: string) {
  const session = getSession()
  if (!session) throw new Error("Chưa đăng nhập")
  return finishSignIn({ accessToken: session.accessToken, refreshToken: session.refreshToken }, session.username, token)
}

export const acceptInvite = (token: string) =>
  api<{ workspaceId: string; workspaceName: string; role: WorkspaceRole }>("/workflow/invites/accept", {
    method: "POST",
    body: { token },
  })

/**
 * Tạo tài khoản rồi đăng nhập. Có lời mời thì vào workspace được mời; không
 * thì tạo workspace mà mình là chủ sở hữu.
 */
export async function register(input: { fullname: string; email: string; password: string; workspace: string }, invite?: string) {
  await api("/auth/register", {
    method: "POST",
    body: { username: input.email, email: input.email, fullname: input.fullname, password: input.password },
    anonymous: true,
  })
  const tokens = await api<{ accessToken: string; refreshToken: string }>("/auth/login", {
    method: "POST",
    body: { username: input.email.trim().toLowerCase(), password: input.password, platform: "Web" },
    anonymous: true,
  })
  if (invite) return finishSignIn(tokens, input.email.trim().toLowerCase(), invite)
  saveSession({ ...tokens, userId: "", username: input.email, workspaceId: "", workspaceName: "", workspaceRole: "OWNER" })
  await createOwnWorkspace(input.workspace.trim() || `Workspace của ${input.fullname.trim()}`)
  return signIn(input.email.trim().toLowerCase(), input.password)
}

/** Quên mật khẩu: máy chủ gửi link đặt lại tới email (trả như nhau dù email có tài khoản hay không). */
export const requestPasswordReset = (email: string) =>
  api<{ sent: boolean }>("/auth/forgot-password", { method: "POST", body: { email }, anonymous: true })

/** Đặt mật khẩu mới bằng token trong link email. */
export const resetPassword = (token: string, password: string) =>
  api<{ reset: boolean }>("/auth/reset-password", { method: "POST", body: { token, password }, anonymous: true })

/** Bỏ trống oldPass khi đặt mật khẩu lần đầu (tài khoản tạo bằng Google). */
export function changePassword(oldPass: string, newPass: string) {
  return api("/user/me/password", { method: "PUT", body: { oldPass: oldPass || undefined, newPass } })
}

/** Tài khoản đã có mật khẩu chưa (tài khoản tạo bằng Google thì chưa). */
export const hasPassword = () => api<{ hasPassword?: boolean }>("/user/me").then((u) => u.hasPassword !== false)

/* ---------- Dữ liệu workspace ---------- */

/** Nạp người, dự án, cuộc họp, task mình xem được; ghi người và dự án vào bảng dùng chung. */
export async function loadWorkspace(
  session: Session
): Promise<{
  meetings: Meeting[]
  tasks: ActionItem[]
  reviews: ReviewItem[]
  clarifications: Clarification[]
  role: UiRole
}> {
  const query = { workspaceId: session.workspaceId }
  const [members, projects, apiMeetings, tasks, reviewItems, apiClarifications] = await Promise.all([
    api<ApiMember[]>("/me/members", { query }),
    api<ApiProject[]>("/me/projects", { query }),
    api<ApiMeeting[]>("/me/meetings", { query }),
    api<ApiTask[]>("/me/tasks", { query }),
    api<(ApiReviewItem & { meetingId: string })[]>("/me/review-items", { query }),
    api<ApiClarification[]>("/workflow/clarifications", { query }),
  ])
  registerPeople(session.userId, members)
  replaceProjects(projects)
  setToday(todayIso())
  const meetings = apiMeetings.map(toMeeting)
  // Chưa có transcript ở đây: mốc thời gian của câu nguồn có khi mở cuộc họp.
  const reviews = meetings.flatMap((m) => toReviews(reviewItems.filter((i) => i.meetingId === m.id), m, []))
  return {
    meetings,
    tasks: tasks.map(toTask),
    reviews,
    clarifications: apiClarifications.map(toClarification),
    role: uiRoleOf(session.workspaceRole, projects),
  }
}

/* ---------- Yêu cầu làm rõ đề xuất ---------- */

type ApiClarification = {
  _id: string
  reviewItemId: string
  meetingId: string
  askedById: string
  recipientId: string
  question: string
  status: "pending" | "answered"
  answer?: string | null
  answeredAt?: string | null
  answerAssigneeId?: string | null
  answerDeadline?: string | null
  createdAt?: string | null
  meeting: { _id: string; title: string; projectId: string | null; startAt: string | null }
  task: {
    title: string
    status?: string
    proposerId: string
    assigneeId: string | null
    assigneeHint: string | null
    deadline: string | null
    deadlineRawText: string | null
  }
  quote: { text: string; startMs: number | null; speakerUserId: string | null; speakerLabel: string | null } | null
}

/** Câu hỏi của người duyệt về một đề xuất AI và câu trả lời (nếu có). */
export type Clarification = {
  id: string
  reviewId: string
  meetingId: string
  meetingTitle: string
  meetingAt: string | null
  projectId: string | null
  askedById: string
  recipientId: string
  question: string
  status: "pending" | "answered"
  answer: string | null
  answeredAt: string | null
  /** Người thực hiện và thời hạn người được hỏi chọn khi phản hồi (đã điền vào đề xuất). */
  answerAssigneeId: string | null
  answerDeadline: string | null
  createdAt: string | null
  task: {
    title: string
    open: boolean
    proposerId: string
    assigneeId: string | null
    assigneeHint: string | null
    deadline: string | null
    deadlineRawText: string | null
  }
  quote: { text: string; at: string | null; speaker: string | null } | null
}

const hhmmssOf = (ms: number) => {
  const s = Math.floor(ms / 1000)
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, "0")).join(":")
}

const toClarification = (c: ApiClarification): Clarification => ({
  id: c._id,
  reviewId: c.reviewItemId,
  meetingId: c.meetingId,
  meetingTitle: c.meeting.title,
  meetingAt: c.meeting.startAt,
  projectId: c.meeting.projectId,
  askedById: toUiUser(c.askedById)!,
  recipientId: toUiUser(c.recipientId)!,
  question: c.question,
  status: c.status,
  answer: c.answer ?? null,
  answeredAt: c.answeredAt ?? null,
  answerAssigneeId: toUiUser(c.answerAssigneeId ?? null),
  answerDeadline: c.answerDeadline ?? null,
  createdAt: c.createdAt ?? null,
  task: {
    title: c.task.title,
    open: !c.task.status || c.task.status === "pending",
    proposerId: toUiUser(c.task.proposerId)!,
    assigneeId: toUiUser(c.task.assigneeId),
    assigneeHint: c.task.assigneeHint,
    deadline: c.task.deadline ? c.task.deadline.slice(0, 10) : null,
    deadlineRawText: c.task.deadlineRawText,
  },
  quote: c.quote
    ? {
        text: c.quote.text,
        at: c.quote.startMs != null ? hhmmssOf(c.quote.startMs) : null,
        speaker: toUiUser(c.quote.speakerUserId) ?? c.quote.speakerLabel,
      }
    : null,
})

/** Người duyệt hỏi lại về một đề xuất trước khi duyệt. */
export const requestClarification = (reviewId: string, recipientId: string, question: string) =>
  api(`/workflow/review-items/${reviewId}/clarify`, {
    method: "POST",
    body: { recipientId: toApiUser(recipientId), question },
  })

export type ClarificationAnswer = {
  answer: string
  /** Người thực hiện và thời hạn (YYYY-MM-DD) chốt khi trả lời; điền luôn vào đề xuất. */
  assigneeId?: string | null
  deadline?: string | null
}

/** Người được hỏi trả lời yêu cầu làm rõ, kèm người thực hiện / thời hạn nếu chốt được. */
export const answerClarification = (id: string, a: ClarificationAnswer) =>
  api(`/workflow/clarifications/${id}/answer`, {
    method: "POST",
    body: {
      answer: a.answer,
      ...(a.assigneeId ? { assigneeId: toApiUser(a.assigneeId) } : {}),
      ...(a.deadline ? { deadline: a.deadline } : {}),
    },
  })

/* ---------- Chi tiết cuộc họp ---------- */

/** Một bản ghi của cuộc họp mình xem được: mỗi người ghi âm có transcript và biên bản riêng. */
export type MeetingRecordInfo = {
  id: string
  /** stt (tệp ghi âm) | live_caption (phụ đề trực tiếp, không có âm thanh)… */
  source: string
  recordedById: string | null
  recordedByName: string
  createdAt: string | null
  /** Người ghi là thư ký (người được chỉ định ghi âm). */
  designated: boolean
  /** Lần ghi âm thứ mấy của người ghi này trong cuộc họp (từ 1). */
  recordingNo: number
  /** Nguồn của biên bản đã duyệt. */
  official: boolean
  mine: boolean
  minutesStatus: MinutesStatus | null
}

/** Thao tác được phép trên bản ghi đang mở (backend quyết định). */
export type RecordPermissions = {
  editTranscript: boolean
  reanalyze: boolean
  editMinutes: boolean
  submit: boolean
  approve: boolean
  reject: boolean
}

export type MeetingRecords = { list: MeetingRecordInfo[]; selectedId: string | null; can: RecordPermissions }

export type MeetingDetailData = {
  transcript: TranscriptSegment[]
  reviews: ReviewItem[]
  minutes: LiveMinutes | null
  notes: Note[]
  agenda: AgendaItem[]
  participants: Participant[]
  records: MeetingRecords
}

type ApiMeetingContent = {
  records: (Omit<MeetingRecordInfo, "recordedByName"> & { recordedByName?: string })[]
  selectedId: string | null
  transcript: ApiSegment[]
  aliases?: { speakerLabel: string; displayName: string; userId: string | null }[]
  minutes: ApiMinutesVersion | null
  reviewItems: ApiReviewItem[]
  can: RecordPermissions
}

/**
 * Chi tiết cuộc họp theo góc nhìn của mình: backend chỉ trả các bản ghi mình
 * xem được, và transcript, biên bản, đề xuất của bản đang mở (`recordId`, bỏ
 * trống thì bản backend chọn trước).
 */
export async function loadMeetingDetail(meeting: Meeting, recordId?: string | null): Promise<MeetingDetailData> {
  const meetingId = meeting.id
  const [content, info, notes] = await Promise.all([
    api<ApiMeetingContent>(`/workflow/meetings/${meetingId}/content`, { query: { record: recordId || undefined } }),
    api<{ agenda: ApiAgendaItem[]; participants: ApiParticipant[] }>(`/workflow/meetings/${meetingId}/info`),
    api<ApiNote[]>(`/workflow/meetings/${meetingId}/notes`),
  ])
  const transcript = toTranscript(content.transcript, meeting, content.aliases ?? [])
  return {
    transcript,
    reviews: toReviews(content.reviewItems, meeting, transcript),
    minutes: content.minutes ? toMinutes(content.minutes, content.reviewItems) : null,
    notes: notes.map(toNote),
    agenda: toAgenda(info.agenda),
    participants: toParticipants(info.participants),
    records: {
      list: content.records.map((r) => ({
        ...r,
        recordedById: toUiUser(r.recordedById),
        recordedByName: r.recordedByName ?? "Không rõ người ghi",
      })),
      selectedId: content.selectedId,
      can: content.can,
    },
  }
}

/* ---------- Tạo cuộc họp, tải bản ghi ---------- */

export type NewMeetingInput = {
  title: string
  projectId: string | null
  /** Giá trị input datetime-local. */
  when: string
  sourceType: SourceType
  meetingUrl?: string
  participantIds: string[]
  agenda?: AgendaItem[]
  /** Người ghi âm chính (thư ký); transcript của người này ai tham dự cũng xem được. */
  recorderId?: string | null
  /** Người duyệt biên bản và đề xuất AI của cuộc họp. */
  approverId?: string | null
}

export async function createMeeting(input: NewMeetingInput): Promise<string> {
  const meeting = await api<{ _id: string }>("/workflow/meetings", {
    method: "POST",
    body: {
      workspaceId: workspaceId(),
      projectId: input.projectId || undefined,
      title: input.title,
      sourceType: input.sourceType,
      meetingUrl: input.meetingUrl || undefined,
      scheduledStartAt: new Date(input.when).toISOString(),
      durationMin: 60,
      participantIds: input.participantIds.map((id) => toApiUser(id)!),
      agenda: input.agenda,
      recorderId: toApiUser(input.recorderId) ?? undefined,
      approverId: toApiUser(input.approverId) ?? undefined,
    },
  })
  return meeting._id
}

/** Tải tệp ghi âm lên MinIO rồi xin phiên âm. Trả về id cuộc họp. */
export async function uploadRecording(file: File, meetingId: string) {
  const session = getSession()
  if (!session) throw new Error("Chưa đăng nhập")
  const form = new FormData()
  form.append("file", file)
  form.append("workspaceId", session.workspaceId)
  form.append("meetingId", meetingId)
  // Multer chạy sau guard nên phạm vi quyền phải đi qua header (workspace-context.ts).
  const media = await api<{ _id: string; bucket: string; objectKey: string }>("/media-file/upload", {
    method: "POST",
    body: form,
    meetingId,
  })

  await api("/meeting-processing/transcribe", {
    method: "POST",
    body: { workspaceId: session.workspaceId, meetingId, bucket: media.bucket, objectKey: media.objectKey, fileId: media._id },
  })
  return meetingId
}

/**
 * Ai đang nói trong một câu ghi trực tiếp: vân giọng của câu (để gộp các câu
 * cùng người) và người tham dự có giọng đã xác nhận khớp nhất.
 */
export async function identifyLiveSpeaker(meetingId: string, wav: Blob) {
  const form = new FormData()
  form.append("audio", wav, "cau-noi.wav")
  const res = await api<{ embedding: number[] | null; seconds: number; match: { userId: string; score: number } | null }>(
    "/meeting-processing/live-speaker",
    { method: "POST", body: form, meetingId }
  )
  // seconds: số giây giọng nói của câu (đã bỏ khoảng lặng).
  return { embedding: res.embedding, seconds: res.seconds ?? 0, matchedUser: res.match ? toUiUser(res.match.userId) : null }
}

/**
 * Phiên âm trực tiếp bằng máy chủ: một câu (wav) → chữ (Whisper), vân giọng và
 * người tham dự khớp giọng. Dùng khi trình duyệt không tự nhận dạng được.
 */
export async function transcribeLiveUtterance(meetingId: string, wav: Blob) {
  const form = new FormData()
  form.append("audio", wav, "cau-noi.wav")
  const res = await api<{
    text: string
    embedding: number[] | null
    seconds: number
    match: { userId: string; score: number } | null
  }>("/meeting-processing/live-utterance", { method: "POST", body: form, meetingId })
  return {
    text: res.text,
    embedding: res.embedding,
    seconds: res.seconds ?? 0,
    matchedUser: res.match ? toUiUser(res.match.userId) : null,
  }
}

/**
 * Phiên âm trực tiếp kiểu cửa sổ trượt: phần âm thanh chưa chốt (wav) → các câu
 * kèm mốc (giây từ đầu đoạn gửi lên). Người nói nhận sau bằng identifyLiveSpeaker.
 */
export async function transcribeLiveWindow(meetingId: string, wav: Blob) {
  const form = new FormData()
  form.append("audio", wav, "cua-so.wav")
  const res = await api<{ segments: { start: number; end: number; text: string }[] }>("/meeting-processing/live-window", {
    method: "POST",
    body: form,
    meetingId,
  })
  return res.segments ?? []
}

/**
 * Ghép tâm giọng của từng "Người nói N" với người tham dự đã đăng ký giọng.
 * Tâm của nhiều câu ổn định hơn từng câu lẻ, nên nhận ra người mà so từng câu
 * không đủ ngưỡng. Trả về khoá → id người (phía giao diện).
 */
export async function matchLiveVoices(meetingId: string, voices: Record<string, number[]>) {
  const res = await api<{ matches: Record<string, { userId: string; score: number }> }>("/meeting-processing/live-voices", {
    method: "POST",
    body: { voices },
    meetingId,
  })
  return Object.fromEntries(Object.entries(res.matches ?? {}).map(([key, m]) => [key, toUiUser(m.userId)]))
}

/* ---------- Biên bản ---------- */

/** Bước chuyển trạng thái biên bản → route nghiệp vụ tương ứng. */
export function changeMinutesStatus(meetingId: string, from: MinutesStatus, to: MinutesStatus, versionId?: string) {
  const step =
    from === "draft" && to === "pending_approval"
      ? "submit"
      : (from === "pending_approval" || from === "draft") && to === "approved"
        ? "approve"
        : from === "approved" && to === "draft"
          ? "new-draft"
          : null
  if (!step) throw new Error("Bước chuyển trạng thái biên bản không hợp lệ")
  return api(`/workflow/meetings/${meetingId}/minutes/${step}`, { method: "POST", body: { versionId } })
}

export type MinutesEdit = {
  summary: string
  decisions: string[]
  openIssues: string[]
  /** Nội dung từng mục khi biên bản theo mẫu. */
  sections?: { title: string; content: string }[]
}

/** Người ghi sửa biên bản nháp của bản ghi mình. */
export const updateMinutes = (meetingId: string, versionId: string, edit: MinutesEdit) =>
  api(`/workflow/meetings/${meetingId}/minutes`, { method: "PUT", body: { versionId, ...edit } })

/** Chạy lại bước xử lý bị lỗi bằng tệp đã lưu (không tải lại). */
export const retryProcessing = (meetingId: string) =>
  api(`/workflow/meetings/${meetingId}/retry`, { method: "POST" })

/** Chỉ định người ghi âm chính (thư ký); `null` thì bỏ chỉ định. */
export const setMeetingRecorder = (meetingId: string, userId: string | null) =>
  api(`/workflow/meetings/${meetingId}/recorder`, { method: "PUT", body: { userId: toApiUser(userId) } })

/** Chỉ định người duyệt biên bản và đề xuất AI của cuộc họp; `null` thì bỏ chỉ định. */
export const setMeetingApprover = (meetingId: string, userId: string | null) =>
  api(`/workflow/meetings/${meetingId}/approver`, { method: "PUT", body: { userId: toApiUser(userId) } })

/* ---------- Giọng nói của tôi ---------- */

export type VoiceReviewStatus = "pending" | "approved" | "rejected"
export type VoiceQuality = "good" | "short" | "noisy"

export type VoiceStatus = {
  enrolled: boolean
  status?: VoiceReviewStatus
  quality?: VoiceQuality | null
  sampleCount?: number
  seconds?: number
  consentAt?: string
  updatedAt?: string
  hasSamples?: boolean
  /** Số vân giọng học thêm từ cuộc họp (sau khi có người xác nhận đoạn nói là của mình). */
  learnedCount?: number
}

/** Mẫu giọng của một thành viên (màn admin). */
export type MemberVoice = Required<Pick<VoiceStatus, "status" | "sampleCount" | "seconds" | "consentAt">> & {
  userId: string
  quality: VoiceQuality | null
  updatedAt: string | null
  hasSamples: boolean
  reviewedById: string | null
  reviewedAt: string | null
}

export const listMemberVoices = () =>
  api<MemberVoice[]>("/voice-profiles", { query: { workspaceId: workspaceId() } }).then((list) =>
    list.map((v) => ({ ...v, userId: toUiUser(v.userId)!, reviewedById: toUiUser(v.reviewedById) }))
  )

export const reviewMemberVoice = (userId: string, approve: boolean) =>
  api<MemberVoice>(`/voice-profiles/${toApiUser(userId)}/review`, { method: "POST", body: { workspaceId: workspaceId(), approve } })

export const deleteMemberVoice = (userId: string) =>
  api(`/voice-profiles/${toApiUser(userId)}`, { method: "DELETE", query: { workspaceId: workspaceId() } })

/** Mẫu đọc thứ `index` (từ 0): của mình, hoặc của thành viên khi là admin. */
export const voiceSample = (index: number, userId?: string) =>
  userId && userId !== ME
    ? apiBlob(`/voice-profiles/${toApiUser(userId)}/samples/${index}`, { query: { workspaceId: workspaceId() } })
    : apiBlob(`/me/voice/samples/${index}`)

/* ---------- Tài khoản ---------- */

export type Profile = { fullname?: string; email?: string; timezone?: string | null; language?: string | null }

export const getProfile = () => api<Profile>("/user/me")

export const updateProfile = (patch: { fullname?: string; timezone?: string; language?: string }) =>
  api<Profile>("/user/me", { method: "PUT", body: patch })

/* ---------- Nhật ký hoạt động ---------- */

export type ActivityType =
  | "permission_granted"
  | "speaker_assigned"
  | "minutes_edited"
  | "minutes_approved"
  | "task_approved"
  | "assignee_changed"
  | "integration_connected"
  | "sync_failed"
  | "retention_changed"
  | "voice_reviewed"
  | "template_changed"
  | "task_external_updated"

export type ActivityEntry = { id: string; at: string; actorId: string | null; type: ActivityType; target: string; meetingId?: string | null }

export const listActivity = (type?: ActivityType) =>
  api<{ _id: string; createdAt: string; actorId?: string | null; type: ActivityType; target: string; meetingId?: string | null }[]>(
    "/workflow/activity",
    { query: { workspaceId: workspaceId(), type } }
  ).then((rows) =>
    rows.map((r) => ({ id: r._id, at: r.createdAt, actorId: toUiUser(r.actorId), type: r.type, target: r.target, meetingId: r.meetingId }))
  )

/* ---------- Tích hợp ---------- */

export type IntegrationStatus = {
  providers: { key: "trello" | "telegram"; status: "connected" | "not_configured" | "error" | "unknown"; failed: number; lastSyncAt: string | null }[]
  history: {
    taskId: string
    title: string
    projectId: string | null
    provider: "trello" | "telegram"
    status: "synced" | "failed" | "skipped"
    externalId: string | null
    externalUrl: string | null
    error: string | null
    syncedAt: string | null
  }[]
}

export const getIntegrations = () => api<IntegrationStatus>("/workflow/integrations", { query: { workspaceId: workspaceId() } })

/* ---------- Mẫu biên bản ---------- */

export type MinutesTemplate = { id: string; name: string; sections: string[]; projectIds: string[] }

export const listMinutesTemplates = () =>
  api<{ _id: string; name: string; sections: string[]; projectIds: string[] }[]>("/workflow/minutes-templates", {
    query: { workspaceId: workspaceId() },
  }).then((list) => list.map((t) => ({ id: t._id, name: t.name, sections: t.sections, projectIds: t.projectIds })))

export const saveMinutesTemplate = (template: { id?: string; name: string; sections: string[]; projectIds: string[] }) =>
  template.id
    ? api(`/workflow/minutes-templates/${template.id}`, {
        method: "PUT",
        body: { name: template.name, sections: template.sections, projectIds: template.projectIds },
      })
    : api("/workflow/minutes-templates", {
        method: "POST",
        body: { workspaceId: workspaceId(), name: template.name, sections: template.sections, projectIds: template.projectIds },
      })

export const duplicateMinutesTemplate = (id: string) => api(`/workflow/minutes-templates/${id}/duplicate`, { method: "POST" })

export const deleteMinutesTemplate = (id: string) => api(`/workflow/minutes-templates/${id}`, { method: "DELETE" })

export const voiceStatus = () => api<VoiceStatus>("/me/voice")

/** Gửi các mẫu đọc; server chỉ giữ vân giọng, không giữ âm thanh. */
export function enrollVoice(samples: Blob[]) {
  const form = new FormData()
  samples.forEach((s, i) => form.append("samples", s, `mau-${i + 1}.${s.type.includes("mp4") ? "m4a" : "webm"}`))
  form.append("consent", "true")
  return api<VoiceStatus>("/me/voice", { method: "POST", body: form })
}

export const deleteVoice = () => api<VoiceStatus>("/me/voice", { method: "DELETE" })

/** Không duyệt: biên bản về nháp, lý do hiện lại cho người tạo cuộc họp. */
export const rejectMinutes = (meetingId: string, reason: string, versionId?: string) =>
  api(`/workflow/meetings/${meetingId}/minutes/reject`, { method: "POST", body: { reason, versionId } })

/* ---------- Thông báo ---------- */

export type NotificationKind =
  | "workspace_added"
  | "meeting_added"
  | "project_added"
  | "task_assigned"
  | "minutes_pending"
  | "minutes_approved"
  | "minutes_rejected"
  | "clarification_requested"
  | "clarification_answered"
  | "voice_pending"

export type AppNotification = {
  id: string
  kind: NotificationKind
  title: string
  detail?: string
  actorName?: string
  meetingId?: string
  projectId?: string
  taskId?: string
  at: string
}

export const getNotifications = () =>
  api<{ items: AppNotification[]; unread: number }>("/me/notifications", { query: { workspaceId: workspaceId() } })

export const markNotificationsSeen = () =>
  api("/me/notifications/seen", { method: "POST", body: { workspaceId: workspaceId() } })

/* ---------- Đề xuất AI ---------- */

type ReviewEdit = {
  title?: string
  assigneeId?: string | null
  deadline?: string | null
  priority?: Priority
  approverId?: string | null
}

const reviewBody = (edit: ReviewEdit) => ({
  ...(edit.title !== undefined ? { title: edit.title } : {}),
  ...(edit.assigneeId !== undefined ? { assigneeId: toApiUser(edit.assigneeId) } : {}),
  ...(edit.deadline !== undefined ? { deadline: dateToIso(edit.deadline) } : {}),
  ...(edit.priority !== undefined ? { priority: edit.priority } : {}),
  ...(edit.approverId !== undefined ? { approverId: toApiUser(edit.approverId) } : {}),
})

export const editReview = (id: string, edit: ReviewEdit) =>
  api(`/workflow/review-items/${id}`, { method: "PUT", body: reviewBody(edit) })

export const approveReview = (id: string, edit: ReviewEdit) =>
  api(`/workflow/review-items/${id}/approve`, { method: "POST", body: reviewBody(edit) })

export const rejectReview = (id: string, reason?: string) =>
  api(`/workflow/review-items/${id}/reject`, { method: "POST", body: { reason } })

/* ---------- Task ---------- */

type TaskPatch = {
  title?: string
  status?: TaskStatus
  blockedReason?: string
  assigneeId?: string | null
  deadline?: string | null
  priority?: Priority
}

export function updateTask(id: string, patch: TaskPatch) {
  return api(`/workflow/tasks/${id}`, {
    method: "PUT",
    body: {
      ...(patch.status ? { status: patch.status } : {}),
      ...(patch.blockedReason ? { blockedReason: patch.blockedReason } : {}),
      ...reviewBody(patch),
    },
  })
}

export async function loadTaskComments(id: string): Promise<TaskComment[]> {
  const list = await api<ApiComment[]>(`/workflow/tasks/${id}/comments`)
  return list.map(toComment)
}

export const addTaskComment = (id: string, body: string) =>
  api(`/workflow/tasks/${id}/comments`, { method: "POST", body: { body } })

/* ---------- Ghi chú, người nói ---------- */

export const addNote = (meetingId: string, note: { body: string; type: NoteType; visibility: "shared" | "private"; at: string }) => {
  const [h, m, s] = note.at.split(":").map(Number)
  return api(`/workflow/meetings/${meetingId}/notes`, {
    method: "POST",
    body: { body: note.body, type: toApiNoteType(note.type), visibility: note.visibility, recordingMs: ((h * 60 + m) * 60 + s) * 1000 || undefined },
  })
}

export const toggleNoteInMinutes = (noteId: string) => api(`/workflow/notes/${noteId}/toggle-minutes`, { method: "POST" })

/** Gắn nhãn người nói với thành viên, hoặc đặt tên tự nhập (`guestName`) cho người ngoài dự án. */
export const assignSpeaker = (
  meetingId: string,
  speakerLabel: string,
  userId: string | null,
  transcriptVersionId?: string,
  guestName?: string
) =>
  api<{ updatedSegments: number; voiceLearned?: boolean }>(`/workflow/meetings/${meetingId}/speakers`, {
    method: "POST",
    body: { speakerLabel, userId: toApiUser(userId), transcriptVersionId, guestName },
  })

/** Âm thanh của một bản ghi để nghe lại (tải cả tệp vì thẻ audio không gửi được token). */
export const recordAudio = (meetingId: string, recordId: string) =>
  apiBlob(`/workflow/meetings/${meetingId}/audio`, { query: { record: recordId } })

/** Chạy lại AI trên một bản ghi, dùng tên người nói đã gán. */
export const reanalyze = (meetingId: string, transcriptVersionId?: string) =>
  api(`/workflow/meetings/${meetingId}/reanalyze`, { method: "POST", meetingId, body: { transcriptVersionId } })

/* ---------- Dự án, thành viên ---------- */

export function createProject(input: { name: string; description?: string }) {
  const session = getSession()
  return api<{ _id: string }>("/project", {
    method: "POST",
    body: {
      workspaceId: workspaceId(),
      name: input.name,
      description: input.description || undefined,
      status: "active",
      createdById: session?.userId,
    },
  })
}

/** Thêm thành viên workspace vào dự án (hoặc đổi vai trò nếu đã có). */
export const addProjectMember = (projectId: string, userId: string, role: ProjectRole, discipline: Discipline | null) =>
  api(`/workflow/projects/${projectId}/members`, {
    method: "POST",
    body: { userId: toApiUser(userId), role, discipline },
  })

/** Người tạo dự án đổi quyền / vai trò chuyên môn của một thành viên (discipline null: bỏ vai trò). */
export const updateProjectMember = (
  projectId: string,
  userId: string,
  patch: { role?: ProjectRole; discipline?: Discipline | null }
) => api(`/workflow/projects/${projectId}/members/${toApiUser(userId)}`, { method: "PUT", body: patch })

/** Người tạo dự án xoá một thành viên khỏi dự án. */
export const removeProjectMember = (projectId: string, userId: string) =>
  api(`/workflow/projects/${projectId}/members/${toApiUser(userId)}`, { method: "DELETE" })

/**
 * Mời vào workspace. Người đã có tài khoản nhận lời mời (chuông thông báo + mail),
 * chấp nhận thì mới thành thành viên (`pending`); email chưa có tài khoản nhận
 * mail mời để đăng ký.
 */
export const inviteMember = (identifier: string, role: "ADMIN" | "MEMBER" | "VIEWER") =>
  api<{ invited?: boolean; pending?: boolean; mailed?: boolean; email?: string }>("/workflow/members/invite", {
    method: "POST",
    body: { workspaceId: workspaceId(), identifier, role },
  })

/** Owner/Admin huỷ lời mời còn đang chờ. */
export const cancelInvitation = (userId: string) =>
  api(`/workflow/members/${toApiUser(userId)}/invite`, { method: "DELETE", query: { workspaceId: workspaceId() } })

export type WorkspaceInvitation = {
  workspaceId: string
  workspaceName: string
  role: WorkspaceRole
  inviterName?: string
  invitedAt?: string
}

/** Lời mời vào workspace đang chờ mình trả lời (mọi workspace). */
export const listInvitations = () => api<WorkspaceInvitation[]>("/workflow/invitations")

export const acceptInvitation = (wsId: string) =>
  api<{ workspaceId: string; workspaceName: string; role: WorkspaceRole }>(`/workflow/invitations/${wsId}/accept`, {
    method: "POST",
  })

export const declineInvitation = (wsId: string) => api(`/workflow/invitations/${wsId}/decline`, { method: "POST" })

/** Rời workspace đang mở (không dùng cho Owner). */
export const leaveWorkspace = () => api(`/workflow/workspaces/${workspaceId()}/leave`, { method: "POST" })

/** Owner xoá workspace đang mở; gõ lại đúng tên để xác nhận. */
export const deleteWorkspace = (confirmName: string) =>
  api(`/workflow/workspaces/${workspaceId()}`, { method: "DELETE", body: { confirmName } })

/**
 * Sau khi rời / xoá workspace đang mở: chuyển sang workspace còn lại (ưu tiên
 * workspace có dự án) rồi tải lại toàn trang.
 */
export async function moveToAnotherWorkspace() {
  const current = workspaceId()
  const rest = (await listWorkspaces()).filter((w) => w._id !== current)
  const next = rest.find((w) => (w.projectCount ?? 0) > 0) ?? rest[0]
  if (next) switchWorkspace(next)
  window.location.assign(next ? "/dashboard" : "/login")
}

/* ---------- Bot ghi âm Google Meet ---------- */

export type BotStatus = "queued" | "joining" | "waiting_admission" | "recording" | "left" | "failed" | "cancelled"

export type BotSession = { _id: string; status: BotStatus; error?: string | null; startedAt?: string | null }

export const getBot = (meetingId: string) => api<BotSession | null>(`/workflow/meetings/${meetingId}/bot`)
/** Mời bot; có `joinAt` (ISO) thì bot vào phòng đúng lúc đó, không thì vào ngay. */
export const inviteBot = (meetingId: string, joinAt?: string) =>
  api<BotSession>(`/workflow/meetings/${meetingId}/bot`, { method: "POST", body: joinAt ? { joinAt } : {} })
export const stopBot = (meetingId: string) => api<BotSession>(`/workflow/meetings/${meetingId}/bot/stop`, { method: "POST" })

/* ---------- Tri thức: hỏi đáp, nguồn, tài liệu cuộc họp ---------- */

export type KnowledgeSourceType = "transcript" | "minutes" | "decision" | "action_item" | "document"

export type KnowledgeCitation = {
  n: number
  meetingId: string
  meetingTitle: string
  /** ISO, Core bổ sung từ cuộc họp. */
  meetingDate?: string
  projectId?: string | null
  sourceType: KnowledgeSourceType
  sourceId: string
  startMs?: number
  speaker?: string
  quote: string
}

export type KnowledgeAnswer = {
  /** Hội thoại chứa lượt hỏi này; null khi dịch vụ AI chưa lưu hội thoại. */
  threadId: string | null
  messageId: string | null
  /** Có dấu [n] trỏ tới citations. */
  answer: string
  list?: string[]
  insufficient: boolean
  model: string
  citations: KnowledgeCitation[]
}

export type KnowledgeSource = {
  meetingId: string
  meetingTitle: string
  meetingDate?: string
  projectId: string | null
  sourceType: KnowledgeSourceType
  sourceId: string
  title: string
  chunks: number
  indexedAt: string
}

/**
 * Core lọc cuộc họp theo quyền người hỏi rồi mới chuyển câu hỏi cho AI. Không
 * gửi lịch sử: AI đọc các lượt trước của `threadId` từ DB. Thiếu `threadId` thì
 * mở hội thoại mới.
 */
export const askKnowledge = (question: string, threadId: string | null) =>
  api<KnowledgeAnswer>("/workflow/knowledge/ask", {
    method: "POST",
    body: { workspaceId: workspaceId(), question, threadId: threadId ?? undefined },
  })

export type KnowledgeThreadSummary = {
  threadId: string
  title: string
  messageCount: number
  createdAt: string
  updatedAt: string
}

export type KnowledgeThreadMessage = {
  messageId: string
  role: "user" | "assistant"
  content: string
  list?: string[]
  citations: KnowledgeCitation[]
  insufficient: boolean
  /** Core che câu trả lời có nguồn từ cuộc họp mình không còn quyền xem. */
  redacted?: boolean
  createdAt: string
}

export type KnowledgeThread = { threadId: string; title: string; messages: KnowledgeThreadMessage[] }

export const listKnowledgeThreads = () =>
  api<KnowledgeThreadSummary[]>("/workflow/knowledge/threads", { query: { workspaceId: workspaceId() } })

export const getKnowledgeThread = (id: string) =>
  api<KnowledgeThread>(`/workflow/knowledge/threads/${id}`, { query: { workspaceId: workspaceId() } })

export const renameKnowledgeThread = (id: string, title: string) =>
  api<{ threadId: string; title: string }>(`/workflow/knowledge/threads/${id}`, {
    method: "PATCH",
    body: { workspaceId: workspaceId(), title },
  })

export const deleteKnowledgeThread = (id: string) =>
  api(`/workflow/knowledge/threads/${id}`, { method: "DELETE", query: { workspaceId: workspaceId() } })

export const loadKnowledgeSources = () =>
  api<KnowledgeSource[]>("/workflow/knowledge/sources", { query: { workspaceId: workspaceId() } })

export type MeetingDocument = {
  _id: string
  meetingId: string
  fileName: string
  mimetype: string
  sizeBytes: number
  uploadedById: string | null
  createdAt: string | null
}

/** Đuôi tệp backend nhận (ảnh và PDF scan thì AI đọc bằng OCR); giới hạn dung lượng trùng với core-service. */
export const DOCUMENT_ACCEPT = ".pdf,.docx,.txt,.md,.png,.jpg,.jpeg,.webp"
export const DOCUMENT_MAX_MB = 20

export const listMeetingDocuments = (meetingId: string) =>
  api<MeetingDocument[]>(`/workflow/meetings/${meetingId}/documents`)

export function uploadMeetingDocument(meetingId: string, file: File): Promise<MeetingDocument> {
  const form = new FormData()
  form.append("file", file)
  return api<MeetingDocument>(`/workflow/meetings/${meetingId}/documents`, { method: "POST", body: form })
}

export const deleteMeetingDocument = (fileId: string) => api(`/workflow/documents/${fileId}`, { method: "DELETE" })

/** Nội dung tài liệu để xem trước: tải qua fetch có token (iframe / img không tự gửi token được). */
export const documentContent = (fileId: string) => apiBlob(`/workflow/documents/${fileId}/content`)
