"use client"

import Link from "next/link"
import { Download, ExternalLink, FileText } from "lucide-react"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Modal } from "@/components/overlays/modal"
import * as live from "@/lib/api/live"
import { Markdown } from "@/lib/markdown"
import { sanitizeHtml } from "@/lib/sanitize-html"

export type PreviewDoc = { id: string; name: string; meetingId?: string }

export type PreviewKind = "pdf" | "image" | "markdown" | "text" | "docx" | "other"

/** Loại hiển thị theo đuôi tệp, rồi tới kiểu nội dung server trả. */
export function previewKind(name: string, type = ""): PreviewKind {
  const ext = name.toLowerCase().split(".").pop() ?? ""
  if (ext === "pdf" || type === "application/pdf") return "pdf"
  if (["png", "jpg", "jpeg", "webp"].includes(ext) || type.startsWith("image/")) return "image"
  if (ext === "md" || ext === "markdown" || type.startsWith("text/markdown")) return "markdown"
  if (ext === "txt" || type.startsWith("text/plain")) return "text"
  if (ext === "docx" || type.includes("wordprocessingml")) return "docx"
  return "other"
}

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; kind: PreviewKind; blob: Blob; url: string; text?: string; html?: string }

/**
 * Xem trước tài liệu của cuộc họp ngay trong trang: PDF bằng trình xem của
 * trình duyệt, ảnh, txt, markdown (dựng an toàn, không chèn HTML) và .docx
 * (mammoth đổi sang HTML rồi lọc; thư viện chỉ tải khi mở tệp .docx).
 */
export function DocumentPreview({ doc, onClose }: { doc: PreviewDoc; onClose: () => void }) {
  const [state, setState] = useState<State>({ status: "loading" })

  useEffect(() => {
    let url = ""
    let cancelled = false
    ;(async () => {
      try {
        const raw = await live.documentContent(doc.id)
        const kind = previewKind(doc.name, raw.type)
        // Trình xem PDF cần đúng kiểu nội dung trên blob.
        const blob = kind === "pdf" && raw.type !== "application/pdf" ? new Blob([raw], { type: "application/pdf" }) : raw
        url = URL.createObjectURL(blob)
        let text: string | undefined
        let html: string | undefined
        if (kind === "markdown" || kind === "text") text = await blob.text()
        if (kind === "docx") {
          const mammoth = await import("mammoth")
          const result = await mammoth.convertToHtml({ arrayBuffer: await blob.arrayBuffer() })
          html = sanitizeHtml(result.value)
        }
        if (!cancelled) setState({ status: "ready", kind, blob, url, text, html })
      } catch (err) {
        if (!cancelled) setState({ status: "error", message: err instanceof Error ? err.message : String(err) })
      }
    })()
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [doc.id, doc.name])

  const download = () => {
    if (state.status !== "ready") return
    const a = document.createElement("a")
    a.href = state.url
    a.download = doc.name
    a.click()
  }

  return (
    <Modal
      onOpenChange={(open) => !open && onClose()}
      icon={FileText}
      title={doc.name}
      description="Xem trước tài liệu"
      wide
      className="sm:max-w-[min(1100px,calc(100vw-40px))]"
      footer={
        <>
          {doc.meetingId && (
            <Button variant="outline" asChild>
              <Link href={`/meetings/${doc.meetingId}?tab=overview`} onClick={onClose}>
                <ExternalLink /> Mở cuộc họp
              </Link>
            </Button>
          )}
          <Button onClick={download} disabled={state.status !== "ready"}>
            <Download /> Tải về
          </Button>
        </>
      }
    >
      {state.status === "loading" && <p className="py-10 text-center text-muted-foreground">Đang tải tài liệu…</p>}
      {state.status === "error" && (
        <p role="alert" className="py-10 text-center text-bad">
          Không mở được tài liệu: {state.message}
        </p>
      )}
      {state.status === "ready" && <PreviewBody state={state} name={doc.name} />}
    </Modal>
  )
}

function PreviewBody({ state, name }: { state: Extract<State, { status: "ready" }>; name: string }) {
  switch (state.kind) {
    case "pdf":
      return <iframe src={state.url} title={name} className="h-[70dvh] w-full rounded-lg border bg-muted" />
    case "image":
      // eslint-disable-next-line @next/next/no-img-element -- ảnh từ blob cục bộ, next/image không dùng được
      return <img src={state.url} alt={name} className="mx-auto max-h-[70dvh] max-w-full rounded-lg object-contain" />
    case "markdown":
      return (
        <div className="max-h-[70dvh] overflow-y-auto rounded-lg border px-5 py-4">
          <Markdown source={state.text ?? ""} />
        </div>
      )
    case "text":
      return (
        <pre className="max-h-[70dvh] overflow-y-auto rounded-lg border px-5 py-4 font-sans text-[14px] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">
          {state.text}
        </pre>
      )
    case "docx":
      return (
        <div
          className="docx-preview max-h-[70dvh] overflow-y-auto rounded-lg border px-6 py-5 text-[14px] leading-relaxed [overflow-wrap:anywhere] [&_h1]:mt-4 [&_h1]:mb-2 [&_h1]:text-xl [&_h1]:font-semibold [&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mt-3 [&_h3]:mb-1.5 [&_h3]:font-semibold [&_img]:max-w-full [&_li]:my-0.5 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-2 [&_table]:my-2 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:bg-muted [&_th]:px-2 [&_th]:py-1 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_a]:text-primary-text [&_a]:underline"
          // Đã lọc bằng sanitizeHtml: chỉ còn thẻ định dạng, link http(s), ảnh data:image.
          dangerouslySetInnerHTML={{ __html: state.html ?? "" }}
        />
      )
    default:
      return (
        <p className="py-10 text-center text-muted-foreground">
          Chưa xem trước được loại tệp này. Bấm “Tải về” để mở bằng ứng dụng trên máy.
        </p>
      )
  }
}
