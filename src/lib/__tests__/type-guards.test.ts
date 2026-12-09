import { isMeetingPhase, isNoteType, isPriority, isReviewStatus, isTaskStatus, oneOf } from "@/lib/data/types"

describe("type guard sinh từ danh sách giá trị (oneOf)", () => {
  it("chỉ nhận chuỗi có trong danh sách", () => {
    const isColor = oneOf(["red", "green"] as const)
    expect(isColor("red")).toBe(true)
    expect(isColor("blue")).toBe(false)
    expect(isColor(1)).toBe(false)
    expect(isColor(null)).toBe(false)
  })

  it("thu hẹp kiểu chuỗi từ API thành union của giao diện", () => {
    const fromApi: unknown = "in_progress"
    // Sau guard TypeScript hiểu đây là TaskStatus, không cần ép kiểu `as`.
    const status = isTaskStatus(fromApi) ? fromApi : "todo"
    expect(status).toBe("in_progress")
    expect(isPriority("urgent")).toBe(false)
    expect(isReviewStatus("merged")).toBe(true)
    expect(isNoteType("mark")).toBe(true)
    expect(isMeetingPhase("archived")).toBe(false)
  })
})
