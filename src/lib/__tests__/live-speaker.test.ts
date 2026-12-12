import { assignSpeakers, clusterVoices, commitWindow, encodeWav, nextWindowDelay, relabelLines, resample, unit, type Voice } from "@/lib/live-speaker"

// Hai "giọng" vuông góc nhau, và biến thể gần giống của từng giọng.
const A = [1, 0, 0]
const A2 = [0.95, 0.1, 0]
const B = [0, 1, 0]
const B2 = [0.1, 0.95, 0]

describe("xử lý âm thanh", () => {
  it("resample giữ nguyên khi cùng tần số, lấy trung bình khối khi giảm tần số", () => {
    const input = new Float32Array([1, 2, 3, 4, 5, 6])
    expect(resample(input, 16000, 16000)).toBe(input)
    expect(Array.from(resample(input, 48000, 16000))).toEqual([2, 5])
  })

  it("encodeWav tạo WAV PCM 16-bit: 44 byte header + 2 byte mỗi mẫu", () => {
    const wav = encodeWav(new Float32Array([0, 0.5, -1, 2]))
    expect(wav.type).toBe("audio/wav")
    expect(wav.size).toBe(44 + 4 * 2)
  })

  it("unit chuẩn hoá vector, vector 0 không chia cho 0", () => {
    expect(unit([3, 4])).toEqual([0.6, 0.8])
    expect(unit([0, 0])).toEqual([0, 0])
  })
})

describe("clusterVoices", () => {
  it("gộp các câu cùng giọng, nhãn theo thứ tự xuất hiện", () => {
    expect(clusterVoices([B, A, B2, A2], [3, 3, 3, 3])).toEqual([0, 1, 0, 1])
  })

  it("cụm quá ít giây giọng nói gộp vào cụm lớn gần nhất", () => {
    const C = [0.6, 0, 0.8] // gần A hơn B, nhưng dưới ngưỡng gộp
    expect(clusterVoices([A, A2, B, C], [3, 3, 3, 0.5])).toEqual([0, 0, 1, 0])
  })
})

describe("assignSpeakers / relabelLines", () => {
  const line = (id: number, vector: number[], speakerId: string, manual = false, matchedUser: string | null = null) => ({
    id,
    vector: unit(vector),
    seconds: 3,
    speakerId,
    manual,
    matchedUser,
  })

  it("câu sửa tay là neo: cả cụm theo người được sửa", () => {
    const result = assignSpeakers(
      [line(1, A, "Người nói 1"), line(2, A2, "Lan", true), line(3, B, "Người nói 2")],
      () => "Người nói 3"
    )
    expect(result.get(1)).toBe("Lan")
    expect(result.get(2)).toBe("Lan")
    expect(result.get(3)).toBe("Người nói 2")
  })

  it("cụm không neo mà người của nó đã bị lấy thì tạo người nói mới", () => {
    const newSpeaker = jest.fn<string, [Set<string>]>(() => "Người nói 9")
    const result = assignSpeakers([line(1, A, "X", false, "X"), line(2, B, "X")], newSpeaker)
    expect(result.get(2)).toBe("Người nói 9")
    // Người "X" (neo khớp giọng) đã có cụm riêng nên cụm còn lại cần người mới.
    expect(newSpeaker).toHaveBeenCalledTimes(1)
    expect(newSpeaker.mock.calls[0][0].has("X")).toBe(true)
  })

  it("relabelLines: không có vân giọng thì giữ nguyên; câu ngắn theo người nói ngay trước", () => {
    const lines = [
      { id: 1, speakerId: "Người nói 1" },
      { id: 2, speakerId: "Người nói 2" },
      { id: 3, speakerId: "Người nói 2" },
    ]
    expect(relabelLines(lines, new Map(), () => "?")).toBe(lines)

    const voices = new Map<number, Voice>([
      [1, { vector: unit(A), seconds: 3, matchedUser: null }],
      [2, { vector: unit(A2), seconds: 3, matchedUser: null }],
    ])
    const next = relabelLines(lines, voices, () => "?")
    expect(next.map((l) => l.speakerId)).toEqual(["Người nói 1", "Người nói 1", "Người nói 1"])
    expect(next[1]).toMatchObject({ auto: true })
  })
})

describe("commitWindow (phiên âm cửa sổ trượt)", () => {
  const seg = (start: number, end: number, text: string) => ({ start, end, text })

  it("chốt câu đã nói xong, giữ câu sát cuối cửa sổ lại chờ", () => {
    const { state, lines } = commitWindow({ committed: 0, pending: [] }, [seg(0, 2, "a"), seg(2.5, 9.6, "b")], 0, 10)
    expect(lines.map((l) => l.text)).toEqual(["a"])
    expect(state).toEqual({ committed: 2, pending: [seg(2.5, 9.6, "b")] })
  })

  it("câu dở lượt trước không được chép lại thì chốt bản cũ", () => {
    const { state, lines } = commitWindow({ committed: 2, pending: [seg(2.5, 9.6, "b")] }, [seg(10, 11, "c")], 2, 14)
    expect(lines.map((l) => l.text)).toEqual(["b", "c"])
    expect(state.committed).toBe(11)
  })

  it("cửa sổ đã dài tối đa thì chốt hết trừ câu cuối; im lặng thì nhảy mốc chốt", () => {
    const full = commitWindow({ committed: 0, pending: [] }, [seg(0, 27.5, "x"), seg(27.6, 28, "y")], 0, 28)
    expect(full.lines.map((l) => l.text)).toEqual(["x"])
    const silent = commitWindow({ committed: 5, pending: [] }, [], 5, 20)
    expect(silent).toEqual({ state: { committed: 18, pending: [] }, lines: [] })
  })
})

describe("nextWindowDelay", () => {
  it("máy chủ nhanh thì mỗi giây một lượt, chậm thì nghỉ gấp đôi, có giới hạn", () => {
    expect(nextWindowDelay(250)).toBe(1000)
    expect(nextWindowDelay(1500)).toBe(3000)
    expect(nextWindowDelay(9000)).toBe(6000)
  })
})
