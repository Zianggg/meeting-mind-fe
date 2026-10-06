/** Chuẩn hóa chuỗi tiếng Việt để tìm kiếm không phân biệt dấu và hoa/thường. */
export function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim()
}

export function matchesSearch(query: string, ...fields: string[]) {
  const needle = normalizeSearch(query)
  if (!needle) return true
  return fields.some((field) => normalizeSearch(field).includes(needle))
}
