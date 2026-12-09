import { render, screen } from "@testing-library/react"

import { LandingCta } from "@/components/landing/landing-cta"
import { getSession } from "@/lib/api/client"

jest.mock("@/lib/api/client", () => ({ getSession: jest.fn() }))
const mockGetSession = getSession as jest.MockedFunction<typeof getSession>

describe("LandingCta", () => {
  it("chưa đăng nhập: mời đăng nhập và tạo workspace", () => {
    mockGetSession.mockReturnValue(null)
    render(<LandingCta variant="hero" />)
    expect(screen.getByRole("link", { name: "Đăng nhập" })).toHaveAttribute("href", "/login")
    expect(screen.getByRole("link", { name: "Tạo workspace" })).toHaveAttribute("href", "/register")
    expect(screen.queryByRole("link", { name: "Vào ứng dụng" })).not.toBeInTheDocument()
  })

  it("đã có phiên: chỉ một nút vào thẳng ứng dụng", () => {
    mockGetSession.mockReturnValue({ accessToken: "t" } as unknown as ReturnType<typeof getSession>)
    render(<LandingCta variant="header" />)
    expect(screen.getByRole("link", { name: "Vào ứng dụng" })).toHaveAttribute("href", "/dashboard")
    expect(screen.queryByRole("link", { name: "Đăng nhập" })).not.toBeInTheDocument()
  })
})
