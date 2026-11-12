/**
 * Lời phiên âm trực tiếp của các lần ghi trước, theo từng cuộc họp.
 *
 * Phiên âm trực tiếp chỉ nằm trong bộ nhớ trang: ghi lần mới hay tải lại trang
 * là mất. Lưu lại ở trình duyệt (localStorage) để người ghi vẫn xem được mọi
 * lần ghi của cuộc họp đó, lần mới ở trên. Bản chính thức vẫn là transcript
 * phiên âm lại trên máy chủ.
 */

export type PastLine = { text: string; at: string; speaker: string }
export type PastSession = { no: number; startedAt: string; lines: PastLine[] }

const KEY = (meetingId: string) => `mm.live.${meetingId}`
/** Giữ bấy nhiêu lần ghi gần nhất của mỗi cuộc họp. */
const MAX_SESSIONS = 20

export function loadLiveHistory(meetingId: string): PastSession[] {
  try {
    const raw = window.localStorage.getItem(KEY(meetingId))
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

/** Thêm một lần ghi vừa xong; trả về lịch sử mới. */
export function appendLiveHistory(meetingId: string, startedAt: string, lines: PastLine[]): PastSession[] {
  const past = loadLiveHistory(meetingId)
  if (!lines.length) return past
  const next = [...past, { no: (past.at(-1)?.no ?? 0) + 1, startedAt, lines }].slice(-MAX_SESSIONS)
  try {
    window.localStorage.setItem(KEY(meetingId), JSON.stringify(next))
  } catch {
    // Hết chỗ lưu của trình duyệt: bỏ qua, vẫn hiện trong phiên này.
  }
  return next
}
