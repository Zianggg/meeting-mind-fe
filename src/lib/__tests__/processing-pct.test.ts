import { estimatePct, stepPct, trackPct, type FinishStage } from "@/lib/processing-pct"

describe("estimatePct", () => {
  it("tăng dần trong một bước và không lấn sang bước sau dù chờ rất lâu", () => {
    const stages: [FinishStage, number][] = [[0, 20], [1, 70], [3, 99]]
    for (const [stage, end] of stages) {
      let last = -1
      for (const t of [0, 1, 3, 10, 60, 3600]) {
        const pct = estimatePct(stage, t, 60)
        expect(pct).toBeGreaterThanOrEqual(last)
        expect(pct).toBeLessThanOrEqual(end)
        last = pct
      }
    }
    expect(estimatePct(5, 0)).toBe(100)
  })

  it("bản ghi dài thì chạy chậm hơn", () => {
    expect(estimatePct(1, 5, 3600)).toBeLessThan(estimatePct(1, 5, 60))
  })
})

describe("stepPct", () => {
  it("từ 0 ở đầu bước, không báo 100 khi bước chưa xong", () => {
    expect(stepPct(1, estimatePct(1, 0))).toBe(0)
    expect(stepPct(1, 45)).toBe(50)
    expect(stepPct(1, estimatePct(1, 1e6))).toBe(99)
    expect(stepPct(5, 100)).toBe(100)
  })
})

describe("trackPct", () => {
  it("giữ mốc khi đóng mở lại, sang bước mới thì không lùi", () => {
    const a = trackPct("m1", 1, 0, 60)
    const b = trackPct("m1", 1, 4000)
    expect(b).toBeGreaterThan(a)
    expect(trackPct("m1", 1, 4000)).toBe(b)
    const c = trackPct("m1", 3, 5000)
    expect(c).toBeGreaterThanOrEqual(b)
    expect(trackPct("m1", 5, 6000)).toBe(100)
  })

  it("ghi lại cuộc họp đó hoặc lâu không xem thì tính từ đầu", () => {
    trackPct("m2", 3, 0)
    expect(trackPct("m2", 1, 60_000)).toBe(estimatePct(1, 0))
    trackPct("m3", 3, 0)
    expect(trackPct("m3", 3, 600_000)).toBe(estimatePct(3, 0))
  })
})
