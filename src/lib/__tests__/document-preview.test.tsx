import { render, screen } from "@testing-library/react"
import { previewKind } from "@/components/knowledge/document-preview"
import { Markdown, safeHref } from "@/lib/markdown"
import { sanitizeHtml } from "@/lib/sanitize-html"

describe("Xem trước markdown", () => {
  it("dựng tiêu đề, danh sách, code, bảng, chữ đậm / nghiêng", () => {
    const { container } = render(
      <Markdown
        source={[
          "# Biên bản họp",
          "Nội dung **quan trọng** và *nhấn mạnh* với `npm test`.",
          "",
          "- Việc 1",
          "- Việc 2",
          "",
          "1. Bước một",
          "2. Bước hai",
          "",
          "```",
          "const a = 1",
          "```",
          "",
          "| Người | Việc |",
          "| --- | --- |",
          "| Định | API |",
          "",
          "> Ghi chú trích dẫn",
        ].join("\n")}
      />
    )
    expect(screen.getByRole("heading", { level: 1, name: "Biên bản họp" })).toBeInTheDocument()
    expect(container.querySelector("strong")).toHaveTextContent("quan trọng")
    expect(container.querySelector("em")).toHaveTextContent("nhấn mạnh")
    expect(container.querySelector("ul")?.querySelectorAll("li")).toHaveLength(2)
    expect(container.querySelector("ol")?.querySelectorAll("li")).toHaveLength(2)
    expect(container.querySelector("pre")).toHaveTextContent("const a = 1")
    expect(screen.getByRole("cell", { name: "Định" })).toBeInTheDocument()
    expect(container.querySelector("blockquote")).toHaveTextContent("Ghi chú trích dẫn")
  })

  it("không chạy HTML trong tệp và chỉ nhận link http(s)/mailto", () => {
    const { container } = render(
      <Markdown source={'<img src=x onerror="alert(1)"> [bấm](javascript:alert(1)) [web](https://example.com)'} />
    )
    expect(container.querySelector("img")).toBeNull()
    expect(container.textContent).toContain('<img src=x onerror="alert(1)">')
    const links = container.querySelectorAll("a")
    expect(links).toHaveLength(1)
    expect(links[0]).toHaveAttribute("href", "https://example.com")
    expect(links[0]).toHaveAttribute("rel", expect.stringContaining("noopener"))
    expect(safeHref("javascript:alert(1)")).toBeNull()
    expect(safeHref(" mailto:a@b.vn")).toBe("mailto:a@b.vn")
  })

  it("ảnh trong markdown chỉ hiện chữ thay thế, không tải ảnh ngoài", () => {
    const { container } = render(<Markdown source="![sơ đồ](https://tracker.example/pixel.png)" />)
    expect(container.querySelector("img")).toBeNull()
    expect(container).toHaveTextContent("[ảnh: sơ đồ]")
  })
})

describe("Lọc HTML của .docx", () => {
  it("bỏ script, style, sự kiện on* và link javascript:", () => {
    const html = sanitizeHtml(
      '<p onclick="x()" style="color:red">Xin <b>chào</b></p><script>alert(1)</script>' +
        '<a href="javascript:alert(1)">xấu</a><a href="https://ok.vn">tốt</a><iframe src="https://x"></iframe>'
    )
    expect(html).toContain("<p>Xin <b>chào</b></p>")
    expect(html).not.toMatch(/script|onclick|style=|javascript:|iframe/)
    expect(html).toContain('<a>xấu</a>')
    expect(html).toContain('href="https://ok.vn"')
  })

  it("chỉ giữ ảnh nhúng data:image, thẻ lạ bỏ thẻ giữ chữ", () => {
    const html = sanitizeHtml(
      '<img src="data:image/png;base64,AAAA" alt="logo"><img src="https://x/y.png"><font color="red">chữ</font>'
    )
    expect(html).toContain('<img src="data:image/png;base64,AAAA" alt="logo">')
    expect(html).not.toContain("https://x/y.png")
    expect(html).toContain("chữ")
    expect(html).not.toContain("<font")
  })
})

describe("Loại xem trước", () => {
  it("theo đuôi tệp, rồi theo kiểu nội dung", () => {
    expect(previewKind("bao-cao.PDF")).toBe("pdf")
    expect(previewKind("anh.jpeg")).toBe("image")
    expect(previewKind("ghi-chu.md")).toBe("markdown")
    expect(previewKind("log.txt")).toBe("text")
    expect(previewKind("bien-ban.docx")).toBe("docx")
    expect(previewKind("Cuộc họp sprint", "application/pdf")).toBe("pdf")
    expect(previewKind("tep.zip", "application/octet-stream")).toBe("other")
  })
})
