import type { Session } from "@/lib/api/client"

/** Phản hồi giả tối thiểu mà client.ts dùng: ok, status, json(), blob(). */
export function reply(status: number, body: unknown, blob?: Blob) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => {
      if (body === undefined) throw new SyntaxError("Unexpected end of JSON input")
      return body
    },
    blob: async () => blob ?? new Blob([]),
  }
}

/** Phản hồi thành công theo chuẩn core-service: { success, data }. */
export const ok = (data: unknown) => reply(200, { success: true, data })

type Route = (url: string, init: RequestInit) => ReturnType<typeof reply> | undefined

/**
 * Thay `fetch` toàn cục bằng jest.fn: mỗi lời gọi đi qua `route`, không khớp thì
 * trả 404 để test thấy ngay đường gọi lạ.
 */
export function mockFetch(route: Route) {
  const fn = jest.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const res = route(String(input), init)
    return (res ?? reply(404, { success: false, message: `Không có route giả cho ${String(input)}` })) as unknown as Response
  })
  global.fetch = fn as unknown as typeof fetch
  return fn
}

/** Header của lời gọi thứ `i`. */
export const headersOf = (fn: jest.Mock, i = 0) => (fn.mock.calls[i][1] as RequestInit).headers as Record<string, string>

/** Body JSON của lời gọi thứ `i`. */
export const bodyOf = (fn: jest.Mock, i = 0) => JSON.parse((fn.mock.calls[i][1] as RequestInit).body as string)

export const session = (overrides: Partial<Session> = {}): Session => ({
  accessToken: "access-1",
  refreshToken: "refresh-1",
  userId: "backend-me",
  username: "dinh",
  workspaceId: "ws1",
  workspaceName: "Nhóm 1",
  workspaceRole: "MEMBER",
  ...overrides,
})
