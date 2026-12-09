import { TODAY } from "@/lib/data/meetings"

const WEEKDAYS = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"]

function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export { addDays }

/** "2026-10-05" → "05/10". */
export function shortDate(iso: string | null | undefined) {
  return iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "—"
}

/** "2026-10-05" → "05/10/2026". */
export function longDate(iso: string) {
  return `${shortDate(iso)}/${iso.slice(0, 4)}`
}

export function weekday(iso: string) {
  return WEEKDAYS[new Date(`${iso}T00:00:00Z`).getUTCDay()]
}

/** Hôm nay / Ngày mai / Hôm qua, còn lại là thứ trong tuần. */
// TODAY đổi khi nạp dữ liệu (setToday), nên ngày mai/hôm qua tính lại mỗi lần gọi.
export function relativeDay(iso: string) {
  if (iso === TODAY) return "Hôm nay"
  if (iso === addDays(TODAY, 1)) return "Ngày mai"
  if (iso === addDays(TODAY, -1)) return "Hôm qua"
  return weekday(iso)
}

export function isNearDay(iso: string) {
  return iso === TODAY || iso === addDays(TODAY, 1) || iso === addDays(TODAY, -1)
}

export function addMinutes(time: string, minutes: number) {
  const [h, m] = time.split(":").map(Number)
  const total = h * 60 + m + minutes
  return `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`
}

export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 864e5)
}

export function hhmmss(totalSeconds: number) {
  return [Math.floor(totalSeconds / 3600), Math.floor((totalSeconds % 3600) / 60), totalSeconds % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":")
}

export function nowTime() {
  return new Date().toTimeString().slice(0, 5)
}

/** Date → giá trị input datetime-local "YYYY-MM-DDTHH:mm" theo giờ máy. */
export function toLocalInput(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}
