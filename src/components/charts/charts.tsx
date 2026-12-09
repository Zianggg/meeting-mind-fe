"use client"

/**
 * Biểu đồ gọn cho Tổng quan và trang dự án, vẽ bằng HTML/SVG + CSS transition
 * (không thêm thư viện). Quy ước chung:
 * - Hiện dần khi vừa mở trang; tắt hiệu ứng khi máy bật "giảm chuyển động".
 * - Rê chuột hoặc Tab vào từng cột/thanh/lát để xem tooltip.
 * - Màu chỉ để nhận diện; số và nhãn luôn là chữ thường (không tô màu chuỗi),
 *   và mỗi biểu đồ có bảng ẩn cho trình đọc màn hình.
 */
import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { cn } from "cn"

const EASE = "ease-[cubic-bezier(0.22,1,0.36,1)]"
const GROW = `transition-all duration-700 ${EASE} motion-reduce:transition-none`

/** false ở lượt vẽ đầu, true ngay sau đó: CSS transition chạy từ 0 lên giá trị thật. */
export function useReveal() {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(true))
    return () => cancelAnimationFrame(id)
  }, [])
  return shown
}

/** Bề rộng hiện tại của phần tử (để thưa nhãn trục trên màn hình hẹp). */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, width] as const
}

/** Số đếm dần từ 0 tới giá trị (khoảng 0,7 s), giữ nguyên nếu không phải số. */
export function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(0)
  const from = useRef(0)
  useEffect(() => {
    const start = from.current
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || start === value) {
      from.current = value
      setShown(value)
      return
    }
    let raf = 0
    const t0 = performance.now()
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / 700)
      const eased = 1 - Math.pow(1 - p, 3)
      setShown(Math.round(start + (value - start) * eased))
      if (p < 1) raf = requestAnimationFrame(tick)
      else from.current = value
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value])
  return <>{shown}</>
}

function Tooltip({ left, children }: { left: string; children: React.ReactNode }) {
  return (
    <div
      role="status"
      className="pointer-events-none absolute bottom-full z-10 mb-2 -translate-x-1/2 rounded-lg border bg-popover px-2.5 py-1.5 text-xs whitespace-nowrap text-popover-foreground shadow-float"
      style={{ left }}
    >
      {children}
    </div>
  )
}

