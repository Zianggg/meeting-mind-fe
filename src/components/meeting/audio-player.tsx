"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { LoaderCircle, Pause, Play } from "lucide-react"
import { cn } from "cn"

import * as live from "@/lib/api/live"

const BARS = 96
/** Tệp lớn hơn thì không giải mã để vẽ sóng (tốn bộ nhớ), vẫn nghe được. */
const MAX_WAVEFORM_BYTES = 40 * 1024 * 1024

const clock = (s: number) => {
  const t = Math.max(0, Math.floor(s))
  const h = Math.floor(t / 3600)
  const mm = String(Math.floor(t / 60) % 60).padStart(2, "0")
  const ss = String(t % 60).padStart(2, "0")
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

/** Biên độ lớn nhất của từng khúc để vẽ sóng, và thời lượng thật của tệp. */
async function decodePeaks(blob: Blob) {
  const ctx = new OfflineAudioContext(1, 1, 8000)
  const buffer = await ctx.decodeAudioData(await blob.arrayBuffer())
  const data = buffer.getChannelData(0)
  const step = Math.max(1, Math.floor(data.length / BARS))
  const peaks: number[] = []
  for (let i = 0; i < BARS; i++) {
    let max = 0
    for (let j = i * step; j < Math.min(data.length, (i + 1) * step); j++) max = Math.max(max, Math.abs(data[j]))
    peaks.push(max)
  }
  const top = Math.max(...peaks, 0.01)
  return { peaks: peaks.map((p) => p / top), duration: buffer.duration }
}

/**
 * Nghe lại bản ghi đang mở. Tệp tải về (kèm token) khi bấm phát lần đầu, rồi
 * phát từ bộ nhớ nên tua được ngay.
 */
export function useRecordAudio(meetingId: string, recordId: string | null) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const urlRef = useRef<string | null>(null)
  const [state, setState] = useState<"idle" | "loading" | "ready" | "error">("idle")
  const [error, setError] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [peaks, setPeaks] = useState<number[] | null>(null)

  // Đổi bản ghi thì bỏ âm thanh của bản cũ.
  useEffect(
    () => () => {
      audioRef.current?.pause()
      audioRef.current = null
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
      urlRef.current = null
      setState("idle")
      setPlaying(false)
      setTime(0)
      setDuration(0)
      setPeaks(null)
      setError(null)
    },
    [meetingId, recordId]
  )

  const load = useCallback(async () => {
    if (audioRef.current) return audioRef.current
    if (!recordId) return null
    setState("loading")
    try {
      const blob = await live.recordAudio(meetingId, recordId)
      const url = URL.createObjectURL(blob)
      urlRef.current = url
      const audio = new Audio(url)
      audio.ontimeupdate = () => setTime(audio.currentTime)
      audio.onloadedmetadata = () => {
        if (Number.isFinite(audio.duration)) setDuration(audio.duration)
      }
      audio.onplay = () => setPlaying(true)
      audio.onpause = () => setPlaying(false)
      audio.onended = () => setPlaying(false)
      audioRef.current = audio
      setState("ready")
      // Tệp ghi trên trình duyệt (webm) không ghi sẵn thời lượng: lấy từ lúc giải mã.
      if (blob.size <= MAX_WAVEFORM_BYTES) {
        decodePeaks(blob)
          .then((r) => {
            setPeaks(r.peaks)
            setDuration((d) => d || r.duration)
          })
          .catch(() => {})
      }
      return audio
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setState("error")
      return null
    }
  }, [meetingId, recordId])

  const toggle = useCallback(async () => {
    const audio = await load()
    if (!audio) return
    if (audio.paused) void audio.play()
    else audio.pause()
  }, [load])

  /** Tua tới giây `seconds` rồi phát. */
  const seek = useCallback(
    async (seconds: number) => {
      const audio = await load()
      if (!audio) return
      audio.currentTime = seconds
      setTime(seconds)
      void audio.play()
    },
    [load]
  )

  return { state, error, playing, time, duration, peaks, toggle, seek }
}

export type RecordAudio = ReturnType<typeof useRecordAudio>

/** Thanh phát: nút phát, dạng sóng (bấm để tua), giờ hiện tại / tổng. */
export function AudioBar({ player }: { player: RecordAudio }) {
  const { state, error, playing, time, duration, peaks, toggle, seek } = player
  const progress = duration ? time / duration : 0
  const bars = peaks ?? Array.from({ length: BARS }, (_, i) => 0.25 + 0.2 * Math.abs(Math.sin(i * 1.7)))

  return (
    <div className="flex items-center gap-3 border-b px-4.5 py-3">
      <button
        type="button"
        onClick={() => void toggle()}
        disabled={state === "loading"}
        aria-label={playing ? "Tạm dừng" : "Phát bản ghi"}
        className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-glow disabled:opacity-60"
      >
        {state === "loading" ? (
          <LoaderCircle className="size-4 animate-spin" />
        ) : playing ? (
          <Pause className="size-4" />
        ) : (
          <Play className="size-4 translate-x-px" />
        )}
      </button>
      {state === "error" ? (
        <p className="flex-1 text-[13px] text-bad">{error}</p>
      ) : (
        <div
          role="slider"
          tabIndex={0}
          aria-label="Vị trí phát"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(time)}
          onClick={(e) => {
            if (!duration) return void toggle()
            const rect = e.currentTarget.getBoundingClientRect()
            void seek(((e.clientX - rect.left) / rect.width) * duration)
          }}
          onKeyDown={(e) => {
            if (!duration) return
            if (e.key === "ArrowRight") void seek(Math.min(duration, time + 5))
            if (e.key === "ArrowLeft") void seek(Math.max(0, time - 5))
          }}
          className="flex h-8 min-w-0 flex-1 cursor-pointer items-center gap-px overflow-hidden sm:gap-[2px]"
        >
          {bars.map((h, i) => (
            <span
              key={i}
              className={cn("min-w-0 flex-1 rounded-full", i / bars.length < progress ? "bg-primary" : "bg-primary-pastel")}
              style={{ height: `${Math.max(12, h * 100)}%` }}
            />
          ))}
        </div>
      )}
      <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
        {clock(time)} / {duration ? clock(duration) : "--:--"}
      </span>
    </div>
  )
}

/** "hh:mm:ss" của câu transcript → giây. */
export const secondsOf = (at: string) => at.split(":").reduce((s, part) => s * 60 + Number(part || 0), 0)
