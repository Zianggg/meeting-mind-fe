"use client"

import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { cn } from "cn"

/**
 * Bot linh vật ở góc phải: mắt nhìn theo chuột, đổi cảm xúc theo thứ người dùng trỏ vào.
 *
 * - nút thường: vui · nút lưu / duyệt / gửi: phấn khích · nút xoá / gỡ / từ chối: sợ
 * - ô nhập chữ: tò mò · rê vào chính bot: thích (mắt trái tim)
 * - bấm nút lưu: ăn mừng · bấm nút xoá: giật mình · lắc chuột thật nhanh: chóng mặt
 * - chuột / bàn phím đứng yên lâu: buồn ngủ · đang vui thỉnh thoảng nháy mắt
 *
 * Bấm vào bot để thu nhỏ / mở lại.
 */

export type Mood =
  | "idle"
  | "happy"
  | "excited"
  | "scared"
  | "curious"
  | "love"
  | "celebrate"
  | "shocked"
  | "dizzy"
  | "sleepy"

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

/** Không động chuột / bàn phím ngần này thì buồn ngủ. */
const SLEEP_AFTER_MS = 25_000
/** Chuột chạy nhanh hơn ngần này (px/giây) liên tục vài nhịp thì chóng mặt. */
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

const CREAM = "#E8DAB2"
const INK = "#2A2420"
const GREY = "#7D7D7D"
const DARK = "#3A3A3A"
const BLUSH = "#F2A7A0"
const HEART = "#E5596B"

