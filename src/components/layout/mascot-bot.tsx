"use client"

import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { CharacterMark, type CharacterState } from "@aora-bot/react"
import "@aora-bot/react/styles.css"
import { cn } from "cn"

/**
 * Bot linh vật ở góc phải: nhân vật Dot của Aora Bot (MIT, https://github.com/sam70361/aora-bot).
 * Mắt nhìn theo chuột, đổi cảm xúc theo thứ người dùng trỏ vào:
 *
 * - nút thường: vui · nút lưu / duyệt / gửi: phấn khích · nút xoá / gỡ / từ chối: sợ
 * - ô nhập chữ: tò mò, đang gõ thì ghi chép · rê vào chính bot: ngại ngùng
 * - bấm nút lưu: ăn mừng · bấm nút xoá: giật mình · lắc chuột thật nhanh: bối rối
 * - không động chuột / bàn phím một lúc: lơ mơ rồi ngủ
 *
 * Bấm vào bot để thu nhỏ / mở lại.
 */

export type Mood =
  | "idle"
  | "happy"
  | "excited"
  | "scared"
  | "curious"
  | "typing"
  | "love"
  | "celebrate"
  | "shocked"
  | "dizzy"
  | "drowsy"
  | "sleepy"

/** Cảm xúc của trang → trạng thái hoạt hình của Aora Bot. */
const STATE: Record<Mood, CharacterState> = {
  idle: "idle",
  happy: "happy",
  excited: "excited",
  scared: "scared",
  curious: "curious",
  typing: "writing",
  love: "shy",
  celebrate: "celebrate",
  shocked: "surprised",
  dizzy: "confused",
  drowsy: "drowsy",
  sleepy: "sleeping",
}

const INTERACTIVE =
  "button, a[href], [role=button], [role=tab], [role=menuitem], [role=menuitemradio], [role=option], input[type=submit], input[type=checkbox], select"
const TYPING =
  "input:not([type=submit]):not([type=checkbox]):not([type=radio]):not([type=button]), textarea, [contenteditable=true]"

const DANGER = /(xóa|xoá|delete|remove|gỡ|từ chối|loại|vô hiệu|rời workspace|dừng bot|huỷ lịch|hủy lịch)/
const SAVE = /(lưu|save|duyệt|gửi|tạo|xác nhận|hoàn tất|thêm|mời|đăng nhập|bắt đầu|tải lên|đặt mật khẩu|submit)/

/** Thứ đang trỏ vào thuộc loại nào: chính bot, ô nhập, nút nguy hiểm, nút lưu, nút thường. */
export function moodOf(el: Element | null): Mood {
  if (!el) return "idle"
  if (el.closest("[data-mascot]")) return "love"
  if (el.closest(TYPING)) return "curious"
  const target = el.closest(INTERACTIVE)
  if (!target) return "idle"
  if (target.getAttribute("data-variant") === "destructive") return "scared"
  const label = [target.getAttribute("aria-label"), target.getAttribute("title"), target.textContent]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .slice(0, 120)
  if (DANGER.test(label)) return "scared"
  if (SAVE.test(label)) return "excited"
  return "happy"
}

/** Không động chuột / bàn phím ngần này thì lơ mơ, rồi ngủ hẳn. */
const DROWSY_AFTER_MS = 20_000
const SLEEP_AFTER_MS = 40_000
/** Chuột chạy nhanh hơn ngần này (px/giây) liên tục vài nhịp thì bối rối. */
const DIZZY_SPEED = 4500

const STORE_KEY = "mm.mascot.small"
const CHANGED = "mm-mascot-size"

/** Thu nhỏ / mở bot, nhớ ở trình duyệt; chặn lưu thì chỉ đổi trong phiên này. */
let memorySmall = false
const readSmall = () => {
  try {
    return localStorage.getItem(STORE_KEY) === "1"
  } catch {
    return memorySmall
  }
}
const writeSmall = (v: boolean) => {
  memorySmall = v
  try {
    localStorage.setItem(STORE_KEY, v ? "1" : "0")
  } catch {
    // Không lưu được: dùng giá trị trong bộ nhớ.
  }
  window.dispatchEvent(new Event(CHANGED))
}
const subscribeSmall = (cb: () => void) => {
  window.addEventListener(CHANGED, cb)
  window.addEventListener("storage", cb)
  return () => {
    window.removeEventListener(CHANGED, cb)
    window.removeEventListener("storage", cb)
  }
}

