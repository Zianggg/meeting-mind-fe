/**
 * Tự nhận người nói khi ghi âm trên trình duyệt.
 *
 * Nhận dạng giọng nói chỉ trả chữ, không biết ai nói. Mỗi câu vừa chốt, lấy
 * đoạn âm thanh của câu đó gửi server tính vân giọng (và khớp người tham dự đã
 * đăng ký giọng). Sau mỗi câu, gộp cụm lại vân giọng của cả buổi theo đúng cách
 * của bước tách người nói chính thức, nên câu đầu buổi (ít dữ liệu, dễ nhận
 * nhầm) được sửa dần khi nghe thêm. Chỉ là gợi ý trong lúc họp; bản chính thức
 * tách người nói lại trên toàn bộ bản ghi sau khi kết thúc.
 */

const TARGET_RATE = 16000
/** Giữ bấy nhiêu giây âm thanh gần nhất: đủ cho cửa sổ phiên âm chưa chốt và đoạn của câu vừa chốt. */
const KEEP_SECONDS = 60
/** Câu dài hơn thì chỉ lấy đoạn cuối (vân giọng không cần cả câu). */
const MAX_UTTERANCE_SECONDS = 15
/** Nhận dạng của trình duyệt báo câu mới hơi muộn so với lúc bắt đầu nói. */
const PREROLL_SECONDS = 0.8

/**
 * Gộp cụm như ai-worker (diarizer.py): average linkage theo cosine, ngưỡng 0,3.
 * Ngưỡng cũ 0,55 (so với tâm từng người) quá chặt với micro laptop: hai câu của
 * cùng một người chỉ giống nhau ~0,2–0,6, nên bản ghi thật 2 người ra 7 người.
 */
export const SAME_SPEAKER = 0.3
/** "Người nói" có tổng ít hơn ngần này giây giọng nói gộp vào người giống nhất. */
export const MIN_SPEAKER_SECONDS = 2
/** Chỉ gộp cụm lại bấy nhiêu câu gần nhất (~10–15 phút nói) cho nhẹ máy; câu cũ hơn giữ nguyên. */
export const RECLUSTER_LIMIT = 150

/** Nhịp gửi cửa sổ phiên âm khi máy chủ rảnh. */
export const WINDOW_STEP_MS = 1000
/** Máy chủ chậm mấy cũng không chờ quá lâu: người ghi cần thấy chữ còn chạy. */
const WINDOW_MAX_DELAY_MS = 6000

/** Nghỉ bao lâu trước khi gửi cửa sổ kế tiếp, theo thời gian lượt vừa rồi: máy chủ dùng chung một model cho mọi phiên. */
export function nextWindowDelay(tookMs: number): number {
  return Math.min(WINDOW_MAX_DELAY_MS, Math.max(WINDOW_STEP_MS, tookMs * 2))
}

/** Dưới mức này coi như micro im lặng hẳn (không cần gửi đi phiên âm). */
const SOUND_FLOOR = 0.003

/** Phát hiện câu nói theo năng lượng: đủ cho cắt câu khi phiên âm bằng máy chủ. */
const VAD_FRAME_SECONDS = 0.03
/** Im lặng bấy lâu thì coi như hết câu. */
const VAD_END_SILENCE = 0.7
/** Câu dài hơn thì cắt bớt gửi đi (người nói liền một mạch). */
const VAD_MAX_SECONDS = 12
/** Ngắn hơn thì bỏ (tiếng gõ bàn, ho…). */
const VAD_MIN_SPEECH = 0.5

