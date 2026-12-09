"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { cn } from "cn"

import { useWorkspace } from "@/components/providers/workspace-store"
import { DateCell, PhaseBadge, ProjectTag } from "@/components/shared/labels"
import { PageHeader, Toolbar } from "@/components/shared/page-header"
import { Panel } from "@/components/shared/panel"
import { AvatarStack } from "@/components/shared/person"
import { PERSONAL, ProjectPicker, inSelection } from "@/components/shared/project-picker"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useViews } from "@/hooks/use-views"
import { TODAY, processingSteps, sourceLabel, isPastDue } from "@/lib/data/meetings"
import type { Meeting, SourceType } from "@/lib/data/types"
import { addDays } from "@/lib/format"
import { matchesSearch } from "@/lib/text"

export type MeetingsView = "all" | "upcoming" | "pending" | "completed" | "personal" | "processing"

const titles: Record<MeetingsView, string> = {
  all: "Tất cả cuộc họp",
  upcoming: "Lịch họp sắp tới",
  pending: "Chờ duyệt biên bản",
  completed: "Đã hoàn tất",
  personal: "Ghi âm cá nhân",
  processing: "Đang xử lý",
}

const PAGE_SIZE = 10

const byStart = (a: Meeting, b: Meeting) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)

function matchesView(m: Meeting, view: MeetingsView, status: string) {
  const key = view === "all" ? status : view
  switch (key) {
    case "upcoming":
      return m.phase === "scheduled" || m.phase === "bot_scheduled"
    case "pending":
      return m.phase === "pending_review" || m.phase === "draft" || m.phase === "awaiting_minutes"
    case "completed":
      return m.phase === "completed"
    case "personal":
      return m.projectId === null
    case "processing":
      return m.phase === "processing" || m.phase === "failed"
    default:
      return true
  }
}

/** "YYYY-MM" của tháng hiện tại (0) hoặc lệch đi `offset` tháng. */
function monthOf(offset: number) {
  const d = new Date(Date.UTC(Number(TODAY.slice(0, 4)), Number(TODAY.slice(5, 7)) - 1 + offset, 1))
  return d.toISOString().slice(0, 7)
}

const monthLabel = (ym: string) => `Tháng ${Number(ym.slice(5, 7))}/${ym.slice(0, 4)}`

function matchesTime(m: Meeting, time: string) {
  switch (time) {
    case "today":
      return m.date === TODAY
    case "next7":
      return m.date >= TODAY && m.date <= addDays(TODAY, 7)
    case "last7":
      return m.date <= TODAY && m.date >= addDays(TODAY, -7)
    case "thisMonth":
      return m.date.startsWith(monthOf(0))
    case "lastMonth":
      return m.date.startsWith(monthOf(-1))
    default:
      return true
  }
}

