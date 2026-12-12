import { act, fireEvent, render, screen } from "@testing-library/react"

import { FinishingDialog } from "@/components/record/finishing-dialog"

const push = jest.fn()
jest.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/tasks" }))

const rec = {
  finishing: null as null | Record<string, unknown>,
  session: null,
  phase: "idle",
  error: null,
  closeFinishing: jest.fn(),
  minimizeFinishing: jest.fn(),
}
jest.mock("@/components/providers/recording-store", () => ({ useRecording: () => rec }))
let meetings: Record<string, unknown>[] = []
const reloadWorkspace = jest.fn()
jest.mock("@/components/providers/workspace-store", () => ({ useWorkspace: () => ({ meetings, reloadWorkspace }) }))

const meeting = (id: string, o: object) => ({ id, date: "2026-12-12", projectId: "", ...o })
const finishing = (id: string, minimized = false) => ({ meetingId: id, title: "Họp tuần", seconds: 40, notes: 0, minimized })

beforeEach(() => {
  jest.useFakeTimers()
  jest.clearAllMocks()
})
afterEach(() => jest.useRealTimers())

describe("FinishingDialog", () => {
  it("hiện phần trăm tăng dần; Chạy nền thì thu nhỏ chứ không đóng hẳn", () => {
    rec.finishing = finishing("a")
    meetings = [meeting("a", { phase: "processing", processing: { step: 1, label: "Đang chuyển giọng nói" } })]
    render(<FinishingDialog />)
    const now = () => Number(screen.getByRole("progressbar").getAttribute("aria-valuenow"))
    const first = now()
    act(() => void jest.advanceTimersByTime(4000))
    expect(now()).toBeGreaterThan(first)
    expect(screen.getByText(`${now()}%`)).toBeInTheDocument()
    expect(reloadWorkspace).toHaveBeenCalled()
    fireEvent.click(screen.getByRole("button", { name: "Chạy nền" }))
    expect(rec.minimizeFinishing).toHaveBeenCalledWith(true)
    expect(rec.closeFinishing).not.toHaveBeenCalled()
  })

  it("thu nhỏ: vẫn thấy phần trăm, vẫn hỏi lại server, mở lại được", () => {
    rec.finishing = finishing("b", true)
    meetings = [meeting("b", { phase: "processing", processing: { step: 2, label: "Đang phân tích" } })]
    render(<FinishingDialog />)
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(screen.getByText(/^khoảng \d+%$/)).toBeInTheDocument()
    act(() => void jest.advanceTimersByTime(3000))
    expect(reloadWorkspace).toHaveBeenCalled()
    fireEvent.click(screen.getByRole("button", { name: "Chi tiết" }))
    expect(rec.minimizeFinishing).toHaveBeenCalledWith(false)
  })

  it("thu nhỏ và đã xong: báo xong, mở thẳng biên bản", () => {
    rec.finishing = finishing("c", true)
    meetings = [meeting("c", { phase: "draft" })]
    render(<FinishingDialog />)
    expect(screen.getByText("Đã xử lý xong")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Xem biên bản" }))
    expect(push).toHaveBeenCalledWith("/meetings/c?tab=minutes")
  })
})
