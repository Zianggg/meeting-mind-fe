import { api, ApiError, apiBlob, clearSession, getSession, saveSession } from "@/lib/api/client"

import { bodyOf, headersOf, mockFetch, ok, reply, session } from "./fetch-mock"

beforeEach(() => localStorage.clear())

describe("phiên đăng nhập trong localStorage", () => {
  it("lưu, đọc và xoá phiên; dữ liệu hỏng thì coi như chưa đăng nhập", () => {
    expect(getSession()).toBeNull()
    saveSession(session())
    expect(getSession()).toEqual(session())
    clearSession()
    expect(getSession()).toBeNull()
    localStorage.setItem("mm_session", "{hỏng")
    expect(getSession()).toBeNull()
  })
})

describe("api()", () => {
  it("gửi token, workspace, ngôn ngữ tiếng Việt và query JSON hoá; trả về data", async () => {
    saveSession(session())
    const fetchMock = mockFetch(() => ok([{ _id: "m1" }]))

    const data = await api("/me/meetings", { query: { workspaceId: "ws1", condition: { a: 1 }, skip: undefined }, meetingId: "m9" })

    expect(data).toEqual([{ _id: "m1" }])
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe(`/api/me/meetings?workspaceId=ws1&condition=${encodeURIComponent('{"a":1}')}`)
    expect(init?.method).toBe("GET")
    expect(headersOf(fetchMock)).toEqual({
      "Content-Type": "application/json",
      "Accept-Language": "vi",
      Authorization: "Bearer access-1",
      "x-workspace-id": "ws1",
      "x-meeting-id": "m9",
    })
  })

  it("anonymous không gửi token; body object gửi dạng JSON", async () => {
    saveSession(session())
    const fetchMock = mockFetch(() => ok({ accessToken: "a" }))
    await api("/auth/login", { method: "POST", body: { username: "u" }, anonymous: true })
    expect(headersOf(fetchMock).Authorization).toBeUndefined()
    expect(bodyOf(fetchMock)).toEqual({ username: "u" })
  })

  it("FormData gửi nguyên, không tự đặt Content-Type", async () => {
    const fetchMock = mockFetch(() => ok({ _id: "f1" }))
    const form = new FormData()
    form.append("file", new Blob(["x"]), "a.wav")
    await api("/media-file/upload", { method: "POST", body: form })
    expect(fetchMock.mock.calls[0][1]!.body).toBe(form)
    expect(headersOf(fetchMock)["Content-Type"]).toBeUndefined()
  })

  it("401 thì đổi token mới một lần, lưu phiên mới rồi gửi lại", async () => {
    saveSession(session())
    const fetchMock = mockFetch((url, init) => {
      if (url === "/api/auth/refresh") return ok({ accessToken: "access-2" })
      const auth = (init.headers as Record<string, string>).Authorization
      return auth === "Bearer access-2" ? ok("dữ liệu") : reply(401, { success: false, message: "jwt expired" })
    })

    await expect(api("/me/tasks")).resolves.toBe("dữ liệu")
    expect(fetchMock.mock.calls.map(([u]) => u)).toEqual(["/api/me/tasks", "/api/auth/refresh", "/api/me/tasks"])
    expect(bodyOf(fetchMock, 1)).toEqual({ refreshToken: "refresh-1" })
    expect(getSession()).toMatchObject({ accessToken: "access-2", refreshToken: "refresh-1" })
  })

  it("401 mà đổi token thất bại thì xoá phiên và báo hết hạn", async () => {
    saveSession(session())
    mockFetch(() => reply(401, { success: false, message: "invalid token" }))
    const err = await api("/me/tasks").catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err).toMatchObject({ message: "Phiên đăng nhập đã hết hạn", status: 401 })
    expect(getSession()).toBeNull()
  })

  it("401 khi chưa đăng nhập: không đổi token, trả lỗi của máy chủ", async () => {
    const fetchMock = mockFetch(() => reply(401, { success: false, message: "Sai mật khẩu" }))
    await expect(api("/auth/login", { method: "POST", anonymous: true })).rejects.toMatchObject({ message: "Sai mật khẩu", status: 401 })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("success:false dù HTTP 200 vẫn là lỗi; không đọc được JSON thì báo mã HTTP", async () => {
    mockFetch(() => reply(200, { success: false, message: "Không đủ quyền" }))
    await expect(api("/x")).rejects.toMatchObject({ message: "Không đủ quyền", status: 200 })
    mockFetch(() => reply(502, undefined))
    await expect(api("/x")).rejects.toMatchObject({ message: "HTTP 502", status: 502 })
  })
})

describe("apiBlob()", () => {
  it("trả nội dung nhị phân, có đổi token khi 401", async () => {
    saveSession(session())
    const audio = new Blob(["RIFF"], { type: "audio/wav" })
    let first = true
    mockFetch((url) => {
      if (url === "/api/auth/refresh") return ok({ accessToken: "access-2", refreshToken: "refresh-2" })
      if (first) {
        first = false
        return reply(401, {})
      }
      return reply(200, undefined, audio)
    })
    await expect(apiBlob("/me/voice/samples/0")).resolves.toBe(audio)
    expect(getSession()?.refreshToken).toBe("refresh-2")
  })

  it("lỗi thì ném ApiError với thông điệp máy chủ; đổi token thất bại thì hết phiên", async () => {
    mockFetch(() => reply(404, { message: "Không có mẫu giọng" }))
    await expect(apiBlob("/me/voice/samples/9")).rejects.toMatchObject({ message: "Không có mẫu giọng", status: 404 })
    saveSession(session())
    mockFetch(() => reply(401, undefined))
    await expect(apiBlob("/me/voice/samples/0")).rejects.toMatchObject({ message: "Phiên đăng nhập đã hết hạn" })
  })
})
