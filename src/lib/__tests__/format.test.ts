import { setToday } from "@/lib/data/meetings"
import {
  addDays,
  addMinutes,
  daysBetween,
  hhmmss,
  isNearDay,
  longDate,
  nowTime,
  relativeDay,
  shortDate,
  toLocalInput,
  weekday,
} from "@/lib/format"

beforeEach(() => setToday("2026-10-14"))

describe("định dạng ngày", () => {
  it("shortDate / longDate, thiếu ngày thì gạch ngang", () => {
    expect(shortDate("2026-10-05")).toBe("05/10")
    expect(shortDate(null)).toBe("—")
    expect(shortDate(undefined)).toBe("—")
    expect(longDate("2026-10-05")).toBe("05/10/2026")
  })

  it("addDays qua tháng, qua năm, năm nhuận", () => {
    expect(addDays("2026-10-31", 1)).toBe("2026-11-01")
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31")
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29")
  })

  it("weekday trả tên thứ tiếng Việt", () => {
    expect(weekday("2026-10-12")).toBe("Thứ Hai")
    expect(weekday("2026-10-18")).toBe("Chủ nhật")
  })

  it("relativeDay: Hôm nay / Ngày mai / Hôm qua, còn lại là thứ", () => {
    expect(relativeDay("2026-10-14")).toBe("Hôm nay")
    expect(relativeDay("2026-10-15")).toBe("Ngày mai")
    expect(relativeDay("2026-10-13")).toBe("Hôm qua")
    expect(relativeDay("2026-10-17")).toBe("Thứ Bảy")
    expect(isNearDay("2026-10-15")).toBe(true)
    expect(isNearDay("2026-10-20")).toBe(false)
  })

  it("daysBetween đếm số ngày có dấu", () => {
    expect(daysBetween("2026-10-01", "2026-10-14")).toBe(13)
    expect(daysBetween("2026-10-14", "2026-10-01")).toBe(-13)
  })
})

describe("định dạng giờ", () => {
  it("addMinutes cộng phút, quay vòng qua nửa đêm", () => {
    expect(addMinutes("09:30", 45)).toBe("10:15")
    expect(addMinutes("23:50", 20)).toBe("00:10")
  })

  it("hhmmss đổi số giây sang HH:MM:SS", () => {
    expect(hhmmss(0)).toBe("00:00:00")
    expect(hhmmss(3725)).toBe("01:02:05")
  })

  it("toLocalInput cho input datetime-local, nowTime dạng HH:mm", () => {
    expect(toLocalInput(new Date(2026, 0, 5, 7, 3))).toBe("2026-01-05T07:03")
    expect(nowTime()).toMatch(/^\d{2}:\d{2}$/)
  })
})