function SrTable({ caption, rows }: { caption: string; rows: [string, React.ReactNode][] }) {
  return (
    // Bọc trong div: thẻ table không chịu width 1px của sr-only, làm trang cuộn ngang.
    <div className="sr-only">
      <table>
        <caption>{caption}</caption>
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <th scope="row">{k}</th>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ChartEmpty({ children = "Chưa có dữ liệu" }: { children?: React.ReactNode }) {
  return <p className="grid h-full min-h-24 place-items-center text-[13px] text-muted-foreground">{children}</p>
}

/* ------------------------------------------------------------ Cột theo thời gian */

export type Column = {
  key: string
  label: string
  value: number
  hint?: string
  /** Màu riêng cho cột này (vd. cột "Quá hạn"); mặc định màu chính. */
  color?: string
}

/**
 * Cột dọc một chuỗi (số theo tuần, theo ngày). Một chuỗi nên không có chú thích;
 * nhãn trục X thưa dần khi nhiều cột.
 */
export function ColumnChart({
  columns,
  caption,
  unit,
  height = 148,
  color = "var(--primary)",
}: {
  columns: Column[]
  caption: string
  unit: string
  height?: number
  color?: string
}) {
  const shown = useReveal()
  const [active, setActive] = useState<number | null>(null)
  const max = Math.max(1, ...columns.map((c) => c.value))
  // Trục Y: 0, giữa, đỉnh làm tròn lên số chẵn dễ đọc.
  const top = max <= 4 ? max : Math.ceil(max / 2) * 2
  const n = columns.length
  const [plotRef, plotWidth] = useWidth<HTMLDivElement>()
  // Mỗi nhãn cần chừng 46px ("Tuần này", "22/12"); hẹp thì cách vài cột mới ghi một nhãn.
  const every = Math.max(1, Math.ceil((n * 46) / (plotWidth || n * 46)))

  return (
    <div>
      <div className="grid grid-cols-[auto_1fr] gap-x-2">
        <div className="flex flex-col justify-between text-right text-[11px] text-muted-foreground tabular-nums" style={{ height }}>
          <span className="-translate-y-1/2">{top}</span>
          {top >= 4 && <span>{top / 2}</span>}
          <span className="translate-y-1/2">0</span>
        </div>
        <div ref={plotRef} className="relative" style={{ height }} onMouseLeave={() => setActive(null)}>
          {/* Lưới mờ: đỉnh và giữa. */}
          <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-border" />
          {top >= 4 && <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-border" />}
          <div className="absolute inset-0 flex items-end gap-[2px] border-b border-foreground/25">
            {columns.map((c, i) => (
              <button
                key={c.key}
                type="button"
                aria-label={`${c.hint ?? c.label}: ${c.value} ${unit}`}
                className="group relative flex h-full flex-1 items-end justify-center outline-none"
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
              >
                <span
                  className={cn(
                    "block w-full max-w-9 rounded-t-[4px]",
                    GROW,
                    active !== null && active !== i && "opacity-45",
                    "group-focus-visible:ring-2 group-focus-visible:ring-ring"
                  )}
                  style={{
                    height: shown ? `${(c.value / top) * 100}%` : "0%",
                    minHeight: c.value ? 3 : 0,
                    background: c.color ?? color,
                    transitionDelay: `${i * 35}ms`,
                  }}
                />
              </button>
            ))}
          </div>
          {active !== null && (
            <Tooltip left={`${((active + 0.5) / n) * 100}%`}>
              <span className="text-muted-foreground">{columns[active].hint ?? columns[active].label}</span>{" "}
              <b className="tabular-nums">
                {columns[active].value} {unit}
              </b>
            </Tooltip>
          )}
        </div>
        <span />
        <div className="mt-1.5 flex h-4 gap-[2px] text-[11px] text-muted-foreground">
          {columns.map((c, i) => (
            <span key={c.key} className="relative flex-1">
              {(i % every === 0 && n - 1 - i >= every) || i === n - 1 ? (
                <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap">{c.label}</span>
              ) : null}
            </span>
          ))}
        </div>
      </div>
      <SrTable caption={caption} rows={columns.map((c) => [c.hint ?? c.label, `${c.value} ${unit}`])} />
    </div>
  )
}

/* ------------------------------------------------------------ Thanh ngang */

export type BarRow = { key: string; label: React.ReactNode; value: number; color?: string; href?: string; note?: string }

/** Thanh ngang so sánh giữa các nhóm; số ghi ở cuối mỗi thanh. */
export function BarList({
  rows,
  caption,
  unit,
  color = "var(--primary)",
  labelWidth = 120,
}: {
  rows: BarRow[]
  caption: string
  unit: string
  color?: string
  labelWidth?: number
}) {
  const shown = useReveal()
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <div className="flex flex-col gap-2.5">
      {rows.map((r, i) => {
        const body = (
          <>
            <span className="truncate text-[13px]">{r.label}</span>
            <span className="h-2.5 overflow-hidden rounded-[4px] bg-muted">
              <i
                className={cn("block h-full rounded-[4px]", GROW)}
                style={{
                  width: shown ? `${(r.value / max) * 100}%` : "0%",
                  minWidth: r.value ? 4 : 0,
                  background: r.color ?? color,
                  transitionDelay: `${i * 60}ms`,
                }}
              />
            </span>
            <span className="text-right text-[13px] font-semibold tabular-nums">{r.value}</span>
          </>
        )
        const cls = "grid items-center gap-2.5 rounded-md"
        const style = { gridTemplateColumns: `${labelWidth}px 1fr 34px` }
        const title = `${typeof r.label === "string" ? r.label : ""}${r.note ? ` · ${r.note}` : ""}: ${r.value} ${unit}`
        return r.href ? (
          <Link key={r.key} href={r.href} className={cn(cls, "-mx-1.5 px-1.5 py-0.5 hover:bg-muted/70")} style={style} title={title}>
            {body}
          </Link>
        ) : (
          <div key={r.key} className={cls} style={style} title={title}>
            {body}
          </div>
        )
      })}
      <SrTable caption={caption} rows={rows.map((r) => [String(typeof r.label === "string" ? r.label : r.key), `${r.value} ${unit}`])} />
    </div>
  )
}

/* ------------------------------------------------------------ Donut */

export type Slice = { key: string; label: string; value: number; color: string }

/**
 * Tỉ lệ các phần của một tổng (≤ 5 phần). Chú thích kèm số luôn hiện bên cạnh,
 * nên không chỉ dựa vào màu. Thứ tự lát: đặt hai màu dễ lẫn (đỏ/xanh lá) đối nhau.
 */
export function DonutChart({
  slices,
  caption,
  unit,
  centerLabel,
  legendOrder,
  size = 120,
}: {
  slices: Slice[]
  caption: string
  unit: string
  centerLabel: string
  /** Thứ tự trong chú thích (theo quy trình), khác thứ tự lát quanh vòng. */
  legendOrder?: string[]
  size?: number
}) {
  const shown = useReveal()
  const [active, setActive] = useState<string | null>(null)
  const total = slices.reduce((s, x) => s + x.value, 0)
  const stroke = 16
  const r = 50 - stroke / 2
  const C = 2 * Math.PI * r
  // Khe 2px giữa các lát (tính theo đơn vị viewBox 100).
  const gap = slices.filter((s) => s.value).length > 1 ? (2 / size) * 100 : 0
  const lens = slices.map((s) => (total ? (s.value / total) * C : 0))
  const arcs = slices.map((s, i) => ({
    ...s,
    start: lens.slice(0, i).reduce((a, b) => a + b, 0),
    len: Math.max(0, lens[i] - gap),
  }))
  const legend = legendOrder ? legendOrder.map((k) => slices.find((s) => s.key === k)!).filter(Boolean) : slices
  const focus = active ? slices.find((s) => s.key === active) : null

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
      <div className="relative shrink-0" style={{ width: size, height: size }} onMouseLeave={() => setActive(null)}>
        <svg viewBox="0 0 100 100" className="-rotate-90" width={size} height={size} aria-hidden>
          <circle cx="50" cy="50" r={r} fill="none" stroke="var(--muted)" strokeWidth={stroke} />
          {arcs.map((a, i) =>
            a.len > 0 ? (
              <circle
                key={a.key}
                cx="50"
                cy="50"
                r={r}
                fill="none"
                stroke={a.color}
                strokeWidth={active === a.key ? stroke + 3 : stroke}
                strokeDasharray={`${shown ? a.len : 0} ${C}`}
                strokeDashoffset={-a.start}
                className={cn(
                  "cursor-pointer transition-[stroke-dasharray,stroke-width,opacity] duration-700 motion-reduce:transition-none",
                  EASE,
                  active && active !== a.key && "opacity-40"
                )}
                style={{ transitionDelay: shown && !active ? `${i * 90}ms` : "0ms" }}
                onMouseEnter={() => setActive(a.key)}
              />
            ) : null
          )}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <span>
            <b className="block text-2xl leading-none font-bold tracking-tight tabular-nums">
              {focus ? focus.value : <CountUp value={total} />}
            </b>
            <span className="mt-1 block max-w-20 text-[11px] leading-tight text-muted-foreground">
              {focus ? focus.label : centerLabel}
            </span>
          </span>
        </div>
      </div>
      <ul className="flex min-w-40 flex-1 flex-col gap-2 text-[13px]">
        {legend.map((s) => (
          <li key={s.key}>
            <button
              type="button"
              className={cn(
                "flex w-full items-center gap-2 rounded-md px-1.5 py-0.5 text-left outline-none hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring",
                active && active !== s.key && "opacity-55"
              )}
              onMouseEnter={() => setActive(s.key)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(s.key)}
              onBlur={() => setActive(null)}
            >
              <i className="size-2.5 shrink-0 rounded-[3px]" style={{ background: s.color }} />
              <span className="whitespace-nowrap">{s.label}</span>
              <b className="ml-auto tabular-nums">{s.value}</b>
              <span className="w-9 text-right text-xs text-muted-foreground tabular-nums">
                {total ? Math.round((s.value / total) * 100) : 0}%
              </span>
            </button>
          </li>
        ))}
      </ul>
      <SrTable caption={caption} rows={legend.map((s) => [s.label, `${s.value} ${unit}`])} />
    </div>
  )
}

/* ------------------------------------------------------------ Thanh chồng */

export type Series = { key: string; label: string; color: string }
export type StackRow = { key: string; label: React.ReactNode; name: string; parts: Record<string, number>; note?: string }

/** Mỗi hàng một thanh chia theo phần (vd. task của từng người theo trạng thái). */
export function StackedBarList({
  rows,
  series,
  caption,
  unit,
}: {
  rows: StackRow[]
  series: Series[]
  caption: string
  unit: string
}) {
  const shown = useReveal()
  const [hover, setHover] = useState<{ row: string; part: string } | null>(null)
  const totals = rows.map((r) => series.reduce((s, x) => s + (r.parts[x.key] ?? 0), 0))
  const max = Math.max(1, ...totals)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-x-3.5 gap-y-1 text-xs text-muted-foreground">
        {series.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5">
            <i className="size-2.5 rounded-[3px]" style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </div>
      {rows.map((r, ri) => (
        <div key={r.key} className="grid grid-cols-[minmax(0,130px)_1fr_auto] items-center gap-2.5 text-[13px]">
          <span className="min-w-0 truncate" title={r.name}>
            {r.label}
          </span>
          <div className="relative h-3">
            <div
              className={cn("flex h-full gap-[2px] overflow-hidden rounded-[4px]", GROW)}
              style={{ width: shown ? `${(totals[ri] / max) * 100}%` : "0%", transitionDelay: `${ri * 70}ms` }}
              onMouseLeave={() => setHover(null)}
            >
              {series.map((s) =>
                r.parts[s.key] ? (
                  <i
                    key={s.key}
                    className={cn("block h-full transition-opacity", hover && hover.row === r.key && hover.part !== s.key && "opacity-40")}
                    style={{ flexGrow: r.parts[s.key], background: s.color }}
                    onMouseEnter={() => setHover({ row: r.key, part: s.key })}
                  />
                ) : null
              )}
            </div>
            {hover?.row === r.key && (
              <Tooltip left="50%">
                {r.name}: <b className="tabular-nums">{r.parts[hover.part]}</b> {series.find((s) => s.key === hover.part)?.label}
              </Tooltip>
            )}
          </div>
          <span className="text-right font-semibold tabular-nums">
            {totals[ri]}
            {r.note && <span className="ml-1.5 text-xs font-medium text-bad">{r.note}</span>}
          </span>
        </div>
      ))}
      <SrTable
        caption={caption}
        rows={rows.map((r) => [r.name, series.map((s) => `${s.label} ${r.parts[s.key] ?? 0}`).join(", ") + ` ${unit}`])}
      />
    </div>
  )
}

/* ------------------------------------------------------------ Vòng tiến độ */

export function ProgressRing({ pct, label, size = 112 }: { pct: number; label: string; size?: number }) {
  const shown = useReveal()
  const r = 42
  const C = 2 * Math.PI * r
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${label}: ${pct}%`}>
      <svg viewBox="0 0 100 100" className="-rotate-90" width={size} height={size} aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--muted)" strokeWidth="10" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="var(--ok)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${shown ? (pct / 100) * C : 0} ${C}`}
          className={cn("transition-[stroke-dasharray] duration-1000 motion-reduce:transition-none", EASE)}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <span>
          <b className="block text-[22px] leading-none font-bold tabular-nums">
            <CountUp value={pct} />%
          </b>
          <span className="mt-1 block text-[11px] text-muted-foreground">{label}</span>
        </span>
      </div>
    </div>
  )
}
