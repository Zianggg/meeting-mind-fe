import { matchesSearch, normalizeSearch } from "@/lib/text"

describe("normalizeSearch", () => {
  it("bỏ dấu tiếng Việt, đổi đ/Đ, chữ thường và cắt khoảng trắng", () => {
    expect(normalizeSearch("  Họp Tiến Độ  ")).toBe("hop tien do")
    expect(normalizeSearch("ĐỖ ĐỨC Được")).toBe("do duc duoc")
    expect(normalizeSearch("Nguyễn Thị Ánh")).toBe("nguyen thi anh")
  })
})

describe("matchesSearch", () => {
  it("tìm không phân biệt dấu, hoa thường trong bất kỳ trường nào", () => {
    expect(matchesSearch("tien do", "Họp tiến độ tuần 3")).toBe(true)
    expect(matchesSearch("LAN", "Sprint review", "Nguyễn Lan")).toBe(true)
    expect(matchesSearch("đức", "Duc Anh")).toBe(true)
    expect(matchesSearch("khach hang", "Họp tiến độ", "Nguyễn Lan")).toBe(false)
  })

  it("chuỗi tìm rỗng hoặc toàn khoảng trắng khớp mọi thứ", () => {
    expect(matchesSearch("", "bất kỳ")).toBe(true)
    expect(matchesSearch("   ")).toBe(true)
  })
})