export function MascotBot() {
  const [mood, setMood] = useState<Mood>("idle")
  const small = useSyncExternalStore(subscribeSmall, readSmall, () => false)
  const flash = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hover = useRef<Mood>("idle")
  const restingRef = useRef(false)

  useEffect(() => {
    let frame = 0
    let lastEl: Element | null = null
    let prev: { x: number; y: number; t: number } | null = null
    let fast = 0
    let typingTimer: ReturnType<typeof setTimeout> | undefined
    let drowsyTimer: ReturnType<typeof setTimeout> | undefined
    let sleepTimer: ReturnType<typeof setTimeout> | undefined

    const show = (m: Mood) => {
      if (!flash.current) setMood(m)
    }
    /** Cảm xúc chốc lát (ăn mừng, giật mình, bối rối) rồi trở về theo thứ đang trỏ. */
    const flashMood = (m: Mood, ms: number) => {
      if (flash.current) clearTimeout(flash.current)
      setMood(m)
      flash.current = setTimeout(() => {
        flash.current = null
        setMood(hover.current)
      }, ms)
    }
    const wake = () => {
      clearTimeout(drowsyTimer)
      clearTimeout(sleepTimer)
      if (restingRef.current) {
        restingRef.current = false
        show(hover.current)
      }
      drowsyTimer = setTimeout(() => {
        restingRef.current = true
        show("drowsy")
      }, DROWSY_AFTER_MS)
      sleepTimer = setTimeout(() => show("sleepy"), SLEEP_AFTER_MS)
    }

    const apply = () => {
      frame = 0
      hover.current = moodOf(lastEl)
      show(hover.current)
    }
    const onMove = (e: PointerEvent) => {
      const now = performance.now()
      if (prev && now > prev.t) {
        const speed = (Math.hypot(e.clientX - prev.x, e.clientY - prev.y) / (now - prev.t)) * 1000
        // Lắc liên tục vài nhịp mới tính, một cú vẩy chuột không làm bot bối rối.
        fast = speed > DIZZY_SPEED ? fast + 1 : Math.max(0, fast - 1)
        if (fast >= 8) {
          fast = 0
          flashMood("dizzy", 1800)
        }
      }
      prev = { x: e.clientX, y: e.clientY, t: now }
      lastEl = e.target instanceof Element ? e.target : null
      wake()
      if (!frame) frame = requestAnimationFrame(apply)
    }
    // Đang gõ vào ô nhập: bot ghi chép theo, ngừng gõ một chút thì thôi.
    const onKey = (e: KeyboardEvent) => {
      wake()
      if (!(e.target instanceof Element) || !e.target.closest(TYPING)) return
      show("typing")
      clearTimeout(typingTimer)
      typingTimer = setTimeout(() => show(hover.current), 1200)
    }
    // Bấm nút: lưu thì ăn mừng, xoá thì giật mình, trong chốc lát.
    const onClick = (e: MouseEvent) => {
      const kind = moodOf(e.target instanceof Element ? e.target : null)
      if (kind === "excited") flashMood("celebrate", 1600)
      else if (kind === "scared") flashMood("shocked", 1400)
    }
    const onLeave = () => {
      hover.current = "idle"
      if (!restingRef.current) show("idle")
    }
    window.addEventListener("pointermove", onMove, { passive: true })
    window.addEventListener("keydown", onKey)
    window.addEventListener("click", onClick, true)
    document.documentElement.addEventListener("pointerleave", onLeave)
    wake()
    return () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("click", onClick, true)
      document.documentElement.removeEventListener("pointerleave", onLeave)
      clearTimeout(typingTimer)
      clearTimeout(drowsyTimer)
      clearTimeout(sleepTimer)
      if (frame) cancelAnimationFrame(frame)
      if (flash.current) clearTimeout(flash.current)
    }
  }, [])

  const resting = mood === "drowsy" || mood === "sleepy"

  return (
    <button
      type="button"
      data-mascot
      data-print="hide"
      data-mood={mood}
      onClick={() => writeSmall(!small)}
      aria-label={small ? "Mở bot MeetingMind" : "Thu nhỏ bot MeetingMind"}
      title={small ? "Mở bot" : "Thu nhỏ bot"}
      className={cn(
        "mascot fixed right-5 bottom-5 z-40 grid place-items-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        "transition-[width,height,opacity] duration-300",
        small ? "size-12 opacity-70 hover:opacity-100" : "size-24"
      )}
    >
      <CharacterMark
        preset="dot"
        state={STATE[mood]}
        sizeCss="100%"
        followPointer={!resting}
        emphasis={mood === "love" || mood === "curious"}
        seed="meetingmind"
        autoPause
      />
    </button>
  )
}
