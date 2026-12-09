import { setToday } from "@/lib/data/meetings"
import { people } from "@/lib/data/people"
import { computeRisks, isOverdue, riskRules } from "@/lib/risks"

import { task } from "./fixtures"

const TODAY = "2026-10-10"

beforeEach(() => {
  setToday(TODAY)
  people.u1 = { id: "u1", name: "Nguyễn Lan", fullName: "Nguyễn Lan", tone: "" }
})

describe("isOverdue", () => {
  it("task chưa xong có hạn trước hôm nay là quá hạn", () => {
    expect(isOverdue(task({ deadline: "2026-10-09" }))).toBe(true)
  })

  it("hạn đúng hôm nay chưa tính là quá hạn", () => {
    expect(isOverdue(task({ deadline: TODAY }))).toBe(false)
  })

  it("task đã Done hoặc không có hạn thì không quá hạn", () => {
    expect(isOverdue(task({ deadline: "2026-01-01", status: "done" }))).toBe(false)
    expect(isOverdue(task({ deadline: null }))).toBe(false)
  })
})

describe("computeRisks", () => {
  it("sinh cảnh báo quá hạn và bị chặn, kèm lý do bị chặn", () => {
    const flags = computeRisks(
      [
        task({ id: "a", deadline: "2026-10-01" }),
        task({ id: "b", status: "blocked", blockedReason: "Chờ API" }),
        task({ id: "c", deadline: "2026-12-01" }),
      ],
      new Set()
    )
    expect(flags.map((f) => f.key)).toEqual(["overdue|a", "blocked|b"])
    expect(flags[1]).toMatchObject({ type: "blocked", reason: "Chờ API", taskId: "b", projectId: "p1" })
  })

  it("phụ thuộc chưa Done thì cảnh báo, phụ thuộc đã Done thì không", () => {
    const tasks = [
      task({ id: "dep", title: "Thiết kế DB", status: "in_progress" }),
      task({ id: "x", dependsOnId: "dep" }),
      task({ id: "done-dep", status: "done" }),
      task({ id: "y", dependsOnId: "done-dep" }),
    ]
    const flags = computeRisks(tasks, new Set())
    expect(flags).toHaveLength(1)
    expect(flags[0]).toMatchObject({ type: "blocked_dependency", taskId: "x", reason: "Chờ: Thiết kế DB" })
  })

  it('"Dồn deadline": đủ 5 task chưa xong cùng ngày cho một người thì cảnh báo', () => {
    const five = Array.from({ length: 5 }, (_, i) => task({ id: `t${i}`, deadline: "2026-10-20" }))
    const flags = computeRisks(five, new Set())
    const conflict = flags.find((f) => f.type === "deadline_conflict")
    expect(conflict).toMatchObject({
      key: "deadline_conflict|Nguyễn Lan có 5 deadline ngày 20/10",
      userId: "u1",
      deadline: "2026-10-20",
    })
    expect(riskRules[conflict!.type].label).toBe("Dồn deadline")
  })

  it('"Dồn deadline": 4 task, task đã Done hoặc khác người thì không đủ ngưỡng', () => {
    const tasks = [
      ...Array.from({ length: 4 }, (_, i) => task({ id: `t${i}`, deadline: "2026-10-20" })),
      task({ id: "done", deadline: "2026-10-20", status: "done" }),
      task({ id: "other", deadline: "2026-10-20", assigneeId: "u2" }),
      task({ id: "nobody", deadline: "2026-10-20", assigneeId: null }),
    ]
    expect(computeRisks(tasks, new Set()).filter((f) => f.type === "deadline_conflict")).toEqual([])
  })

  it("người chưa có trong danh bạ thì hiện id thay tên", () => {
    const tasks = Array.from({ length: 6 }, (_, i) => task({ id: `t${i}`, assigneeId: "ghost", deadline: "2026-11-02" }))
    const [flag] = computeRisks(tasks, new Set())
    expect(flag.title).toBe("ghost có 6 deadline ngày 02/11")
  })

  it("bỏ qua cảnh báo theo khoá đã ignore", () => {
    const tasks = [task({ id: "a", deadline: "2026-10-01" }), task({ id: "b", deadline: "2026-10-02" })]
    const flags = computeRisks(tasks, new Set(["overdue|a"]))
    expect(flags.map((f) => f.key)).toEqual(["overdue|b"])
  })
})