/** Âm thanh micro gần nhất, theo đồng hồ của AudioContext. */
export class AudioTail {
  private readonly ctx: AudioContext
  private readonly source: MediaStreamAudioSourceNode
  private readonly node: ScriptProcessorNode
  private chunks: { end: number; data: Float32Array }[] = []
  paused = false
  /** Có thì báo mỗi câu vừa nói xong: [from, to] theo `now()`. */
  onUtterance: ((from: number, to: number) => void) | null = null
  /** Bắt đầu / thôi nói (để giao diện hiện "đang nói…"). */
  onSpeech: ((active: boolean) => void) | null = null
  /** Lần gần nhất micro có tiếng (không hoàn toàn im lặng), theo `now()`. */
  lastSoundAt = 0
  private floor = 0.005
  private loud = 0
  private speechStart: number | null = null
  private lastVoice = 0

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
      const data = new Float32Array(e.inputBuffer.getChannelData(0))
      const end = ctx.currentTime
      this.chunks.push({ end, data })
      const oldest = end - KEEP_SECONDS
      while (this.chunks.length && this.chunks[0].end < oldest) this.chunks.shift()
      let sum = 0
      for (let i = 0; i < data.length; i++) sum += data[i] * data[i]
      if (Math.sqrt(sum / data.length) > SOUND_FLOOR) this.lastSoundAt = end
      this.detect(data, end - data.length / ctx.sampleRate)
    }
    // Node chỉ chạy khi nối tới đầu ra; không chép tín hiệu nên loa im lặng.
    this.source.connect(this.node)
    this.node.connect(ctx.destination)
  }

  now() {
    return this.ctx.currentTime
  }

  /** Mốc bắt đầu của câu đang nói (theo `now()`), hoặc null khi đang im lặng. */
  get speakingSince() {
    return this.speechStart
  }

  /**
   * Cắt câu theo năng lượng từng khung 30 ms: to hơn hẳn nền ồn liên tục ~90 ms
   * là bắt đầu nói, im lặng 0,7 giây là hết câu. Nền ồn tự cập nhật lúc im lặng.
   */
  private detect(data: Float32Array, start: number) {
    const rate = this.ctx.sampleRate
    const size = Math.max(1, Math.round(VAD_FRAME_SECONDS * rate))
    for (let i = 0; i + size <= data.length; i += size) {
      let sum = 0
      for (let j = i; j < i + size; j++) sum += data[j] * data[j]
      const rms = Math.sqrt(sum / size)
      const t = start + (i + size) / rate
      const threshold = Math.max(0.012, this.floor * 3.5)
      if (rms > threshold) {
        this.loud += 1
        this.lastVoice = t
        if (this.speechStart === null && this.loud >= 3) {
          this.speechStart = t - 3 * VAD_FRAME_SECONDS
          this.onSpeech?.(true)
        }
      } else {
        this.loud = 0
        if (rms > threshold * 0.7 && this.speechStart !== null) this.lastVoice = t
        if (this.speechStart === null) this.floor = this.floor * 0.98 + Math.min(rms, threshold) * 0.02
      }
      if (this.speechStart === null) continue
      if (t - this.lastVoice > VAD_END_SILENCE) {
        const from = this.speechStart
        this.speechStart = null
        this.onSpeech?.(false)
        if (this.lastVoice - from >= VAD_MIN_SPEECH) this.onUtterance?.(from - 0.25, this.lastVoice + 0.25)
      } else if (t - this.speechStart > VAD_MAX_SECONDS) {
        this.onUtterance?.(this.speechStart - 0.25, t)
        this.speechStart = t
      }
    }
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

const dot = (a: number[], b: number[]) => {
  let s = 0
  for (let i = 0; i < a.length; i++) s += a[i] * b[i]
  return s
}

export const unit = (v: number[]) => {
  const n = norm(v)
  return v.map((x) => x / n)
}

const sumOf = (vectors: number[][]) => vectors.reduce((s, v) => s.map((x, i) => x + v[i]))

/**
 * Gộp cụm vân giọng các câu, như ai-worker (cluster + merge_small_clusters):
 * ghép hai cụm giống nhau nhất (trung bình cosine từng cặp câu) tới khi không
 * còn cặp nào từ ngưỡng trở lên; cụm có tổng giọng nói dưới `minSpeakerSeconds`
 * (vài câu ngắn, giọng nhiễu) gộp vào cụm lớn có tâm giống nhất. Nhãn 0, 1…
 * theo thứ tự xuất hiện.
 */
export function clusterVoices(
  vectors: number[][],
  seconds: number[],
  threshold = SAME_SPEAKER,
  minSpeakerSeconds = MIN_SPEAKER_SECONDS
): number[] {
  const n = vectors.length
  const x = vectors.map(unit)
  const sim = new Float64Array(n * n)
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) sim[i * n + j] = sim[j * n + i] = dot(x[i], x[j])
  }
  const size = new Array<number>(n).fill(1)
  const alive = new Array<boolean>(n).fill(true)
  const owner = Array.from({ length: n }, (_, i) => i)
  for (;;) {
    let bi = -1
    let bj = -1
    let best = -Infinity
    for (let i = 0; i < n; i++) {
      if (!alive[i]) continue
      for (let j = i + 1; j < n; j++) {
        if (alive[j] && sim[i * n + j] > best) {
          best = sim[i * n + j]
          bi = i
          bj = j
        }
      }
    }
    if (bi < 0 || best < threshold) break
    // Độ giống của cụm gộp với cụm khác: trung bình có trọng số theo số câu.
    for (let k = 0; k < n; k++) {
      if (!alive[k] || k === bi || k === bj) continue
      const v = (sim[bi * n + k] * size[bi] + sim[bj * n + k] * size[bj]) / (size[bi] + size[bj])
      sim[bi * n + k] = sim[k * n + bi] = v
    }
    size[bi] += size[bj]
    alive[bj] = false
    for (let k = 0; k < n; k++) if (owner[k] === bj) owner[k] = bi
  }

  const total = new Map<number, number>()
  owner.forEach((c, i) => total.set(c, (total.get(c) ?? 0) + seconds[i]))
  const big = [...total].filter(([, t]) => t >= minSpeakerSeconds).map(([c]) => c)
  if (big.length && big.length < total.size) {
    const centroid = new Map([...total.keys()].map((c) => [c, unit(sumOf(x.filter((_, i) => owner[i] === c)))]))
    const target = new Map<number, number>()
    for (const c of total.keys()) {
      target.set(
        c,
        big.includes(c) ? c : big.reduce((a, b) => (dot(centroid.get(c)!, centroid.get(b)!) > dot(centroid.get(c)!, centroid.get(a)!) ? b : a))
      )
    }
    for (let i = 0; i < n; i++) owner[i] = target.get(owner[i])!
  }

  const order = new Map<number, number>()
  return owner.map((c) => {
    if (!order.has(c)) order.set(c, order.size)
    return order.get(c)!
  })
}