export function MascotBot() {
  const ref = useRef<HTMLButtonElement>(null)
  const [mood, setMood] = useState<Mood>("idle")
  const [gaze, setGaze] = useState({ x: 0, y: 0 })
  const [blink, setBlink] = useState(false)
  const [wink, setWink] = useState(false)
  const small = useSyncExternalStore(subscribeSmall, readSmall, () => false)
  const flash = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hover = useRef<Mood>("idle")
  const sleepy = useRef(false)
  const moodRef = useRef<Mood>("idle")

  useEffect(() => {
    moodRef.current = mood
  }, [mood])

  // Mắt nhìn theo chuột; thứ đang trỏ quyết định cảm xúc.
  useEffect(() => {
    let frame = 0
    let last: { x: number; y: number; el: Element | null } | null = null
    let prev: { x: number; y: number; t: number } | null = null
    let fast = 0
    let sleepTimer: ReturnType<typeof setTimeout> | undefined

    /** Cảm xúc chốc lát (ăn mừng, giật mình, chóng mặt) rồi trở về theo thứ đang trỏ. */
    const flashMood = (m: Mood, ms: number) => {
      if (flash.current) clearTimeout(flash.current)
      setMood(m)
      flash.current = setTimeout(() => {
        flash.current = null
        setMood(hover.current)
      }, ms)
    }
    const wake = () => {
      clearTimeout(sleepTimer)
      if (sleepy.current) {
        sleepy.current = false
        if (!flash.current) setMood(hover.current)
      }
      sleepTimer = setTimeout(() => {
        sleepy.current = true
        if (!flash.current) setMood("sleepy")
      }, SLEEP_AFTER_MS)
    }

    const apply = () => {
      frame = 0
      if (!last || !ref.current) return
      const box = ref.current.getBoundingClientRect()
      const dx = last.x - (box.left + box.width / 2)
      const dy = last.y - (box.top + box.height / 2)
      const dist = Math.hypot(dx, dy) || 1
      const reach = Math.min(1, dist / 220)
      setGaze({ x: (dx / dist) * 6 * reach, y: (dy / dist) * 5 * reach })
      hover.current = moodOf(last.el)
      if (!flash.current) setMood(hover.current)
    }
    const onMove = (e: PointerEvent) => {
      const now = performance.now()
      if (prev && now > prev.t) {
        const speed = (Math.hypot(e.clientX - prev.x, e.clientY - prev.y) / (now - prev.t)) * 1000
        // Lắc liên tục vài nhịp mới tính, một cú vẩy chuột không làm bot chóng mặt.
        fast = speed > DIZZY_SPEED ? fast + 1 : Math.max(0, fast - 1)
        if (fast >= 8) {
          fast = 0
          flashMood("dizzy", 1800)
        }
      }
      prev = { x: e.clientX, y: e.clientY, t: now }
      last = { x: e.clientX, y: e.clientY, el: e.target instanceof Element ? e.target : null }
      wake()
      if (!frame) frame = requestAnimationFrame(apply)
    }
    // Bấm nút: lưu thì ăn mừng, xoá thì giật mình, trong chốc lát.
    const onClick = (e: MouseEvent) => {
      const kind = moodOf(e.target instanceof Element ? e.target : null)
      if (kind === "excited") flashMood("celebrate", 1400)
      else if (kind === "scared") flashMood("shocked", 1400)
    }
    const onLeave = () => {
      hover.current = "idle"
      if (!flash.current && !sleepy.current) setMood("idle")
      setGaze({ x: 0, y: 0 })
    }
    window.addEventListener("pointermove", onMove, { passive: true })
    window.addEventListener("keydown", wake)
    window.addEventListener("click", onClick, true)
    document.documentElement.addEventListener("pointerleave", onLeave)
    wake()
    return () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("keydown", wake)
      window.removeEventListener("click", onClick, true)
      document.documentElement.removeEventListener("pointerleave", onLeave)
      clearTimeout(sleepTimer)
      if (frame) cancelAnimationFrame(frame)
      if (flash.current) clearTimeout(flash.current)
    }
  }, [])

  // Chớp mắt ngẫu nhiên; đang vui thì thỉnh thoảng nháy một mắt.
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>
    const loop = () => {
      t = setTimeout(() => {
        if (moodRef.current === "happy" && Math.random() < 0.4) {
          setWink(true)
          setTimeout(() => setWink(false), 450)
        } else {
          setBlink(true)
          setTimeout(() => setBlink(false), 140)
        }
        loop()
      }, 2500 + Math.random() * 3500)
    }
    loop()
    return () => clearTimeout(t)
  }, [])

  const scared = mood === "scared" || mood === "shocked"
  const warm = mood === "excited" || mood === "celebrate" || mood === "love"
  // Sợ thì liếc khỏi nút; buồn ngủ / chóng mặt thì không nhìn theo.
  const still = mood === "sleepy" || mood === "dizzy"
  const gx = still ? 0 : scared ? -gaze.x * 0.6 : gaze.x
  const gy = still ? 0 : scared ? -gaze.y * 0.4 : gaze.y

  return (
    <button
      ref={ref}
      type="button"
      data-mascot
      data-print="hide"
      data-mood={mood}
      onClick={() => writeSmall(!small)}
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
          <g stroke={CREAM} strokeWidth="3" strokeLinecap="round" className="mascot-sparks" opacity={warm ? 1 : 0.55}>
            <line x1="84" y1="16" x2="87" y2="8" />
            <line x1="92" y1="22" x2="99" y2="16" />
            <line x1="97" y1="31" x2="105" y2="29" />
          </g>
          {/* quai tai nghe */}
          <path d="M22 64 C22 26 98 26 98 64" fill="none" stroke={DARK} strokeWidth="5" strokeLinecap="round" />
          {/* mặt */}
          <circle cx="60" cy="64" r="38" fill={CREAM} />
          {/* má hồng: luôn có, đậm hơn khi vui */}
          <g fill={BLUSH} opacity={warm ? 0.85 : 0.55}>
            <ellipse cx="37" cy="74" rx="6.5" ry="3.5" />
            <ellipse cx="83" cy="74" rx="6.5" ry="3.5" />
          </g>
          {/* mắt + miệng nhìn theo chuột */}
          <g style={{ transform: `translate(${gx}px, ${gy}px)`, transition: "transform 120ms ease-out" }}>
            <Eyes mood={mood} blink={blink} wink={wink} />
            <Mouth mood={mood} />
            {scared && <path d="M88 48 q4 7 0 10 q-4 -3 0 -10z" fill="#9CC8F0" className="mascot-sweat" />}
          </g>
          {/* hai bên tai nghe */}
          <rect x="14" y="52" width="14" height="26" rx="6" fill={GREY} />
          <rect x="92" y="52" width="14" height="26" rx="6" fill={GREY} />
          <rect x="95" y="57" width="8" height="16" rx="4" fill={INK} />
          {/* cần micro */}
          <path d="M98 76 Q92 92 72 94" fill="none" stroke={DARK} strokeWidth="3.5" strokeLinecap="round" />
          <rect x="62" y="90" width="12" height="7" rx="3.5" fill={INK} />
        </g>
        <Extras mood={mood} />
      </svg>
    </button>
  )
}

