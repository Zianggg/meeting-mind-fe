import type { ReactNode } from "react"

/**
 * Hiện markdown của tài liệu người dùng tải lên (xem trước ở trang Tri thức).
 * Dựng thẳng phần tử React, không chèn HTML: thẻ HTML trong tệp hiện như chữ,
 * link chỉ nhận http(s)/mailto, ảnh chỉ hiện chữ thay thế (không tải ảnh ngoài).
 * Đủ cho tài liệu họp thường gặp: tiêu đề, đoạn, danh sách, trích dẫn, code,
 * bảng, chữ đậm / nghiêng, link.
 */

const SAFE_URL = /^(https?:\/\/|mailto:)/i

export function safeHref(url: string) {
  const u = url.trim()
  return SAFE_URL.test(u) ? u : null
}

// Thứ tự quan trọng: code trước (không xử lý gì bên trong), rồi ảnh, link, đậm, nghiêng.
const INLINE =
  /(`+)([\s\S]*?[^`])\1(?!`)|!\[([^\]]*)\]\(([^)\s]*)[^)]*\)|\[([^\]]+)\]\(([^)\s]*)[^)]*\)|\*\*([^*]+)\*\*|__([^_]+)__|\*([^*\s][^*]*)\*|(?<![\w])_([^_\s][^_]*)_(?![\w])/g

export function inline(text: string, keyPrefix = "i"): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  let n = 0
  for (const m of text.matchAll(INLINE)) {
    const start = m.index ?? 0
    if (start > last) out.push(text.slice(last, start))
    const key = `${keyPrefix}-${n++}`
    if (m[2] !== undefined) {
      out.push(
        <code key={key} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.9em]">
          {m[2]}
        </code>
      )
    } else if (m[4] !== undefined) {
      out.push(
        <span key={key} className="text-muted-foreground italic">
          [ảnh{m[3] ? `: ${m[3]}` : ""}]
        </span>
      )
    } else if (m[5] !== undefined) {
      const href = safeHref(m[6] ?? "")
      out.push(
        href ? (
          <a
            key={key}
            href={href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="text-primary-text underline underline-offset-2"
          >
            {inline(m[5], key)}
          </a>
        ) : (
          <span key={key}>{inline(m[5], key)}</span>
        )
      )
    } else if (m[7] !== undefined || m[8] !== undefined) {
      out.push(<strong key={key}>{inline(m[7] ?? m[8], key)}</strong>)
    } else {
      out.push(<em key={key}>{inline(m[9] ?? m[10], key)}</em>)
    }
    last = start + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

const HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/
const BULLET = /^(\s*)[-*+]\s+(.*)$/
const ORDERED = /^(\s*)\d{1,9}[.)]\s+(.*)$/
const RULE = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/
const FENCE = /^\s{0,3}(```|~~~)/
const TABLE_SEP = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim())

const headingClass = ["text-xl", "text-lg", "text-base", "text-[15px]", "text-sm", "text-sm"]

export function Markdown({ source }: { source: string }) {
  const lines = source.replace(/\r\n?/g, "\n").split("\n")
  const blocks: ReactNode[] = []
  let i = 0
  const key = () => `b-${blocks.length}`

  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim()) {
      i++
      continue
    }

    const fence = line.match(FENCE)
    if (fence) {
      const body: string[] = []
      i++
      while (i < lines.length && !lines[i].trimStart().startsWith(fence[1])) body.push(lines[i++])
      i++
      blocks.push(
        <pre key={key()} className="overflow-x-auto rounded-lg bg-muted p-3 font-mono text-[12.5px] leading-relaxed">
          <code>{body.join("\n")}</code>
        </pre>
      )
      continue
    }

    const heading = line.match(HEADING)
    if (heading) {
      const level = heading[1].length
      const Tag = `h${level}` as "h1"
      blocks.push(
        <Tag key={key()} className={`${headingClass[level - 1]} mt-4 mb-2 font-semibold first:mt-0`}>
          {inline(heading[2], key())}
        </Tag>
      )
      i++
      continue
    }

    if (RULE.test(line)) {
      blocks.push(<hr key={key()} className="my-4 border-border" />)
      i++
      continue
    }

    if (line.trimStart().startsWith(">")) {
      const body: string[] = []
      while (i < lines.length && lines[i].trimStart().startsWith(">")) {
        body.push(lines[i++].trimStart().replace(/^>\s?/, ""))
      }
      blocks.push(
        <blockquote key={key()} className="my-2 border-l-3 border-border pl-3 text-muted-foreground">
          <Markdown source={body.join("\n")} />
        </blockquote>
      )
      continue
    }

    if (line.includes("|") && i + 1 < lines.length && TABLE_SEP.test(lines[i + 1])) {
      const head = cells(line)
      i += 2
      const rows: string[][] = []
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) rows.push(cells(lines[i++]))
      const k = key()
      blocks.push(
        <div key={k} className="my-2 overflow-x-auto">
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr>
                {head.map((c, j) => (
                  <th key={j} className="border border-border bg-muted px-2 py-1 text-left font-semibold">
                    {inline(c, `${k}-h${j}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri}>
                  {head.map((_, j) => (
                    <td key={j} className="border border-border px-2 py-1 align-top">
                      {inline(r[j] ?? "", `${k}-${ri}-${j}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
      continue
    }

    const list = line.match(BULLET) ? BULLET : line.match(ORDERED) ? ORDERED : null
    if (list) {
      const items: { depth: number; text: string }[] = []
      while (i < lines.length) {
        const m = lines[i].match(list)
        if (m) {
          items.push({ depth: Math.min(Math.floor(m[1].replace(/\t/g, "  ").length / 2), 4), text: m[2] })
          i++
        } else if (lines[i].trim() && /^\s{2,}/.test(lines[i]) && items.length) {
          // Dòng thụt vào tiếp nối mục trước.
          items[items.length - 1].text += ` ${lines[i++].trim()}`
        } else break
      }
      const Tag = list === ORDERED ? "ol" : "ul"
      const k = key()
      blocks.push(
        <Tag key={k} className={`my-2 pl-5 ${list === ORDERED ? "list-decimal" : "list-disc"}`}>
          {items.map((it, j) => (
            <li key={j} style={it.depth ? { marginLeft: `${it.depth * 1.25}rem` } : undefined}>
              {inline(it.text, `${k}-${j}`)}
            </li>
          ))}
        </Tag>
      )
      continue
    }

    const para: string[] = []
    while (
      i < lines.length &&
      lines[i].trim() &&
      !HEADING.test(lines[i]) &&
      !FENCE.test(lines[i]) &&
      !BULLET.test(lines[i]) &&
      !ORDERED.test(lines[i]) &&
      !lines[i].trimStart().startsWith(">")
    ) {
      para.push(lines[i++].trim())
    }
    if (!para.length) {
      // Dòng không thuộc khối nào ở trên (vd. "|" lẻ): hiện như đoạn để không lặp vô hạn.
      para.push(lines[i++].trim())
    }
    const k = key()
    blocks.push(
      <p key={k} className="my-2 leading-relaxed">
        {inline(para.join(" "), k)}
      </p>
    )
  }

  return <div className="text-[14px] [overflow-wrap:anywhere]">{blocks}</div>
}