/** Một câu đã có vân giọng, cùng người nói đang gắn. */
export type VoicedLine = {
  id: number
  /** Vân giọng đã chuẩn hoá (unit). */
  vector: number[]
  /** Số giây giọng nói của câu (máy chủ tính, đã bỏ khoảng lặng). */
  seconds: number
  speakerId: string
  /** Người ghi đã sửa tay: giữ nguyên, và cả cụm của câu này theo người đó. */
  manual: boolean
  /** Người tham dự khớp giọng đã đăng ký (nếu có). */
  matchedUser: string | null
}

/**
 * Người nói của từng câu sau khi gộp cụm lại cả buổi (gọi sau mỗi câu mới):
 * - câu sửa tay và câu khớp giọng đã đăng ký là "neo": giữ người của mình, câu
 *   khác cùng cụm theo neo có giọng gần nhất (sửa một câu, cả người đó đổi theo);
 * - cụm không có neo giữ người của câu đầu tiên trong cụm, để "Người nói 1" vẫn
 *   là người lên tiếng đầu; người đó đã thuộc cụm khác thì lấy người chiếm
 *   nhiều câu nhất trong cụm, không được nữa mới thêm người nói (`newSpeaker`).
 */
export function assignSpeakers(lines: VoicedLine[], newSpeaker: (taken: Set<string>) => string): Map<number, string> {
  const labels = clusterVoices(
    lines.map((l) => l.vector),
    lines.map((l) => l.seconds)
  )
  const clusters = new Map<number, VoicedLine[]>()
  lines.forEach((l, i) => clusters.set(labels[i], [...(clusters.get(labels[i]) ?? []), l]))
  const anchorOf = (l: VoicedLine) => (l.manual ? l.speakerId : l.matchedUser)

  const result = new Map<number, string>()
  const taken = new Set<string>()
  const free: VoicedLine[][] = []
  for (const members of clusters.values()) {
    const anchors = new Map<string, number[]>()
    for (const l of members) {
      const id = anchorOf(l)
      if (id) anchors.set(id, anchors.has(id) ? anchors.get(id)!.map((x, i) => x + l.vector[i]) : l.vector)
    }
    if (!anchors.size) {
      free.push(members)
      continue
    }
    for (const id of anchors.keys()) taken.add(id)
    for (const l of members) {
      const own = anchorOf(l)
      const nearest = [...anchors].reduce((a, b) => (dot(l.vector, unit(b[1])) > dot(l.vector, unit(a[1])) ? b : a))[0]
      result.set(l.id, own ?? nearest)
    }
  }
  for (const members of free) {
    const count = new Map<string, number>()
    for (const l of members) count.set(l.speakerId, (count.get(l.speakerId) ?? 0) + 1)
    const byCount = [...count].sort((a, b) => b[1] - a[1]).map(([id]) => id)
    const pick = [members[0].speakerId, ...byCount].find((id) => !taken.has(id)) ?? newSpeaker(taken)
    taken.add(pick)
    for (const l of members) result.set(l.id, pick)
  }
  return result
}