/** Mắt mặc định: bầu dục nhỏ, hẹp và cao, có chấm sáng. */
function OvalEye({ cx, ry = 7.5, closed }: { cx: number; ry?: number; closed?: boolean }) {
  if (closed) {
    return <path d={`M${cx - 5} 59 q5 3.5 10 0`} fill="none" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
  }
  return (
    <g>
      <ellipse cx={cx} cy="58" rx="4.6" ry={ry} fill={INK} />
      <circle cx={cx + 1.3} cy={58 - ry * 0.45} r="1.7" fill="#fff" />
    </g>
  )
}

function Heart({ cx }: { cx: number }) {
  return (
    <path d={`M${cx} 65 l-6.5 -6.5 a4 4 0 0 1 6.5 -5 a4 4 0 0 1 6.5 5 z`} fill={HEART} className="mascot-heart" />
  )
}

function Spiral({ cx }: { cx: number }) {
  return (
    <path
      d={`M${cx} 58 q0 -2.5 2.5 -2.5 q3.5 0 3.5 3.5 q0 4.5 -4.5 4.5 q-5.5 0 -5.5 -5.5 q0 -6.5 6.5 -6.5`}
      fill="none"
      stroke={INK}
      strokeWidth="2.4"
      strokeLinecap="round"
    />
  )
}

function Eyes({ mood, blink, wink }: { mood: Mood; blink: boolean; wink: boolean }) {
  switch (mood) {
    case "excited":
    case "celebrate":
      // mắt cười ^ ^
      return (
        <g fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round">
          <path d="M39 60 q5 -8 10 0" />
          <path d="M71 60 q5 -8 10 0" />
        </g>
      )
    case "love":
      return (
        <g>
          <Heart cx={44} />
          <Heart cx={76} />
        </g>
      )
    case "shocked":
      return (
        <g fill={INK}>
          <circle cx="44" cy="58" r="9" />
          <circle cx="76" cy="58" r="9" />
          <circle cx="46.5" cy="55" r="2.8" fill="#fff" />
          <circle cx="78.5" cy="55" r="2.8" fill="#fff" />
        </g>
      )
    case "dizzy":
      return (
        <g>
          <Spiral cx={44} />
          <Spiral cx={76} />
        </g>
      )
    case "sleepy":
      return (
        <g>
          <OvalEye cx={44} closed />
          <OvalEye cx={76} closed />
        </g>
      )
    case "scared":
      return (
        <g>
          {/* lông mày nhướng lên ở giữa: lo lắng */}
          <g stroke={INK} strokeWidth="3" strokeLinecap="round">
            <line x1="36" y1="47" x2="50" y2="42" />
            <line x1="84" y1="47" x2="70" y2="42" />
          </g>
          <OvalEye cx={44} ry={5.5} closed={blink} />
          <OvalEye cx={76} ry={5.5} closed={blink} />
        </g>
      )
    case "curious":
      return (
        <g>
          {/* một bên mày nhướng, mắt bên đó mở to */}
          <line x1="70" y1="43" x2="82" y2="40" stroke={INK} strokeWidth="3" strokeLinecap="round" />
          <OvalEye cx={44} ry={6} closed={blink} />
          <OvalEye cx={76} ry={9} closed={blink} />
        </g>
      )
    default:
      return (
        <g>
          <OvalEye cx={44} closed={blink} />
          {/* nháy mắt phải khi đang vui */}
          <OvalEye cx={76} closed={blink || (wink && mood === "happy")} />
        </g>
      )
  }
}

