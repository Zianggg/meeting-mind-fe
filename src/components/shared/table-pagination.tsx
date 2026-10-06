"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
} from "@/components/ui/pagination"
import { notInMockup } from "@/lib/mockup"

/** Phân trang tĩnh: bản mockup chỉ có dữ liệu của trang đầu tiên. */
export function TablePagination({
  pageCount,
  className,
}: {
  pageCount: number
  className?: string
}) {
  const pages =
    pageCount <= 4 ? Array.from({ length: pageCount }, (_, i) => i + 1) : [1, 2, 3, null, pageCount]
  const otherPage = () => notInMockup("Bản mockup chỉ có dữ liệu trang đầu")

  return (
    <Pagination aria-label="Phân trang" className={cn("mx-0 w-auto", className)}>
      <PaginationContent className="gap-1">
        <PaginationItem>
          <Button variant="ghost" size="icon-sm" disabled aria-label="Trang trước">
            <ChevronLeft />
          </Button>
        </PaginationItem>
        {pages.map((page, index) =>
          page === null ? (
            <PaginationItem key={`gap-${index}`}>
              <PaginationEllipsis className="size-8 text-outline" />
            </PaginationItem>
          ) : (
            <PaginationItem key={page}>
              <Button
                variant={page === 1 ? "default" : "ghost"}
                size="icon"
                aria-current={page === 1 ? "page" : undefined}
                aria-label={`Trang ${page}`}
                className={cn("tabular-nums", page !== 1 && "text-on-surface-variant")}
                onClick={page === 1 ? undefined : otherPage}
              >
                {page}
              </Button>
            </PaginationItem>
          )
        )}
        <PaginationItem>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Trang sau"
            className="text-on-surface-variant"
            onClick={otherPage}
          >
            <ChevronRight />
          </Button>
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  )
}