/** Vân giọng của một câu (theo id câu). */
export type Voice = { vector: number[]; seconds: number; matchedUser: string | null }

/**
 * Gắn lại người nói cả buổi sau mỗi câu mới hoặc mỗi lần sửa tay. Gộp cụm
 * `limit` câu có vân giọng gần nhất; câu cũ hơn giữ nguyên, mỗi người trong đó
 * góp một câu đại diện (tâm giọng) để lâu không nói, nói lại vẫn nhận ra. Câu
 * quá ngắn không có vân giọng theo câu đã biết người nói ngay trước nó.
 */
export function relabelLines<L extends { id: number; speakerId: string; manual?: boolean; auto?: boolean }>(
  lines: L[],
  voices: Map<number, Voice>,
  newSpeaker: (taken: Set<string>) => string,
  limit = RECLUSTER_LIMIT
): L[] {
  const voiced = lines.filter((l) => voices.has(l.id))
  if (!voiced.length) return lines
  const recent = voiced.slice(-limit)
  const older = new Map<string, { sum: number[]; seconds: number }>()
  for (const l of voiced.slice(0, voiced.length - recent.length)) {
    const v = voices.get(l.id)!
    const o = older.get(l.speakerId)
    older.set(
      l.speakerId,
      o ? { sum: o.sum.map((x, i) => x + v.vector[i]), seconds: o.seconds + v.seconds } : { sum: v.vector, seconds: v.seconds }
    )
  }
  const reps = [...older].map(([speakerId, o], i) => ({ id: -1 - i, vector: unit(o.sum), seconds: o.seconds, speakerId, manual: false, matchedUser: null }))
  const assigned = assignSpeakers(
    [
      ...reps,
      ...recent.map((l) => ({ id: l.id, ...voices.get(l.id)!, speakerId: l.speakerId, manual: !!l.manual })),
    ],
    newSpeaker
  )

  const start = lines.indexOf(recent[0])
  let last: string | null = null
  return lines.map((l, i) => {
    if (i < start) return l
    if (l.manual) {
      last = l.speakerId
      return l
    }
    const id = assigned.get(l.id)
    if (id) {
      last = id
      return id === l.speakerId && l.auto ? l : { ...l, speakerId: id, auto: true }
    }
    return last && last !== l.speakerId ? { ...l, speakerId: last } : l
  })
}

/** Một câu máy chủ chép được trong cửa sổ, mốc theo đồng hồ `AudioTail.now()`. */
export type WindowSegment = { start: number; end: number; text: string }
/** Đã chốt tới đâu, và các câu đang nói dở của lượt trước. */
export type WindowState = { committed: number; pending: WindowSegment[] }

/** Câu kết thúc sát cuối cửa sổ hơn chừng này thì coi như còn đang nói, chưa chốt. */
const WINDOW_GUARD_SECONDS = 1

/**
 * Chốt câu sau mỗi lượt phiên âm cửa sổ [from, now] (phiên âm trực tiếp):
 * - câu kết thúc trước cuối cửa sổ ít nhất WINDOW_GUARD_SECONDS là đã nói xong → chốt;
 * - câu dở của lượt trước mà lượt này không chép lại (cửa sổ ngắn lại, mất ngữ
 *   cảnh) thì chốt bản của lượt trước, không để rơi mất;
 * - cửa sổ đã dài tối đa mà chưa chốt được gì thì chốt hết trừ câu cuối;
 * - không có tiếng nói thì bỏ qua phần im lặng.
 */
export function commitWindow(
  state: WindowState,
  segments: WindowSegment[],
  from: number,
  now: number,
  maxWindow = 28
): { state: WindowState; lines: WindowSegment[] } {
  const lines: WindowSegment[] = []
  let committed = state.committed
  let segs = segments
  const last = state.pending.at(-1)
  if (last && (!segs.length || segs[0].start >= last.end - 0.3)) {
    lines.push(...state.pending)
    committed = Math.max(committed, last.end)
    segs = segs.filter((x) => x.start >= committed - 0.3)
  }
  let final = segs.filter((x) => x.end <= now - WINDOW_GUARD_SECONDS)
  if (!final.length && segs.length && now - from >= maxWindow - 0.1) final = segs.length > 1 ? segs.slice(0, -1) : segs
  lines.push(...final)
  if (final.length) committed = final.at(-1)!.end
  const pending = segs.filter((x) => !final.includes(x))
  if (!segs.length) committed = Math.max(committed, now - 2)
  return { state: { committed, pending }, lines }
}
