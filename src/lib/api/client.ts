import type { WorkspaceRole } from "@/lib/data/types"

/**
 * Gọi core-service qua rewrite `/api` (next.config.ts).
 *
 * Phiên đăng nhập nằm trong localStorage nên chỉ component phía client gọi API.
 */

const BASE = "/api"
const SESSION_KEY = "mm_session"

export type Session = {
  accessToken: string
  refreshToken: string
  userId: string
  username: string
  fullname?: string
  email?: string
  workspaceId: string
  workspaceName: string
  workspaceRole: WorkspaceRole
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message)
  }
}

export function getSession(): Session | null {
  if (typeof window === "undefined") return null
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

export function saveSession(session: Session) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session))
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY)
}

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"
  /** Object thì gửi JSON; FormData (tải tệp) thì gửi nguyên, trình duyệt tự đặt boundary. */
  body?: unknown
  /** Giá trị object được JSON hoá, ví dụ `condition`. */
  query?: Record<string, unknown>
  /** Phạm vi xét quyền, gửi qua header thay vì nhét vào body/condition. */
  meetingId?: string
  /** Bỏ token, dùng cho đăng nhập. */
  anonymous?: boolean
}

function buildUrl(path: string, query?: Record<string, unknown>) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null) continue
    params.set(key, typeof value === "object" ? JSON.stringify(value) : String(value))
  }
  const qs = params.toString()
  return `${BASE}${path}${qs ? `?${qs}` : ""}`
}

async function send(path: string, options: RequestOptions, session: Session | null) {
  const form = options.body instanceof FormData
  const headers: Record<string, string> = form ? {} : { "Content-Type": "application/json" }
  // Giao diện chỉ có tiếng Việt: thông báo lỗi của server cũng lấy tiếng Việt, không theo ngôn ngữ trình duyệt.
  headers["Accept-Language"] = "vi"
  if (session && !options.anonymous) {
    headers.Authorization = `Bearer ${session.accessToken}`
    if (session.workspaceId) headers["x-workspace-id"] = session.workspaceId
  }
  if (options.meetingId) headers["x-meeting-id"] = options.meetingId
  return fetch(buildUrl(path, options.query), {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : form ? (options.body as FormData) : JSON.stringify(options.body),
  })
}

/**
 * Token hết hạn (JWT_EXP mặc định 1 giờ) thì đổi token mới một lần rồi gửi lại.
 * Tải tệp cũng đi đường này: FormData gửi lại được, nên mở trang quá 1 giờ rồi
 * tải lên không bị văng phiên.
 */
async function refresh(session: Session): Promise<Session | null> {
  const res = await send("/auth/refresh", { method: "POST", body: { refreshToken: session.refreshToken }, anonymous: true }, null)
  const json = await res.json().catch(() => null)
  if (!res.ok || !json?.data?.accessToken) return null
  const next = { ...session, accessToken: json.data.accessToken, refreshToken: json.data.refreshToken ?? session.refreshToken }
  saveSession(next)
  return next
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let session = options.anonymous ? null : getSession()
  let res = await send(path, options, session)
  if (res.status === 401 && session) {
    session = await refresh(session)
    if (!session) {
      clearSession()
      throw new ApiError("Phiên đăng nhập đã hết hạn", 401)
    }
    res = await send(path, options, session)
  }
  const json = await res.json().catch(() => null)
  if (!res.ok || json?.success === false) {
    throw new ApiError(json?.message ?? `HTTP ${res.status}`, res.status)
  }
  return json.data as T
}

/** Như `api` nhưng trả về nội dung nhị phân (nghe mẫu giọng: thẻ audio không gửi được token). */
export async function apiBlob(path: string, options: RequestOptions = {}): Promise<Blob> {
  let session = getSession()
  let res = await send(path, options, session)
  if (res.status === 401 && session) {
    session = await refresh(session)
    if (!session) {
      clearSession()
      throw new ApiError("Phiên đăng nhập đã hết hạn", 401)
    }
    res = await send(path, options, session)
  }
  if (!res.ok) {
    const json = await res.json().catch(() => null)
    throw new ApiError(json?.message ?? `HTTP ${res.status}`, res.status)
  }
  return res.blob()
}