export function MeetingsList({ view }: { view: MeetingsView }) {
  const router = useRouter()
  const { access } = useWorkspace()
  const { meetings } = useViews()
  const [query, setQuery] = useState("")
  const [selected, setSelected] = useState<string[]>([])
  const [mode, setMode] = useState<SourceType | "">("")
  const [time, setTime] = useState("")
  const [status, setStatus] = useState("")
  const [page, setPage] = useState(1)

  const resetPage = <T,>(set: (v: T) => void) => (v: T) => {
    set(v)
    setPage(1)
  }

  let rows = meetings.filter(
    (m) =>
      matchesView(m, view, status) &&
      inSelection(selected, m.projectId) &&
      matchesSearch(query, m.title) &&
      (!mode || m.sourceType === mode) &&
      matchesTime(m, time)
  )
  // Sắp tới: gần nhất trước; cuộc họp đã quá giờ (chưa ai ghi) dồn xuống cuối.
  if (view === "upcoming" || status === "upcoming")
    rows = [...rows].sort((a, b) => Number(isPastDue(a)) - Number(isPastDue(b)) || byStart(a, b))

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const current = Math.min(page, pages)
  const shown = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
  const pickerOptions = [...access.visibleProjectIds, ...(view === "all" || view === "personal" ? [PERSONAL] : [])]
  const open = (m: Meeting) => router.push(`/meetings/${m.id}`)

  return (
    <>
      <PageHeader
        title={titles[view]}
        actions={
          access.canReview &&
          view !== "personal" && (
            <Button variant="soft" onClick={() => toast.success("Đã import 3 cuộc họp từ Google Calendar")}>
              Import từ lịch
            </Button>
          )
        }
      />
      <Toolbar>
        <Input
          className="h-9 max-w-65"
          value={query}
          onChange={(e) => resetPage(setQuery)(e.target.value)}
          placeholder="Tìm theo tên cuộc họp…"
          aria-label="Tìm cuộc họp"
        />
        {view !== "personal" && <ProjectPicker options={pickerOptions} value={selected} onChange={resetPage(setSelected)} />}
        <NativeSelect value={mode} onChange={(e) => resetPage(setMode)(e.target.value as SourceType | "")} aria-label="Hình thức">
          <option value="">Mọi hình thức</option>
          {(Object.keys(sourceLabel) as SourceType[]).map((s) => (
            <option key={s} value={s}>
              {sourceLabel[s]}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect value={time} onChange={(e) => resetPage(setTime)(e.target.value)} aria-label="Thời gian">
          <option value="">Mọi thời gian</option>
          <option value="today">Hôm nay</option>
          <option value="next7">7 ngày tới</option>
          <option value="last7">7 ngày qua</option>
          <option value="thisMonth">{monthLabel(monthOf(0))}</option>
          <option value="lastMonth">{monthLabel(monthOf(-1))}</option>
        </NativeSelect>
        {view === "all" && (
          <NativeSelect value={status} onChange={(e) => resetPage(setStatus)(e.target.value)} aria-label="Trạng thái">
            <option value="">Mọi trạng thái</option>
            <option value="upcoming">Sắp tới</option>
            <option value="processing">Đang xử lý / lỗi</option>
            <option value="pending">Chờ duyệt</option>
            <option value="completed">Đã hoàn tất</option>
          </NativeSelect>
        )}
      </Toolbar>

      <Panel>
        {view === "processing" ? (
          <ProcessingTable rows={shown} onOpen={open} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cuộc họp</TableHead>
                <TableHead>Thời gian</TableHead>
                <TableHead>Dự án</TableHead>
                <TableHead>Hình thức</TableHead>
                <TableHead>Người tham dự</TableHead>
                <TableHead>Trạng thái</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((m) => (
                <TableRow
                  key={m.id}
                  className="cursor-pointer"
                  tabIndex={0}
                  onClick={() => open(m)}
                  onKeyDown={(e) => e.key === "Enter" && open(m)}
                >
                  <TableCell className="min-w-50 font-semibold whitespace-normal">{m.title}</TableCell>
                  <TableCell>
                    <DateCell meeting={m} />
                  </TableCell>
                  <TableCell>
                    <ProjectTag projectId={m.projectId} />
                  </TableCell>
                  <TableCell>{sourceLabel[m.sourceType]}</TableCell>
                  <TableCell>
                    <AvatarStack ids={m.participants.map((p) => p.userId)} />
                  </TableCell>
                  <TableCell>
                    <PhaseBadge phase={m.phase} meeting={m} />
                  </TableCell>
                </TableRow>
              ))}
              {shown.length === 0 && <EmptyRow cols={6} />}
            </TableBody>
          </Table>
        )}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t px-4 py-3 text-[13px] text-muted-foreground">
          <span>
            {rows.length ? `${(current - 1) * PAGE_SIZE + 1}–${Math.min(current * PAGE_SIZE, rows.length)}` : 0} / {rows.length} cuộc họp
          </span>
          <Button variant="outline" size="sm" disabled={current <= 1} onClick={() => setPage(current - 1)}>
            ‹ Trước
          </Button>
          <span className="font-mono">
            {current}/{pages}
          </span>
          <Button variant="outline" size="sm" disabled={current >= pages} onClick={() => setPage(current + 1)}>
            Sau ›
          </Button>
        </div>
      </Panel>
    </>
  )
}

function EmptyRow({ cols }: { cols: number }) {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={cols} className="py-8 text-center text-muted-foreground">
        Không có cuộc họp phù hợp
      </TableCell>
    </TableRow>
  )
}

/** Ba vạch tiến trình tải lên · phiên âm · phân tích. */
export function ProcessingSteps({ meeting }: { meeting: Meeting }) {
  const p = meeting.processing
  return (
    <div className="flex items-center gap-1" aria-label="Tiến trình xử lý">
      {[0, 1, 2].map((i) => {
        const state =
          meeting.phase === "failed" ? (i === 0 ? "x" : "") : !p ? "d" : i < p.step ? "d" : i === p.step ? "n" : ""
        return (
          <span
            key={i}
            className={cn("h-1.5 w-8.5 rounded-[3px] bg-border", state === "d" && "bg-ok", state === "x" && "bg-bad")}
            style={state === "n" ? { background: `linear-gradient(90deg, var(--primary) ${p!.pct}%, var(--border) ${p!.pct}%)` } : undefined}
          />
        )
      })}
    </div>
  )
}

function ProcessingTable({ rows, onOpen }: { rows: Meeting[]; onOpen: (m: Meeting) => void }) {
  const { retryProcessing } = useWorkspace()
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Cuộc họp</TableHead>
          <TableHead>Thời gian</TableHead>
          <TableHead>Dự án</TableHead>
          <TableHead>Nguồn</TableHead>
          <TableHead>Tải lên · STT · Phân tích</TableHead>
          <TableHead>Trạng thái</TableHead>
          <TableHead />
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((m) => (
          <TableRow key={m.id} className="cursor-pointer" onClick={() => onOpen(m)}>
            <TableCell className="min-w-50 font-semibold whitespace-normal">{m.title}</TableCell>
            <TableCell>
              <DateCell meeting={m} />
            </TableCell>
            <TableCell>
              <ProjectTag projectId={m.projectId} />
            </TableCell>
            <TableCell>{m.processing?.source ?? sourceLabel[m.sourceType]}</TableCell>
            <TableCell>
              <ProcessingSteps meeting={m} />
            </TableCell>
            <TableCell>
              {m.phase === "failed" ? (
                <Badge variant="bad">{m.error}</Badge>
              ) : (
                <Badge variant="ai">
                  {m.processing?.label ?? `${processingSteps[m.processing?.step ?? 0]} ${m.processing?.pct ?? 0}%`}
                </Badge>
              )}
            </TableCell>
            <TableCell onClick={(e) => e.stopPropagation()}>
              {/* Danh sách chỉ báo lỗi của bản ghi mình (PM: mọi bản): chạy lại bằng tệp đã lưu. */}
              {m.phase === "failed" && (
                <Button variant="soft" size="sm" onClick={() => retryProcessing(m.id)}>
                  Thử lại
                </Button>
              )}
            </TableCell>
          </TableRow>
        ))}
        {rows.length === 0 && <EmptyRow cols={7} />}
      </TableBody>
    </Table>
  )
}