function Mouth({ mood }: { mood: Mood }) {
  const stroke = { fill: "none", stroke: INK, strokeLinecap: "round", strokeLinejoin: "round" } as const
  switch (mood) {
    case "happy":
      // ω rộng hơn
      return <path d="M51 74 q4.5 6 9 0 q4.5 6 9 0" strokeWidth="3.2" {...stroke} />
    case "excited":
    case "celebrate":
    case "love":
      return <path d="M50 73 q10 14 20 0 z" fill={INK} />
    case "scared":
      return <path d="M51 80 q4.5 -4 9 0 q4.5 4 9 0" strokeWidth="3" {...stroke} />
    case "shocked":
      return <ellipse cx="60" cy="80" rx="5.5" ry="7" fill={INK} />
    case "dizzy":
      return <path d="M50 79 q5 -4 10 0 q5 4 10 0" strokeWidth="3" {...stroke} />
    case "sleepy":
      return <ellipse cx="60" cy="78" rx="2.6" ry="3.2" fill={INK} />
    case "curious":
      return <ellipse cx="61" cy="77" rx="3" ry="3.5" fill={INK} />
    default:
      // miệng mèo ω
      return <path d="M54 74 q3 4.5 6 0 q3 4.5 6 0" strokeWidth="3" {...stroke} />
  }
}

const CONFETTI = [
  ["#4c7ceb", 18, 30],
  ["#f2994a", 104, 40],
  ["#22b07d", 30, 10],
  ["#e5596b", 94, 12],
  ["#9b6bf2", 60, 2],
] as const

/** Hiệu ứng quanh bot: pháo giấy, trái tim bay, chữ z, dấu hỏi, sao quay. */
function Extras({ mood }: { mood: Mood }) {
  switch (mood) {
    case "celebrate":
      return (
        <g className="mascot-confetti">
          {CONFETTI.map(([c, x, y]) => (
            <rect key={x} x={x} y={y} width="5" height="5" rx="1" fill={c} />
          ))}
        </g>
      )
    case "love":
      return (
        <g className="mascot-float-up" fill={HEART}>
          <path d="M100 30 l-4 -4 a2.5 2.5 0 0 1 4 -3 a2.5 2.5 0 0 1 4 3 z" />
          <path d="M20 34 l-3 -3 a2 2 0 0 1 3 -2.5 a2 2 0 0 1 3 2.5 z" />
        </g>
      )
    case "sleepy":
      return (
        <g className="mascot-zzz" fill={CREAM} fontWeight="700" fontFamily="sans-serif">
          <text x="92" y="30" fontSize="12">z</text>
          <text x="101" y="18" fontSize="9">z</text>
          <text x="108" y="9" fontSize="7">z</text>
        </g>
      )
    case "curious":
      return (
        <text x="96" y="28" fontSize="18" fontWeight="800" fill={CREAM} fontFamily="sans-serif" className="mascot-question">
          ?
        </text>
      )
    case "dizzy":
      return (
        <g className="mascot-stars" fill="#F5C84C">
          <path d="M60 14 l2 4 4 .5 -3 3 .8 4 -3.8 -2 -3.8 2 .8 -4 -3 -3 4 -.5z" />
          <path d="M36 22 l1.4 2.8 3 .4 -2.2 2 .6 3 -2.8 -1.5 -2.8 1.5 .6 -3 -2.2 -2 3 -.4z" />
          <path d="M84 22 l1.4 2.8 3 .4 -2.2 2 .6 3 -2.8 -1.5 -2.8 1.5 .6 -3 -2.2 -2 3 -.4z" />
        </g>
      )
    default:
      return null
  }
}
