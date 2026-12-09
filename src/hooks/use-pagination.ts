import { useState } from "react"

export type Pagination<T> = {
  /** Trang đang xem (từ 1), đã kẹp trong [1, pages]. */
  page: number
  pages: number
  /** Các mục của trang đang xem. */
  pageItems: T[]
  /** Thứ tự (từ 1) của mục đầu và cuối trang; [0, 0] khi danh sách rỗng. */
  range: readonly [from: number, to: number]
  total: number
  hasPrev: boolean
  hasNext: boolean
  setPage: (page: number) => void
  next: () => void
  prev: () => void
  /** Về trang 1, gọi khi bộ lọc đổi. */
  reset: () => void
}

/**
 * Chia một danh sách bất kỳ thành từng trang. Trang được kẹp theo số trang thật,
 * nên khi bộ lọc làm danh sách ngắn lại thì không rơi vào trang rỗng.
 */
export function usePagination<T>(items: readonly T[], pageSize: number): Pagination<T> {
  const [page, setPage] = useState(1)
  const total = items.length
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const current = Math.min(page, pages)
  const start = (current - 1) * pageSize
  const end = Math.min(current * pageSize, total)

  return {
    page: current,
    pages,
    pageItems: items.slice(start, end),
    range: total ? [start + 1, end] : [0, 0],
    total,
    hasPrev: current > 1,
    hasNext: current < pages,
    setPage,
    next: () => setPage(Math.min(current + 1, pages)),
    prev: () => setPage(Math.max(current - 1, 1)),
    reset: () => setPage(1),
  }
}
