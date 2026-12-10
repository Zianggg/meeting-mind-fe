/**
 * Lọc HTML do mammoth sinh từ tệp .docx người dùng tải lên trước khi hiện.
 * Chỉ giữ thẻ định dạng văn bản, bỏ mọi thuộc tính trừ href (http/https/mailto)
 * và src ảnh nhúng (data:image/…), nên không còn script, sự kiện on*, style
 * hay link javascript:.
 */

const ALLOWED = new Set([
  "p", "br", "h1", "h2", "h3", "h4", "h5", "h6", "strong", "b", "em", "i", "u", "s", "sub", "sup",
  "ul", "ol", "li", "blockquote", "pre", "code", "table", "thead", "tbody", "tr", "th", "td", "a", "img", "hr",
])
/** Bỏ cả nội dung bên trong (không chỉ bỏ thẻ). */
const DROP_WITH_CONTENT = new Set(["script", "style", "iframe", "object", "embed", "template", "noscript", "svg", "math"])

const SAFE_HREF = /^(https?:\/\/|mailto:)/i
const SAFE_IMG = /^data:image\/(png|jpe?g|gif|webp|bmp);base64,/i

function clean(node: Node, doc: Document): Node | null {
  if (node.nodeType === Node.TEXT_NODE) return doc.createTextNode(node.textContent ?? "")
  if (node.nodeType !== Node.ELEMENT_NODE) return null
  const el = node as Element
  const tag = el.tagName.toLowerCase()
  if (DROP_WITH_CONTENT.has(tag)) return null

  const children = [...el.childNodes].map((c) => clean(c, doc)).filter((c): c is Node => !!c)
  if (!ALLOWED.has(tag)) {
    // Thẻ lạ: giữ chữ bên trong, bỏ thẻ.
    const frag = doc.createDocumentFragment()
    children.forEach((c) => frag.appendChild(c))
    return frag
  }
  const out = doc.createElement(tag)
  if (tag === "a") {
    const href = el.getAttribute("href")?.trim() ?? ""
    if (SAFE_HREF.test(href)) {
      out.setAttribute("href", href)
      out.setAttribute("target", "_blank")
      out.setAttribute("rel", "noopener noreferrer nofollow")
    }
  } else if (tag === "img") {
    const src = el.getAttribute("src")?.trim() ?? ""
    if (!SAFE_IMG.test(src)) return null
    out.setAttribute("src", src)
    const alt = el.getAttribute("alt")
    if (alt) out.setAttribute("alt", alt)
  } else if ((tag === "td" || tag === "th") && /^\d{1,2}$/.test(el.getAttribute("colspan") ?? "")) {
    out.setAttribute("colspan", el.getAttribute("colspan")!)
  }
  children.forEach((c) => out.appendChild(c))
  return out
}

export function sanitizeHtml(html: string): string {
  const parsed = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html")
  const target = document.implementation.createHTMLDocument("")
  const root = target.createElement("div")
  ;[...parsed.body.childNodes].forEach((c) => {
    const n = clean(c, target)
    if (n) root.appendChild(n)
  })
  return root.innerHTML
}
