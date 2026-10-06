"use client"

import { createContext, useContext, useEffect, useMemo, useState } from "react"

import type { SessionStatus } from "@/lib/data/meetings"

export const PROCESSING_STEPS = ["Tải lên", "Phiên âm", "Phân tích", "Hoàn tất"] as const

type SessionContextValue = {
  status: SessionStatus
  elapsed: number
  paused: boolean
  /** Bước xử lý hiện tại (chỉ số trong PROCESSING_STEPS). */
  step: number
  togglePause: () => void
  endRecording: () => void
}

const SessionContext = createContext<SessionContextValue | null>(null)

export function useSession() {
  const context = useContext(SessionContext)
  if (!context) throw new Error("useSession phải nằm trong SessionProvider.")
  return context
}

export function formatClock(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return [hours, minutes, seconds].map((part) => String(part).padStart(2, "0")).join(":")
}

export function parseClock(value: string) {
  const [hours, minutes, seconds] = value.split(":").map(Number)
  return hours * 3600 + minutes * 60 + seconds
}

export function SessionProvider({
  initialStatus,
  initialElapsed = 0,
  children,
}: {
  initialStatus: SessionStatus
  initialElapsed?: number
  children: React.ReactNode
}) {
  const [status, setStatus] = useState(initialStatus)
  const [elapsed, setElapsed] = useState(initialElapsed)
  const [paused, setPaused] = useState(false)
  const [step, setStep] = useState(() =>
    initialStatus === "processed" ? 3 : initialStatus === "processing" ? 2 : 0
  )
  const [simulating, setSimulating] = useState(false)

  useEffect(() => {
    if (status !== "recording" || paused) return
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [status, paused])

  // Sau khi kết thúc ghi âm: mô phỏng các bước xử lý, mỗi bước ~1.8 giây.
  useEffect(() => {
    if (!simulating) return
    const timer = window.setTimeout(() => {
      if (step >= PROCESSING_STEPS.length - 2) {
        setStep(PROCESSING_STEPS.length - 1)
        setStatus("processed")
        setSimulating(false)
      } else {
        setStep(step + 1)
      }
    }, 1800)
    return () => window.clearTimeout(timer)
  }, [simulating, step])

  const value = useMemo<SessionContextValue>(
    () => ({
      status,
      elapsed,
      paused,
      step,
      togglePause: () => setPaused((value) => !value),
      endRecording: () => {
        setStatus("processing")
        setPaused(false)
        setStep(0)
        setSimulating(true)
      },
    }),
    [status, elapsed, paused, step]
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}
