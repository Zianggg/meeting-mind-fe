/**
 * Tự nhận người nói khi ghi âm trên trình duyệt.
 *
 * Nhận dạng giọng nói của trình duyệt chỉ trả chữ, không biết ai nói. Mỗi câu
 * vừa chốt, lấy đoạn âm thanh của câu đó gửi server tính vân giọng: khớp người
 * tham dự đã đăng ký giọng thì ra tên, không thì gộp với câu trước có giọng
 * giống ("Người nói N"). Chỉ là gợi ý trong lúc họp; bản chính thức tách người
 * nói lại trên toàn bộ bản ghi sau khi kết thúc.
 */

const TARGET_RATE = 16000
/** Giữ bấy nhiêu giây âm thanh gần nhất để cắt đoạn của câu vừa chốt. */
const KEEP_SECONDS = 30
/** Câu dài hơn thì chỉ lấy đoạn cuối (vân giọng không cần cả câu). */
const MAX_UTTERANCE_SECONDS = 15
/** Nhận dạng của trình duyệt báo câu mới hơi muộn so với lúc bắt đầu nói. */
const PREROLL_SECONDS = 0.8
/** Cosine tối thiểu để coi hai câu là cùng một người (vân giọng câu ngắn dao động hơn mẫu đăng ký). */
export const SAME_SPEAKER = 0.55

/** Âm thanh micro gần nhất, theo đồng hồ của AudioContext. */
export class AudioTail {
  private readonly ctx: AudioContext
  private readonly source: MediaStreamAudioSourceNode
  private readonly node: ScriptProcessorNode
  private chunks: { end: number; data: Float32Array }[] = []
  paused = false

  constructor(stream: MediaStream) {
    let ctx: AudioContext
    try {
      // Xin sẵn 16 kHz để khỏi đổi tần số; trình duyệt không cho thì tự đổi khi cắt.
      ctx = new AudioContext({ sampleRate: TARGET_RATE })
    } catch {
      ctx = new AudioContext()
    }
    this.ctx = ctx
    this.source = ctx.createMediaStreamSource(stream)
    this.node = ctx.createScriptProcessor(4096, 1, 1)
    this.node.onaudioprocess = (e) => {
      if (this.paused) return
      this.chunks.push({ end: ctx.currentTime, data: new Float32Array(e.inputBuffer.getChannelData(0)) })
      const oldest = ctx.currentTime - KEEP_SECONDS
      while (this.chunks.length && this.chunks[0].end < oldest) this.chunks.shift()
    }
    // Node chỉ chạy khi nối tới đầu ra; không chép tín hiệu nên loa im lặng.
    this.source.connect(this.node)
    this.node.connect(ctx.destination)
  }

  now() {
    return this.ctx.currentTime
  }

  /** Âm thanh 16 kHz mono trong khoảng [from, to] (giây theo `now()`). */
  slice(from: number, to: number): Float32Array {
    const rate = this.ctx.sampleRate
    const parts: Float32Array[] = []
    for (const c of this.chunks) {
      const start = c.end - c.data.length / rate
      if (c.end <= from || start >= to) continue
      const a = Math.max(0, Math.floor((from - start) * rate))
      const b = Math.min(c.data.length, Math.ceil((to - start) * rate))
      parts.push(c.data.subarray(a, b))
    }
    const total = parts.reduce((n, p) => n + p.length, 0)
    const joined = new Float32Array(total)
    let offset = 0
    for (const p of parts) {
      joined.set(p, offset)
      offset += p.length
    }
    return resample(joined, rate, TARGET_RATE)
  }

  /** Đoạn âm thanh của câu vừa chốt: từ lúc câu bắt đầu (trừ độ trễ nhận dạng) tới giờ. */
  utterance(startedAt: number | null): Float32Array {
    const to = this.now()
    const from = Math.max((startedAt ?? to - 4) - PREROLL_SECONDS, to - MAX_UTTERANCE_SECONDS)
    return this.slice(from, to)
  }

  close() {
    this.node.onaudioprocess = null
    this.source.disconnect()
    this.node.disconnect()
    void this.ctx.close().catch(() => {})
  }
}

/** Đổi tần số lấy mẫu kiểu trung bình khối (đủ cho vân giọng, không cần chất lượng nghe). */
export function resample(input: Float32Array, from: number, to: number): Float32Array {
  if (from === to) return input
  const ratio = from / to
  const out = new Float32Array(Math.floor(input.length / ratio))
  for (let i = 0; i < out.length; i++) {
    const a = Math.floor(i * ratio)
    const b = Math.min(input.length, Math.floor((i + 1) * ratio))
    let sum = 0
    for (let j = a; j < b; j++) sum += input[j]
    out[i] = b > a ? sum / (b - a) : input[a] ?? 0
  }
  return out
}

/** WAV PCM 16-bit mono. */
export function encodeWav(samples: Float32Array, rate = TARGET_RATE): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2)
  const view = new DataView(buffer)
  const text = (offset: number, s: string) => [...s].forEach((ch, i) => view.setUint8(offset + i, ch.charCodeAt(0)))
  text(0, "RIFF")
  view.setUint32(4, 36 + samples.length * 2, true)
  text(8, "WAVE")
  text(12, "fmt ")
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  text(36, "data")
  view.setUint32(40, samples.length * 2, true)
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true)
  }
  return new Blob([buffer], { type: "audio/wav" })
}

const norm = (v: number[]) => Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1

export function cosine(a: number[], b: number[]) {
  if (a.length !== b.length) return -1
  return a.reduce((s, x, i) => s + x * b[i], 0) / (norm(a) * norm(b))
}

/**
 * Người nói của một câu mới:
 * - khớp người tham dự đã đăng ký giọng → người đó;
 * - giống trung bình giọng của một người nói đã có trong buổi → người đó;
 * - chưa có câu nào có vân giọng → giữ nguyên (null);
 * - còn lại → người nói mới.
 * `known` là các câu trước đã có vân giọng, gắn theo người nói hiện tại (kể cả
 * khi người ghi sửa tay) — sửa tay vì thế cũng dạy luôn cho câu sau.
 */
export function pickSpeaker(
  vector: number[],
  known: { speakerId: string; vector: number[] }[],
  matchedUser: string | null,
  threshold = SAME_SPEAKER
): { speakerId: string | null; newSpeaker: boolean } {
  if (matchedUser) return { speakerId: matchedUser, newSpeaker: false }
  const groups = new Map<string, number[]>()
  for (const k of known) {
    const unit = k.vector.map((x) => x / norm(k.vector))
    const sum = groups.get(k.speakerId)
    groups.set(k.speakerId, sum ? sum.map((x, i) => x + unit[i]) : unit)
  }
  if (!groups.size) return { speakerId: null, newSpeaker: false }
  let best: { id: string; score: number } | null = null
  for (const [id, sum] of groups) {
    const score = cosine(vector, sum)
    if (!best || score > best.score) best = { id, score }
  }
  return best && best.score >= threshold ? { speakerId: best.id, newSpeaker: false } : { speakerId: null, newSpeaker: true }
}
