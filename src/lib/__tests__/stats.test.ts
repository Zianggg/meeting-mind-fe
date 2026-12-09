import { setToday } from "@/lib/data/meetings"
import { countBy, deadlinesAhead, meetingsPerWeek, minutesStages, mondayOf, sourceTypes, workloadByAssignee } from "@/lib/stats"

import { meeting, task } from "./fixtures"

// 2026-10-14 là Thứ Tư; tuần này bắt đầu Thứ Hai 12/10.
const TODAY = "2026-10-14"

beforeEach(() => setToday(TODAY))

describe("mondayOf", () => {
  it.each([
    ["2026-10-12", "2026-10-12"], // chính Thứ Hai
    ["2026-10-14", "2026-10-12"], // giữa tuần
    ["2026-10-18", "2026-10-12"], // Chủ nhật vẫn thuộc tuần bắt đầu Thứ Hai trước đó
    ["2026-11-01", "2026-10-26"], // qua tháng
    ["2027-01-02", "2026-12-28"], // qua năm
  ])("%s → %s", (iso, monday) => {
    expect(mondayOf(iso)).toBe(monday)
  })
})

describe("meetingsPerWeek", () => {
  it("trả đúng số tuần, tuần cuối là 'Tuần này', biên tuần tính cả hai đầu", () => {
    const meetings = [
      meeting({ id: "a", date: "2026-10-12" }), // Thứ Hai tuần này
      meeting({ id: "b", date: "2026-10-18" }), // Chủ nhật tuần này
      meeting({ id: "c", date: "2026-10-11" }), // Chủ nhật tuần trước
      meeting({ id: "d", date: "2026-08-01" }), // ngoài khoảng 8 tuần
    ]
    const points = meetingsPerWeek(meetings)
    expect(points).toHaveLength(8)
    expect(points.at(-1)).toEqual({ key: "2026-10-12", label: "Tuần này", value: 2, hint: "12/10 – 18/10" })
    expect(points.at(-2)).toMatchObject({ key: "2026-10-05", label: "05/10", value: 1 })
    expect(points[0].key).toBe("2026-08-24")
    expect(points.reduce((s, p) => s + p.value, 0)).toBe(3)
  })

  it("số tuần tuỳ chỉnh", () => {
    expect(meetingsPerWeek([], 3).map((p) => p.key)).toEqual(["2026-09-28", "2026-10-05", "2026-10-12"])
  })
})

describe("deadlinesAhead", () => {
  it("đếm task quá hạn riêng và task theo từng ngày từ hôm nay, bỏ task Done/không hạn", () => {
    const tasks = [
      task({ id: "1", deadline: "2026-10-01" }),
      task({ id: "2", deadline: "2026-10-13" }),
      task({ id: "3", deadline: TODAY }),
      task({ id: "4", deadline: TODAY, status: "done" }),
      task({ id: "5", deadline: "2026-10-16" }),
      task({ id: "6", deadline: null }),
      task({ id: "7", deadline: "2026-12-31" }),
    ]
    const { overdue, days } = deadlinesAhead(tasks, 7)
    expect(overdue).toBe(2)
    expect(days).toHaveLength(7)
    expect(days[0]).toEqual({ key: TODAY, label: "Hôm nay", value: 1, hint: "14/10" })
    expect(days[2]).toMatchObject({ key: "2026-10-16", label: "16/10", value: 1 })
    expect(days.reduce((s, d) => s + d.value, 0)).toBe(2)
  })
})

describe("countBy", () => {
  it("khởi tạo 0 cho mọi khoá và bỏ giá trị ngoài danh sách", () => {
    const items = [{ s: "a" }, { s: "a" }, { s: "c" }, { s: "zzz" }] as { s: "a" | "b" | "c" }[]
    expect(countBy(items, (i) => i.s, ["a", "b", "c"] as const)).toEqual({ a: 2, b: 0, c: 1 })
  })

  it("dùng được với hằng số nguồn ghi và chặng biên bản", () => {
    const counts = countBy([meeting({ sourceType: "upload" })], (m) => m.sourceType, sourceTypes)
    expect(counts).toEqual({ meeting_link: 0, in_person: 0, live_caption: 0, upload: 1 })
    expect(minutesStages.flatMap((s) => s.phases)).toContain("pending_review")
  })
})

describe("workloadByAssignee", () => {
  it("gom theo người, nhiều việc chưa xong nhất lên đầu, đếm quá hạn", () => {
    const tasks = [
      task({ assigneeId: "u1", status: "done" }),
      task({ assigneeId: "u1", status: "done" }),
      task({ assigneeId: "u1", status: "todo" }),
      task({ assigneeId: "u2", status: "in_progress", deadline: "2026-10-01" }),
      task({ assigneeId: "u2", status: "blocked" }),
      task({ assigneeId: null, status: "todo" }),
    ]
    const rows = workloadByAssignee(tasks)
    expect(rows.map((r) => r.id)).toEqual(["u2", "u1", ""])
    expect(rows[0]).toEqual({
      id: "u2",
      total: 2,
      overdue: 1,
      parts: { todo: 0, in_progress: 1, blocked: 1, done: 0 },
    })
    expect(rows[1].parts.done).toBe(2)
  })

  it("bằng số việc mở thì người tổng nhiều hơn đứng trước; giới hạn số hàng", () => {
    const tasks = [
      task({ assigneeId: "a", status: "todo" }),
      task({ assigneeId: "b", status: "todo" }),
      task({ assigneeId: "b", status: "done" }),
      task({ assigneeId: "c", status: "todo" }),
    ]
    expect(workloadByAssignee(tasks).map((r) => r.id)[0]).toBe("b")
    expect(workloadByAssignee(tasks, 2)).toHaveLength(2)
  })
})
