import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import { LoginForm } from "@/components/auth/login-form"
import { getSession } from "@/lib/api/client"
import { mockFetch, ok, reply } from "@/lib/api/__tests__/fetch-mock"

const push = jest.fn()
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: jest.fn(), prefetch: jest.fn() }),
}))

const toastSuccess = jest.fn()
jest.mock("sonner", () => ({
  toast: { success: (...args: unknown[]) => toastSuccess(...args), error: jest.fn() },
}))

/** API giả: máy chủ chưa bật Google; đăng nhập trả `login` cho /auth/login. */
function backend(login: () => ReturnType<typeof reply>) {
  return mockFetch((url) => {
    if (url === "/api/auth/providers") return ok({ google: null, inviteByEmail: false })
    if (url === "/api/auth/login") return login()
    if (url === "/api/user/me") return ok({ _id: "u1", username: "admin" })
    if (url === "/api/me/workspaces") return ok([{ _id: "ws1", name: "Nhóm Một", role: "OWNER", projectCount: 1 }])
    if (url.startsWith("/api/me/projects")) return ok([])
  })
}

async function fillAndSubmit(username: string, password: string) {
  const user = userEvent.setup()
  render(<LoginForm />)
  if (username) await user.type(screen.getByRole("textbox", { name: /Tên đăng nhập hoặc Email/ }), username)
  if (password) await user.type(screen.getByLabelText("Mật khẩu"), password)
  await user.click(screen.getByRole("button", { name: "Đăng nhập →" }))
  return user
}

beforeEach(() => {
  localStorage.clear()
  document.cookie = "mm_role=; path=/; max-age=0"
})

describe("LoginForm", () => {
  it("bỏ trống thì báo nhập đủ, không gọi API đăng nhập", async () => {
    const fetchMock = backend(() => ok({}))
    await fillAndSubmit("", "")
    expect(await screen.findByRole("alert")).toHaveTextContent("Nhập tên đăng nhập và mật khẩu")
    expect(fetchMock.mock.calls.some(([u]) => u === "/api/auth/login")).toBe(false)
  })

  it("sai mật khẩu (401) hiện lỗi tiếng Việt và đánh dấu ô nhập không hợp lệ", async () => {
    backend(() => reply(401, { success: false, message: "Unauthorized" }))
    await fillAndSubmit("admin", "sai-mat-khau")

    expect(await screen.findByRole("alert")).toHaveTextContent("Tên đăng nhập hoặc mật khẩu không đúng")
    expect(screen.getByLabelText("Mật khẩu")).toHaveAttribute("aria-invalid", "true")
    expect(screen.getByRole("button", { name: "Đăng nhập →" })).toBeEnabled()
    expect(push).not.toHaveBeenCalled()
    expect(getSession()).toBeNull()
  })

  it("gõ lại sau khi lỗi thì ẩn thông báo lỗi", async () => {
    backend(() => reply(401, { success: false, message: "Unauthorized" }))
    const user = await fillAndSubmit("admin", "sai")
    await screen.findByRole("alert")
    await user.type(screen.getByLabelText("Mật khẩu"), "x")
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })

  it("máy chủ lỗi 5xx hoặc mất mạng hiện câu dễ hiểu", async () => {
    backend(() => reply(503, undefined))
    await fillAndSubmit("admin", "123")
    expect(await screen.findByRole("alert")).toHaveTextContent("Máy chủ đang gặp sự cố, thử lại sau ít phút")
  })

  it("mất kết nối (fetch ném TypeError) báo kiểm tra mạng", async () => {
    const fetchMock = backend(() => ok({}))
    fetchMock.mockImplementation(async (input) => {
      if (String(input) === "/api/auth/providers") return ok({ google: null }) as unknown as Response
      throw new TypeError("Failed to fetch")
    })
    await fillAndSubmit("admin", "123")
    expect(await screen.findByRole("alert")).toHaveTextContent("Không kết nối được máy chủ, kiểm tra mạng rồi thử lại")
  })

  it("nút con mắt hiện / ẩn mật khẩu", async () => {
    backend(() => ok({}))
    const user = userEvent.setup()
    render(<LoginForm />)
    const input = screen.getByLabelText("Mật khẩu")
    expect(input).toHaveAttribute("type", "password")
    await user.click(screen.getByRole("button", { name: "Hiện mật khẩu" }))
    expect(input).toHaveAttribute("type", "text")
    await user.click(screen.getByRole("button", { name: "Ẩn mật khẩu" }))
    expect(input).toHaveAttribute("type", "password")
  })

  it("đăng nhập đúng: lưu phiên, ghi cookie vai trò, báo thành công và vào trang chủ", async () => {
    backend(() => ok({ accessToken: "a1", refreshToken: "r1" }))
    await fillAndSubmit("  admin  ", "dung-mat-khau")

    await waitFor(() => expect(push).toHaveBeenCalledWith("/dashboard"))
    expect(toastSuccess).toHaveBeenCalledWith("Đã đăng nhập", { description: "Nhóm Một" })
    expect(getSession()).toMatchObject({ username: "admin", workspaceId: "ws1", accessToken: "a1" })
    expect(document.cookie).toContain("mm_role=admin")
  })
})
