"use client"

import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { cn } from "cn"

/**
 * Bot linh vật ở góc phải: mắt nhìn theo chuột; rê chuột vào nút thì đổi cảm xúc —
 * nút thường vui, nút lưu / duyệt / gửi thì phấn khích, nút xoá / gỡ / từ chối thì sợ.
 * Bấm vào nút lưu thì ăn mừng, bấm xoá thì giật mình. Bấm vào bot để thu nhỏ / mở lại.
 */

type Mood = "idle" | "happy" | "excited" | "scared" | "celebrate" | "shocked"

const INTERACTIVE = "button, a[href], [role=button], [role=tab], [role=menuitem], [role=menuitemradio], [role=option], input[type=submit], input[type=checkbox], select"

const DANGER = /(xóa|xoá|delete|remove|gỡ|từ chối|loại|vô hiệu|rời workspace|dừng bot|huỷ lịch|hủy lịch)/
const SAVE = /(lưu|save|duyệt|gửi|tạo|xác nhận|hoàn tất|thêm|mời|đăng nhập|bắt đầu|tải lên|đặt mật khẩu|submit)/

/** Nút đang trỏ thuộc loại nào: nguy hiểm, lưu, hay chỉ là nút thường. */
export function moodOf(el: Element | null): Mood {
  if (!el) return "idle"
  const target = el.closest(INTERACTIVE)
  if (!target || target.closest("[data-mascot]")) return "idle"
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
const CREAM = "#E8DAB2"
const INK = "#2A2420"
const GREY = "#7D7D7D"
const DARK = "#3A3A3A"

export function MascotBot() {
  const ref = useRef<HTMLButtonElement>(null)
  const [mood, setMood] = useState<Mood>("idle")
  const [gaze, setGaze] = useState({ x: 0, y: 0 })
  const [blink, setBlink] = useState(false)
  const small = useSyncExternalStore(subscribeSmall, readSmall, () => false)
  const flash = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hover = useRef<Mood>("idle")

  // Mắt nhìn theo chuột; nút đang trỏ quyết định cảm xúc.
  useEffect(() => {
    let frame = 0
    let last: { x: number; y: number; el: Element | null } | null = null
    const apply = () => {
      frame = 0
      if (!last || !ref.current) return
      const box = ref.current.getBoundingClientRect()
      const dx = last.x - (box.left + box.width / 2)
      const dy = last.y - (box.top + box.height / 2)
      const dist = Math.hypot(dx, dy) || 1
      const reach = Math.min(1, dist / 220)
      setGaze({ x: (dx / dist) * 6 * reach, y: (dy / dist) * 5 * reach })
      const next = moodOf(last.el)
      hover.current = next
      if (!flash.current) setMood(next)
    }
    const onMove = (e: PointerEvent) => {
      last = { x: e.clientX, y: e.clientY, el: e.target instanceof Element ? e.target : null }
      if (!frame) frame = requestAnimationFrame(apply)
    }
    // Bấm nút: lưu thì ăn mừng, xoá thì giật mình, trong chốc lát.
    const onClick = (e: MouseEvent) => {
      const kind = moodOf(e.target instanceof Element ? e.target : null)
      if (kind !== "excited" && kind !== "scared") return
      if (flash.current) clearTimeout(flash.current)
      setMood(kind === "excited" ? "celebrate" : "shocked")
      flash.current = setTimeout(() => {
        flash.current = null
        setMood(hover.current)
      }, 1400)
    }
    const onLeave = () => {
      hover.current = "idle"
      if (!flash.current) setMood("idle")
      setGaze({ x: 0, y: 0 })
    }
    window.addEventListener("pointermove", onMove, { passive: true })
    window.addEventListener("click", onClick, true)
    document.documentElement.addEventListener("pointerleave", onLeave)
    return () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("click", onClick, true)
      document.documentElement.removeEventListener("pointerleave", onLeave)
      if (frame) cancelAnimationFrame(frame)
      if (flash.current) clearTimeout(flash.current)
    }
  }, [])

  // Chớp mắt ngẫu nhiên vài giây một lần.
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>
    const loop = () => {
      t = setTimeout(() => {
        setBlink(true)
        setTimeout(() => setBlink(false), 140)
        loop()
      }, 2500 + Math.random() * 3500)
    }
    loop()
    return () => clearTimeout(t)
  }, [])

  const toggle = () => writeSmall(!small)

  const scared = mood === "scared" || mood === "shocked"
  const joyful = mood === "excited" || mood === "celebrate"
  // Sợ thì né ra sau, mắt liếc khỏi nút; vui thì nhìn thẳng vào nút.
  const gx = scared ? -gaze.x * 0.6 : gaze.x
  const gy = scared ? -gaze.y * 0.4 : gaze.y

  return (
    <button
      ref={ref}
      type="button"
      data-mascot
      data-print="hide"
      data-mood={mood}
      onClick={toggle}
      aria-label={small ? "Mở bot MeetingMind" : "Thu nhỏ bot MeetingMind"}
      title={small ? "Mở bot" : "Thu nhỏ bot"}
      className={cn(
        "mascot fixed right-5 bottom-5 z-40 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        "transition-[width,height,opacity] duration-300",
        small ? "size-11 opacity-70 hover:opacity-100" : "size-24"
      )}
    >
      <svg viewBox="0 0 120 120" className={cn("size-full overflow-visible", `mascot-${mood}`)} aria-hidden>
        <g className="mascot-body">
          {/* bóng đổ */}
          <ellipse cx="60" cy="112" rx="26" ry="4" fill="#000" opacity="0.12" />
          {/* tia sáng trên đầu (rõ hơn khi vui) */}
          <g stroke={CREAM} strokeWidth="3" strokeLinecap="round" className="mascot-sparks" opacity={joyful ? 1 : 0.55}>
            <line x1="84" y1="16" x2="87" y2="8" />
            <line x1="92" y1="22" x2="99" y2="16" />
            <line x1="97" y1="31" x2="105" y2="29" />
          </g>
          {/* quai tai nghe */}
          <path d="M22 64 C22 26 98 26 98 64" fill="none" stroke={DARK} strokeWidth="5" strokeLinecap="round" />
          {/* mặt */}
          <circle cx="60" cy="64" r="38" fill={CREAM} />
          {/* má hồng khi vui */}
          {joyful && (
            <g fill="#F2A7A0" opacity="0.6">
              <ellipse cx="38" cy="76" rx="6" ry="3.5" />
              <ellipse cx="82" cy="76" rx="6" ry="3.5" />
            </g>
          )}
          {/* mắt + miệng nhìn theo chuột */}
          <g style={{ transform: `translate(${gx}px, ${gy}px)`, transition: "transform 120ms ease-out" }}>
            <Eyes mood={mood} blink={blink} />
            <Mouth mood={mood} />
            {scared && (
              // giọt mồ hôi
              <path d="M88 48 q4 7 0 10 q-4 -3 0 -10z" fill="#9CC8F0" className="mascot-sweat" />
            )}
          </g>
          {/* hai bên tai nghe */}
          <rect x="14" y="52" width="14" height="26" rx="6" fill={GREY} />
          <rect x="92" y="52" width="14" height="26" rx="6" fill={GREY} />
          <rect x="95" y="57" width="8" height="16" rx="4" fill={INK} />
          {/* cần micro */}
          <path d="M98 76 Q92 92 72 94" fill="none" stroke={DARK} strokeWidth="3.5" strokeLinecap="round" />
          <rect x="62" y="90" width="12" height="7" rx="3.5" fill={INK} />
        </g>
        {mood === "celebrate" && (
          <g className="mascot-confetti">
            {[["#4c7ceb", 18, 30], ["#f2994a", 104, 40], ["#22b07d", 30, 10], ["#e5596b", 94, 12], ["#9b6bf2", 60, 2]].map(([c, x, y]) => (
              <rect key={`${x}`} x={Number(x)} y={Number(y)} width="5" height="5" rx="1" fill={String(c)} />
            ))}
          </g>
        )}
      </svg>
    </button>
  )
}

