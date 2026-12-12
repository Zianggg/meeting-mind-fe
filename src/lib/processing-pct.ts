/**
 * Phần trăm xử lý bản ghi, ƯỚC LƯỢNG theo thời gian: máy chủ chỉ báo đang ở bước
 * nào (tải lên, phiên âm, phân tích), không báo xong bao nhiêu. Mỗi bước chiếm một
 * khoảng; trong khoảng đó số tăng theo thời gian thường gặp rồi chậm dần, không
 * vượt sang bước sau khi máy chủ chưa báo. Giao diện ghi "Khoảng N%".
 */

/** Số bước đã xong: 0 đang lưu / tải lên, 1 đang phiên âm, 3 đang phân tích, 5 xong. */
export type FinishStage = 0 | 1 | 3 | 5

const BANDS: Record<Exclude<FinishStage, 5>, [number, number]> = { 0: [2, 20], 1: [20, 70], 3: [70, 99] }

/** Chưa biết độ dài bản ghi thì coi như 10 phút. */
const DEFAULT_AUDIO_S = 600

/**
 * Số giây một bước thường mất. Đo trên các job thật ngày 10–12/12/2026: phiên âm
 * 40 s âm thanh mất 5 s, 10 phút mất 8 s, 23 phút mất 15 s; phân tích 4–9 s.
 */
export function expectedSeconds(stage: Exclude<FinishStage, 5>, audioSeconds = DEFAULT_AUDIO_S): number {
  if (stage === 0) return 3 + audioSeconds / 120
  if (stage === 1) return 5 + audioSeconds / 140
  return 6
}

/** Phần trăm (số nguyên) sau `elapsed` giây ở một bước. */
export function estimatePct(stage: FinishStage, elapsed: number, audioSeconds?: number): number {
  if (stage === 5) return 100
  const [lo, hi] = BANDS[stage]
  const ratio = Math.max(0, elapsed) / expectedSeconds(stage, audioSeconds)
  return Math.floor(lo + (hi - lo) * (1 - Math.exp(-1.6 * ratio)))
}

/** Phần trăm riêng của bước đang chạy, suy từ phần trăm chung; chưa xong thì tối đa 99. */
export function stepPct(stage: FinishStage, pct: number): number {
  if (stage === 5) return 100
  const [lo, hi] = BANDS[stage]
  return Math.min(99, Math.max(0, Math.round(((pct - lo) / (hi - lo)) * 100)))
}

type Track = { stage: FinishStage; since: number; seen: number; audioSeconds?: number }

/** Không ai hỏi tới lâu hơn chừng này thì lần sau là một lượt xử lý khác. */
const STALE_MS = 120_000

const tracks = new Map<string, Track>()

/**
 * Phần trăm của một cuộc họp lúc `now` (mili giây). Mốc bắt đầu từng bước giữ ở cấp
 * module để hộp thoại, thanh nổi và trang cuộc họp cùng hiện một con số, và đóng mở
 * lại không chạy từ đầu.
 */
export function trackPct(meetingId: string, stage: FinishStage, now: number, audioSeconds?: number): number {
  const prev = tracks.get(meetingId)
  const fresh = !prev || now - prev.seen > STALE_MS || stage < prev.stage
  const track: Track = {
    stage,
    since: fresh || prev.stage !== stage ? now : prev.since,
    seen: now,
    audioSeconds: audioSeconds ?? (fresh ? undefined : prev.audioSeconds),
  }
  tracks.set(meetingId, track)
  return estimatePct(stage, (now - track.since) / 1000, track.audioSeconds)
}
