"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import {
  Clock,
  Download,
  Mic,
  RotateCcw,
  Search,
  SearchX,
  Trash2,
  UserRound,
} from "lucide-react"
import { cn } from "cn"

import { IconTile } from "@/components/shared/icon-tile"
import { TablePagination } from "@/components/shared/table-pagination"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { MEETING_TOTAL, meetingRows } from "@/lib/data/meetings"
import { notInMockup } from "@/lib/mockup"
import { matchesSearch } from "@/lib/text"

export function MeetingsTable() {
  const [query, setQuery] = useState("")
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [pageSize, setPageSize] = useState("10")

  const rows = useMemo(
    () =>
      meetingRows.filter((row) =>
        matchesSearch(
          query,
          row.title,
          row.projectName,
          row.workspace,
          row.people,
          ...row.tags.map((tag) => tag.label)
        )
      ),
    [query]
  )

  const selectedCount = rows.filter((row) => selected.has(row.id)).length
  const allChecked =
    rows.length > 0 && selectedCount === rows.length
      ? true
      : selectedCount > 0
        ? "indeterminate"
        : false

  function toggleRow(id: string, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  function toggleAll(checked: boolean) {
    setSelected(checked ? new Set(rows.map((row) => row.id)) : new Set())
  }

  return (
    <>
      <Card className="flex-row flex-wrap items-center gap-3 p-4 sm:p-5">
        <InputGroup className="h-11 min-w-0 flex-1 basis-80 rounded-xl border-transparent bg-surface-low has-[[data-slot=input-group-control]:focus-visible]:bg-card">
          <InputGroupAddon className="pl-3.5">
            <Search className="text-outline" />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label="Tìm cuộc họp"
            placeholder="Tìm theo tên họp, từ khóa biên bản, người tham dự, dự án..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="placeholder:text-outline"
          />
          <InputGroupAddon align="inline-end" className="pr-2">
            <InputGroupButton
              size="icon-xs"
              aria-label="Tìm bằng giọng nói"
              className="text-outline"
              onClick={() => notInMockup("Tìm kiếm bằng giọng nói")}
            >
              <Mic />
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
        <Button
          variant="ghost"
          size="lg"
          className="text-on-surface-variant"
          onClick={() => {
            setQuery("")
            setSelected(new Set())
          }}
        >
          <RotateCcw data-icon="inline-start" />
          Đặt lại bộ lọc
        </Button>
      </Card>

      <Card className="gap-0 py-0">
        {selectedCount > 0 && (
          <div className="flex flex-wrap items-center gap-3 border-b bg-surface-high/60 px-5 py-2.5 text-sm">
            <span className="font-semibold text-primary">
              Đã chọn {selectedCount} cuộc họp
            </span>
            <div className="ml-auto flex gap-2">
              <Button
                variant="tonal"
                size="sm"
                onClick={() => notInMockup("Xuất biên bản hàng loạt")}
              >
                <Download data-icon="inline-start" />
                Xuất biên bản
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => notInMockup("Xóa cuộc họp")}
              >
                <Trash2 data-icon="inline-start" />
                Xóa
              </Button>
            </div>
          </div>
        )}

        <Table className="min-w-220">
          <TableHeader>
            <TableRow className="border-0 bg-surface-low hover:bg-surface-low">
              <TableHead className="h-14 w-14 pl-6">
                <Checkbox
                  aria-label="Chọn tất cả cuộc họp"
                  checked={allChecked}
                  onCheckedChange={(value) => toggleAll(value === true)}
                />
              </TableHead>
              {[
                { label: "Tên cuộc họp & thẻ phân loại", width: "" },
                { label: "Dự án & không gian", width: "w-44" },
                { label: "Thời gian & thời lượng", width: "w-48" },
                { label: "Nguồn ghi", width: "w-40" },
              ].map((column) => (
                <TableHead
                  key={column.label}
                  className={cn(
                    "h-14 px-3 text-xs font-semibold tracking-wide text-on-surface-variant uppercase last:pr-6",
                    column.width
                  )}
                >
                  {column.label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                key={row.id}
                data-state={selected.has(row.id) ? "selected" : undefined}
                className={cn(
                  "border-border/60 hover:bg-surface-low/60 data-[state=selected]:bg-surface-high/50",
                  row.live && "bg-surface-low/50"
                )}
              >
                <TableCell className="pl-6">
                  <Checkbox
                    aria-label={`Chọn ${row.title}`}
                    checked={selected.has(row.id)}
                    onCheckedChange={(value) => toggleRow(row.id, value === true)}
                  />
                </TableCell>
                <TableCell className="px-3 py-4 whitespace-normal">
                  <div className="flex items-center gap-3.5">
                    <IconTile icon={row.icon} tone={row.iconTone} />
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/meetings/${row.id}`}
                          className={cn(
                            "rounded-sm font-heading text-[15px] font-medium outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50",
                            row.live && "text-primary"
                          )}
                        >
                          {row.title}
                        </Link>
                        {row.isNew && (
                          <span className="size-2 rounded-full bg-primary">
                            <span className="sr-only">Mới cập nhật</span>
                          </span>
                        )}
                        {row.live && (
                          <Badge variant="live" className="rounded-md font-bold">
                            LIVE
                          </Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {row.tags.map((tag) => (
                          <Badge
                            key={tag.label}
                            variant={tag.tone}
                            className="h-6 px-2.5 font-semibold"
                          >
                            {tag.label}
                          </Badge>
                        ))}
                        <span className="flex items-center gap-1 text-xs text-outline">
                          <UserRound className="size-3.5" />
                          {row.people}
                        </span>
                      </div>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="px-3 whitespace-normal">
                  <p className="font-heading text-sm font-semibold">
                    {row.projectName}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold tracking-wide text-outline">
                    {row.workspace}
                  </p>
                </TableCell>
                <TableCell className="px-3 whitespace-normal">
                  <p
                    className={cn(
                      "max-w-48 text-sm font-medium",
                      row.live && "text-primary"
                    )}
                  >
                    {row.time}
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-xs font-medium text-on-surface-variant">
                    {row.durationIcon === "mic" ? (
                      <Mic className="size-3.5" />
                    ) : (
                      <Clock className="size-3.5" />
                    )}
                    {row.duration}
                  </p>
                </TableCell>
                <TableCell className="px-3 pr-6">
                  <span
                    className={cn(
                      "inline-flex max-w-34 items-center gap-2 rounded-lg px-3 py-2 text-xs leading-tight font-medium whitespace-normal",
                      row.live
                        ? "bg-surface-high text-primary"
                        : "bg-surface-low text-on-surface-variant"
                    )}
                  >
                    <row.source.icon className="size-4 shrink-0 text-primary" />
                    {row.source.label}
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        {rows.length === 0 && (
          <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
            <SearchX className="size-10 text-outline" />
            <p className="text-sm text-on-surface-variant">
              Không tìm thấy cuộc họp nào khớp với &ldquo;{query}&rdquo;.
            </p>
            <Button variant="tonal" onClick={() => setQuery("")}>
              Xóa từ khóa
            </Button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border/60 px-6 py-4 text-sm text-on-surface-variant">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p>
              Hiển thị{" "}
              <span className="font-semibold text-foreground">
                {rows.length > 0 ? `1 - ${rows.length}` : "0"}
              </span>{" "}
              trên tổng số{" "}
              <span className="font-semibold text-foreground">{MEETING_TOTAL}</span>{" "}
              cuộc họp
            </p>
            <span aria-hidden className="hidden h-4 w-px bg-border sm:block" />
            <div className="flex items-center gap-2">
              <span id="page-size-label">Số hàng mỗi trang:</span>
              <Select value={pageSize} onValueChange={setPageSize}>
                <SelectTrigger
                  size="sm"
                  aria-labelledby="page-size-label"
                  className="border-transparent bg-surface-low font-semibold text-foreground"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["10", "20", "50"].map((size) => (
                    <SelectItem key={size} value={size}>
                      {size}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <TablePagination pageCount={Math.ceil(MEETING_TOTAL / Number(pageSize))} />
        </div>
      </Card>
    </>
  )
}