function Eyes({ mood, blink }: { mood: Mood; blink: boolean }) {
  if (mood === "excited" || mood === "celebrate") {
    // mắt cười ^ ^
    return (
      <g fill="none" stroke={INK} strokeWidth="4.5" strokeLinecap="round">
        <path d="M37 60 q7 -10 14 0" />
        <path d="M69 60 q7 -10 14 0" />
      </g>
    )
  }
  if (mood === "shocked") {
    return (
      <g fill={INK}>
        <circle cx="44" cy="58" r="10" />
        <circle cx="76" cy="58" r="10" />
        <circle cx="47" cy="55" r="3" fill="#fff" />
        <circle cx="79" cy="55" r="3" fill="#fff" />
      </g>
    )
  }
  const ry = blink ? 1 : mood === "scared" ? 6 : 9
  return (
    <g>
      {mood === "scared" && (
        // lông mày nhướng lên ở giữa: lo lắng
        <g stroke={INK} strokeWidth="3" strokeLinecap="round">
          <line x1="36" y1="48" x2="50" y2="43" />
          <line x1="84" y1="48" x2="70" y2="43" />
        </g>
      )}
      <ellipse cx="44" cy="58" rx={mood === "scared" ? 5.5 : 7.5} ry={ry} fill={INK} />
      <ellipse cx="76" cy="58" rx={mood === "scared" ? 5.5 : 7.5} ry={ry} fill={INK} />
    </g>
  )
}

function Mouth({ mood }: { mood: Mood }) {
  switch (mood) {
    case "happy":
      return <path d="M52 76 q8 8 16 0" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
    case "excited":
    case "celebrate":
      return <path d="M48 73 q12 16 24 0 z" fill={INK} />
    case "scared":
      return <path d="M50 80 q5 -5 10 0 q5 5 10 0" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
    case "shocked":
      return <ellipse cx="60" cy="80" rx="6" ry="8" fill={INK} />
    default:
      return <ellipse cx="60" cy="78" rx="4" ry="5" fill={INK} />
  }
}
