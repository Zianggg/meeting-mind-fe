"use client"

import { CircleAlert, FileText } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"

import { useVisibleNotes } from "@/components/meeting/notes-tab"
import { useUi } from "@/components/providers/ui-store"
import { useWorkspace } from "@/components/providers/workspace-store"
import { EmptyState } from "@/components/shared/empty-state"
import { AiMark, SourceStamp } from "@/components/shared/labels"
import { Panel, PanelHeader } from "@/components/shared/panel"
import { Button } from "@/components/ui/button"
import { ME, getPerson } from "@/lib/data/people"
import type { LiveMinutes } from "@/lib/api/adapters"
import type { Meeting, MinutesStatus } from "@/lib/data/types"

export const minutesStatusLabel: Record<MinutesStatus, string> = {
  draft: "Nháp",
  pending_approval: "Chờ duyệt",
  approved: "Đã duyệt",
}

const steps: { key: MinutesStatus; label: string }[] = [
  { key: "draft", label: "Bản nháp" },
  { key: "pending_approval", label: "Chờ duyệt" },
  { key: "approved", label: "Đã duyệt" },
]

const h3 = "mt-5.5 mb-2 flex items-center gap-2 text-[14.5px] font-bold"
const p = "leading-7"
const ul = "my-1.5 list-disc pl-5 leading-7"

export function MinutesTab({ meeting }: { meeting: Meeting }) {
  const { access, setMinutesStatus, minutes } = useWorkspace()
  const live = minutes[meeting.id]
  const { openDialog } = useUi()
  const status = meeting.minutesStatus

  if (!status) {
    return (
      <Panel>
        <EmptyState icon={FileText} title="Biên bản sẽ được tạo sau khi xử lý xong bản ghi" />
      </Panel>
    )
  }

  const index = steps.findIndex((s) => s.key === status)
  const canApprove = access.canApproveMinutes(meeting)
  const canEdit = access.canEditTranscript(meeting)
  const change = (next: MinutesStatus, message: string) => {
    setMinutesStatus(meeting.id, next)
    toast(message)
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <ol className="flex flex-wrap items-center gap-1.5 text-[12.5px] font-semibold">
          {steps.map((s, i) => (
            <li
              key={s.key}
              className={cn(
                "rounded-full bg-muted px-3 py-1.25 text-faint",
                i < index && "bg-ok-soft text-ok",
                i === index && "bg-primary-soft text-primary-text ring-1 ring-primary-pastel ring-inset"
              )}
            >
              {i < index && "✓ "}
              {s.label}
            </li>
          ))}
        </ol>
        <div className="ml-auto flex flex-wrap gap-2">
          {status === "draft" && canEdit && !canApprove && (
            <Button onClick={() => change("pending_approval", "Đã gửi duyệt")}>Gửi duyệt</Button>
          )}
          {status !== "approved" && canApprove && (
            <>
              <Button variant="destructive" onClick={() => openDialog({ kind: "reject-minutes", meetingId: meeting.id })}>
                Không duyệt
              </Button>
              <Button onClick={() => change("approved", "Biên bản đã duyệt · chuyển sang Đã hoàn tất")}>Duyệt biên bản</Button>
            </>
          )}
          {status === "approved" && (
            <>
              {canApprove && (
                <Button variant="outline" onClick={() => change("draft", "Đã mở phiên bản nháp mới từ bản đã duyệt")}>
                  Mở bản nháp mới
                </Button>
              )}
              {canApprove && (
                <Button variant="soft" onClick={() => openDialog({ kind: "share", meetingId: meeting.id })}>
                  Chia sẻ biên bản
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {live?.rejected && (
        <div role="status" className="mb-4 flex gap-2.5 rounded-xl border border-bad/30 bg-bad-soft px-4 py-3 text-[13.5px]">
          <CircleAlert className="mt-0.5 size-4.5 shrink-0 text-bad" />
          <p>
            <span className="font-semibold text-bad">
              Không duyệt{live.rejected.by ? ` · ${getPerson(live.rejected.by).fullName}` : ""}
            </span>
            {" · "}
            {new Date(live.rejected.at).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })}
            <br />
            {live.rejected.reason}
          </p>
        </div>
      )}

      <div className="grid items-start gap-4.5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <Panel>
          <article className="max-w-190 px-4.5 py-4 text-[14px]">
            <div className="flex flex-wrap gap-3.5 text-[12.5px] text-muted-foreground">
              <AiMark />
              <span className="font-bold text-primary-text">▍Người sửa</span>
              <span>Biên bản đã duyệt không sửa trực tiếp — mở bản nháp mới để thay đổi.</span>
            </div>
            {live ? <BackendMinutes minutes={live} /> : <p className="mt-4 text-muted-foreground">Đang tải biên bản…</p>}
            <AllowedNotes meetingId={meeting.id} />
          </article>
        </Panel>
        <Panel>
          <PanelHeader title="Phiên bản" />
          {live ? (
            <ul className="divide-y text-[13px]">
              <li className="flex items-center gap-2.5 px-4.5 py-3">
                <span className="size-2.5 rounded-full bg-primary shadow-[0_0_0_4px_var(--primary-soft)]" />
                <b className="flex-1">
                  v{live.versionNo} · {steps[index].label}
                </b>
              </li>
              {live.versionNo > 1 && (
                <li className="px-4.5 py-3 text-muted-foreground">
                  Còn {live.versionNo - 1} phiên bản trước, chưa xem được từ giao diện.
                </li>
              )}
            </ul>
          ) : (
            <p className="px-4.5 py-3 text-[13px] text-muted-foreground">Đang tải…</p>
          )}
        </Panel>
      </div>
    </>
  )
}

/** Ghi chú cá nhân mà chủ sở hữu đã cho phép đưa vào biên bản. */
function AllowedNotes({ meetingId }: { meetingId: string }) {
  const allowed = useVisibleNotes(meetingId).filter((n) => n.visibility === "private" && n.allowInMinutes)
  if (!allowed.length) return null
  return (
    <>
      <h3 className={h3}>Ghi chú bổ sung</h3>
      <ul className={ul}>
        {allowed.map((n) => (
          <li key={n.id} className="border-l-3 border-primary-pastel pl-2.5">
            {n.body} <span className="text-xs font-bold text-primary-text">{n.authorId === ME ? "Ghi chú của bạn" : getPerson(n.authorId).name}</span>{" "}
            <SourceStamp>{n.at}</SourceStamp>
          </li>
        ))}
      </ul>
    </>
  )
}

/** Biên bản AI sinh ra, lấy từ phiên bản hiện tại của backend. */
function BackendMinutes({ minutes }: { minutes: LiveMinutes }) {
  return (
    <>
      <h3 className={h3}>
        Tóm tắt <AiMark />
      </h3>
      <p className={p}>{minutes.summary || "AI chưa tóm tắt được nội dung."}</p>
      <h3 className={h3}>
        Quyết định <AiMark />
      </h3>
      <ul className={ul}>
        {minutes.decisions.length ? minutes.decisions.map((d) => <li key={d}>{d}</li>) : <li>Không có</li>}
      </ul>
      <h3 className={h3}>
        Vấn đề còn mở <AiMark />
      </h3>
      <ul className={ul}>
        {minutes.openIssues.length ? minutes.openIssues.map((o) => <li key={o}>{o}</li>) : <li>Không có</li>}
      </ul>
      <p className="mt-4 text-[12.5px] text-muted-foreground">Phiên bản {minutes.versionNo}</p>
    </>
  )
}
