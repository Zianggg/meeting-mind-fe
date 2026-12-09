import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import { BarList, ColumnChart, DonutChart } from "@/components/charts/charts"

const columns = [
  { key: "w1", label: "05/10", value: 3, hint: "05/10 – 11/10" },
  { key: "w2", label: "Tuần này", value: 1, hint: "12/10 – 18/10" },
]

describe("ColumnChart", () => {
  it("rê chuột vào cột hiện tooltip, rời chuột thì ẩn", async () => {
    const user = userEvent.setup()
    render(<ColumnChart columns={columns} caption="Cuộc họp mỗi tuần" unit="cuộc họp" />)

    expect(screen.queryByRole("status")).not.toBeInTheDocument()
    const first = screen.getByRole("button", { name: "05/10 – 11/10: 3 cuộc họp" })
    await user.hover(first)
    expect(screen.getByRole("status")).toHaveTextContent("05/10 – 11/10 3 cuộc họp")

    await user.unhover(first)
    expect(screen.queryByRole("status")).not.toBeInTheDocument()
  })

  it("dùng bàn phím (Tab) cũng xem được từng cột", async () => {
    const user = userEvent.setup()
    render(<ColumnChart columns={columns} caption="Cuộc họp mỗi tuần" unit="cuộc họp" />)
    await user.tab()
    await user.tab()
    expect(screen.getByRole("button", { name: /12\/10 – 18\/10/ })).toHaveFocus()
    expect(screen.getByRole("status")).toHaveTextContent("12/10 – 18/10 1 cuộc họp")
  })

  it("có bảng ẩn cho trình đọc màn hình với đủ số liệu", () => {
    render(<ColumnChart columns={columns} caption="Cuộc họp mỗi tuần" unit="cuộc họp" />)
    const table = screen.getByRole("table", { name: "Cuộc họp mỗi tuần" })
    const rows = within(table).getAllByRole("row")
    expect(rows.map((r) => r.textContent)).toEqual(["05/10 – 11/103 cuộc họp", "12/10 – 18/101 cuộc họp"])
  })
})

describe("DonutChart", () => {
  const slices = [
    { key: "todo", label: "Todo", value: 3, color: "#999" },
    { key: "done", label: "Done", value: 1, color: "#0a0" },
  ]

  it("chú thích ghi số và phần trăm; rê vào chú thích thì tâm vòng hiện phần đó", async () => {
    const user = userEvent.setup()
    render(<DonutChart slices={slices} caption="Task theo trạng thái" unit="task" centerLabel="Tổng task" />)

    const done = screen.getByRole("button", { name: /Done/ })
    expect(done).toHaveTextContent("Done125%")
    expect(screen.getByText("Tổng task")).toBeInTheDocument()

    await user.hover(done)
    expect(screen.queryByText("Tổng task")).not.toBeInTheDocument()
    expect(screen.getAllByText("Done")).toHaveLength(3) // chú thích, tâm vòng, bảng ẩn

    await user.unhover(done)
    expect(screen.getByText("Tổng task")).toBeInTheDocument()
  })

  it("legendOrder đổi thứ tự chú thích theo quy trình", () => {
    render(<DonutChart slices={slices} caption="c" unit="task" centerLabel="Tổng" legendOrder={["done", "todo"]} />)
    const buttons = screen.getAllByRole("button")
    expect(buttons.map((b) => b.textContent?.slice(0, 4))).toEqual(["Done", "Todo"])
  })
})

describe("BarList", () => {
  it("hàng có href là liên kết, kèm tiêu đề mô tả đầy đủ", () => {
    render(
      <BarList
        caption="Task theo dự án"
        unit="task"
        rows={[
          { key: "p1", label: "Dự án A", value: 4, href: "/projects/p1", note: "2 quá hạn" },
          { key: "p2", label: "Dự án B", value: 0 },
        ]}
      />
    )
    const link = screen.getByRole("link", { name: /Dự án A/ })
    expect(link).toHaveAttribute("href", "/projects/p1")
    expect(link).toHaveAttribute("title", "Dự án A · 2 quá hạn: 4 task")
    expect(screen.getByTitle("Dự án B: 0 task")).toBeInTheDocument()
  })
})
