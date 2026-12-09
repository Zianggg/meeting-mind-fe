import { isPastDue } from "@/lib/data/meetings"
import { appendLiveHistory, loadLiveHistory } from "@/lib/live-history"
import { createAccess } from "@/lib/permissions"
import { isEntryActive, isLeafActive, leafTitle, mainNav, settingsNav } from "@/lib/navigation"
import { parseRole, ROLE_COOKIE, writeRoleCookie } from "@/lib/session"

beforeEach(() => localStorage.clear())

describe("cookie vai trò (session.ts)", () => {
  it("parseRole chỉ nhận vai trò hợp lệ", () => {
    expect(parseRole("pm")).toBe("pm")
    expect(parseRole("superuser")).toBeNull()
    expect(parseRole(undefined)).toBeNull()
  })

  it("writeRoleCookie ghi rồi xoá cookie", () => {
    writeRoleCookie("admin")
    expect(document.cookie).toContain(`${ROLE_COOKIE}=admin`)
    writeRoleCookie(null)
    expect(document.cookie).not.toContain(`${ROLE_COOKIE}=admin`)
  })
})

describe("lịch sử phiên âm trực tiếp (live-history.ts)", () => {
  const line = { text: "Xin chào", at: "00:00:01", speaker: "Người nói 1" }

  it("thêm lần ghi mới với số thứ tự tăng dần, lưu vào localStorage", () => {
    appendLiveHistory("m1", "09:00", [line])
    const next = appendLiveHistory("m1", "10:00", [line, line])
    expect(next.map((s) => s.no)).toEqual([1, 2])
    expect(loadLiveHistory("m1")).toEqual(next)
    expect(loadLiveHistory("m2")).toEqual([])
  })

  it("không lưu lần ghi rỗng; dữ liệu hỏng trả mảng rỗng", () => {
    expect(appendLiveHistory("m1", "09:00", [])).toEqual([])
    localStorage.setItem("mm.live.m1", "{không phải json")
    expect(loadLiveHistory("m1")).toEqual([])
    localStorage.setItem("mm.live.m1", '{"a":1}')
    expect(loadLiveHistory("m1")).toEqual([])
  })

  it("chỉ giữ 20 lần ghi gần nhất", () => {
    let history = loadLiveHistory("m1")
    for (let i = 0; i < 22; i++) history = appendLiveHistory("m1", `t${i}`, [line])
    expect(history).toHaveLength(20)
    expect(history[0].no).toBe(3)
    expect(history.at(-1)!.no).toBe(22)
  })
})

describe("menu (navigation.ts)", () => {
  it("mục cha sáng khi đang ở trang con; mục lá khớp chính xác", () => {
    const meetings = mainNav.find((e) => e.title === "Cuộc họp")!
    expect(isEntryActive("/meetings/upcoming", meetings)).toBe(true)
    expect(isEntryActive("/projects/abc", mainNav.find((e) => e.href === "/projects")!)).toBe(true)
    expect(isEntryActive("/dashboard", meetings)).toBe(false)
    expect(isLeafActive("/meetings", "/meetings")).toBe(true)
    expect(isLeafActive("/meetings/upcoming", "/meetings")).toBe(false)
  })

  it("tiêu đề và mục hiện theo quyền", () => {
    const board = mainNav.flatMap((e) => e.children ?? []).find((l) => l.href === "/work/board")!
    expect(leafTitle(board, createAccess("member"))).toBe("Việc của tôi")
    expect(leafTitle(board, createAccess("admin"))).toBe("Task board")
    const adminOnly = settingsNav.children!.filter((l) => l.show && !l.show(createAccess("member")))
    expect(adminOnly.map((l) => l.href)).toContain("/settings/members")
    expect(adminOnly.every((l) => l.show!(createAccess("admin")))).toBe(true)
  })
})

describe("isPastDue (data/meetings.ts)", () => {
  const now = new Date("2026-10-14T12:00:00")
  it("cuộc họp đã lên lịch mà quá giờ kết thúc thì là quá giờ", () => {
    expect(isPastDue({ phase: "scheduled", date: "2026-10-14", time: "10:00", durationMin: 60 }, now)).toBe(true)
    expect(isPastDue({ phase: "scheduled", date: "2026-10-14", time: "11:30", durationMin: 60 }, now)).toBe(false)
    // Không có thời lượng: mặc định 60 phút.
    expect(isPastDue({ phase: "bot_scheduled", date: "2026-10-14", time: "10:30", durationMin: 0 }, now)).toBe(true)
  })

  it("cuộc họp đã xử lý hoặc ngày giờ hỏng thì không tính", () => {
    expect(isPastDue({ phase: "completed", date: "2026-01-01", time: "10:00", durationMin: 60 }, now)).toBe(false)
    expect(isPastDue({ phase: "scheduled", date: "không-phải-ngày", time: "", durationMin: 60 }, now)).toBe(false)
  })
})
