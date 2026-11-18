"use client"

import { useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { cn } from "cn"

import { ClarificationAnswer } from "@/components/overlays/clarification-dialogs"
import { useUi } from "@/components/providers/ui-store"
import { useWorkspace } from "@/components/providers/workspace-store"
import { AiMark, SourceStamp } from "@/components/shared/labels"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { TODAY } from "@/lib/data/meetings"
import { getPerson } from "@/lib/data/people"
import { getProject } from "@/lib/data/projects"
import { confidenceLabel, reviewStatusMeta } from "@/lib/data/tasks"
import type { ReviewItem, ReviewStatus } from "@/lib/data/types"
import { longDate } from "@/lib/format"

const doneToast: Partial<Record<ReviewStatus, string>> = {
  approved: "Đã duyệt · task vào cột Todo",
  merged: "Đã gộp task trùng",
  rejected: "Đã loại task",
  needs_clarification: "Đã yêu cầu làm rõ",
}

/**
 * Nút Duyệt. Đề xuất còn thiếu người thực hiện hoặc deadline thì nút mờ, không bấm
 * được; di chuột (hoặc focus bằng bàn phím) vào thì hiện việc cần điền.
 */
function ApproveButton({ lacking, onApprove, children }: { lacking: string; onApprove: () => void; children: React.ReactNode }) {
  if (!lacking)
    return (
      <Button variant="ok" size="sm" onClick={onApprove}>
        {children}
      </Button>
    )
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* Nút bị tắt không nhận sự kiện chuột, nên chú thích gắn vào lớp bọc ngoài. */}
        <span tabIndex={0} className="inline-flex cursor-not-allowed rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Button variant="ok" size="sm" disabled className="pointer-events-none">
            {children}
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs leading-relaxed">
        Cần điền đủ {lacking} mới duyệt được. Bấm Sửa để bổ sung, hoặc Yêu cầu làm rõ nếu chưa biết.
      </TooltipContent>
    </Tooltip>
  )
}

function Empty() {
  return <span className="text-warn">Để trống</span>
}

/**
 * Một đề xuất AI đặt cạnh câu nguồn (§6.9). Chỉ PM/Admin của project duyệt được;
 * trường thiếu giữ trống và được đánh dấu, không tự điền.
 */
export function ReviewCard({ review }: { review: ReviewItem }) {
  const { access, meetings, clarifications, setReviewStatus, patchReview } = useWorkspace()
  const { openDialog } = useUi()
  const meeting = meetings.find((m) => m.id === review.meetingId)
  const canAct = !!meeting && access.canReviewMeeting(meeting) && review.status === "pending"
  const [editing, setEditing] = useState(false)
  const [assignee, setAssignee] = useState(review.assigneeId ?? "")
  const [deadline, setDeadline] = useState(review.deadline ?? "")
  const [approver, setApprover] = useState(review.approverId ?? "")
  const members = getProject(meeting?.projectId ?? null)?.members ?? []
  const meta = reviewStatusMeta[review.status]
  // Hỏi–đáp làm rõ của đề xuất này, cũ trước mới sau.
  const threads = clarifications
    .filter((c) => c.reviewId === review.id)
    .sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""))
  const waiting = threads.some((c) => c.status === "pending")
  const answered = !waiting && threads.length > 0

  // Task chỉ được duyệt khi đã rõ ai làm và hạn khi nào (backend cũng chặn).
  const lacking = [!review.assigneeId && "người thực hiện", !review.deadline && "deadline"].filter(Boolean).join(" và ")

  const act = (status: ReviewStatus) => {
    if (status === "approved" && lacking) {
      setEditing(true)
      return toast.warning(`Chưa duyệt được: thiếu ${lacking}`, {
        description: "Chọn đủ người thực hiện và deadline rồi bấm Lưu, sau đó Duyệt. Chưa rõ thì gửi Yêu cầu làm rõ.",
      })
    }
    // AI có thể hiểu nhầm hạn thành ngày đã qua: sửa lại trước khi duyệt thành task.
    if (status === "approved" && review.deadline && review.deadline < TODAY)
      return toast.error("Deadline của đề xuất đã qua", { description: "Bấm Sửa để chọn hạn từ hôm nay trở đi." })
    setReviewStatus(review.id, status)
    toast(doneToast[status])
  }

  const saveEdit = () => {
    if (deadline && deadline !== review.deadline && deadline < TODAY) return toast.error("Deadline phải từ hôm nay trở đi")
    const stillMissing = !assignee ? "Thiếu người thực hiện" : !deadline ? "Thiếu deadline" : undefined
    patchReview(review.id, {
      assigneeId: assignee || null,
      deadline: deadline || null,
      approverId: approver || null,
      missing: stillMissing,
    })
    setEditing(false)
    toast("Đã cập nhật đề xuất")
  }

  return (
    <div className={cn("grid border-t first:border-t-0 md:grid-cols-2", review.status !== "pending" && "opacity-55")}>
      <div className="px-4.5 py-4">
        <div className="flex flex-wrap items-center gap-2">
          {review.status === "pending" && threads.length ? (
            <Badge variant={waiting ? "warn" : "info"}>{waiting ? "Chờ phản hồi" : "Đã phản hồi"}</Badge>
          ) : (
            <Badge variant={meta.tone}>{meta.label}</Badge>
          )}
          {review.missing && <Badge variant="warn">{review.missing}</Badge>}
          {review.possibleDuplicate && <Badge variant="info">Có thể trùng</Badge>}
          <Badge>Tin cậy: {confidenceLabel[review.confidence]}</Badge>
        </div>
        <b className="mt-2.5 block text-[15px] font-semibold">{review.title}</b>
        <dl className="my-3 grid grid-cols-[120px_1fr] gap-x-3 gap-y-1.75 text-[13px]">
          <dt className="text-muted-foreground">Người đề xuất</dt>
          <dd className="font-medium">{getPerson(review.proposerId).name}</dd>
          <dt className="text-muted-foreground">Người thực hiện</dt>
          <dd className="font-medium text-ai">
            {editing ? (
              <NativeSelect className="w-full" value={assignee} onChange={(e) => setAssignee(e.target.value)} aria-label="Người thực hiện">
                <option value="">Để trống</option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {getPerson(m.userId).name}
                  </option>
                ))}
              </NativeSelect>
            ) : review.assigneeId ? (
              getPerson(review.assigneeId).name
            ) : (
              <Empty />
            )}
          </dd>
          <dt className="text-muted-foreground">Deadline</dt>
          <dd className="font-medium text-ai">
            {editing ? (
              <Input type="date" min={TODAY} value={deadline} onChange={(e) => setDeadline(e.target.value)} aria-label="Deadline" />
            ) : review.deadline ? (
              <>
                {longDate(review.deadline)}
                {review.deadlineRawText && <span className="text-muted-foreground"> · “{review.deadlineRawText}”</span>}
              </>
            ) : review.deadlineRawText ? (
              <span className="text-warn">“{review.deadlineRawText}” · cần làm rõ</span>
            ) : (
              <Empty />
            )}
          </dd>
          <dt className="text-muted-foreground">Người duyệt</dt>
          <dd className="font-medium">
            {editing ? (
              <NativeSelect className="w-full" value={approver} onChange={(e) => setApprover(e.target.value)} aria-label="Người duyệt">
                <option value="">Người bấm Duyệt</option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {getPerson(m.userId).name}
                    {m.role === "PM" ? " · PM" : ""}
                  </option>
                ))}
              </NativeSelect>
            ) : review.approverId ? (
              getPerson(review.approverId).name
            ) : (
              <Empty />
            )}
          </dd>
        </dl>
        {threads.map((c, i) => (
          <div key={c.id} className="mb-3 flex flex-col gap-2 rounded-xl border px-3.5 py-3 text-[13px]">
            <div className="flex flex-wrap items-center gap-2">
              <b>Yêu cầu làm rõ {i + 1}</b>
              <Badge variant={c.status === "pending" ? "warn" : "ok"}>{c.status === "pending" ? "Chờ phản hồi" : "Đã phản hồi"}</Badge>
              <span className="text-muted-foreground">
                {getPerson(c.askedById).name} hỏi {getPerson(c.recipientId).name}
              </span>
            </div>
            <p className="w-fit rounded-lg bg-muted px-3 py-2">{c.question}</p>
            {c.status === "answered" && (
              <div className="rounded-lg bg-ok-soft px-3 py-2 text-ok">
                <b>{getPerson(c.recipientId).name} phản hồi:</b>
                <ClarificationAnswer c={c} />
              </div>
            )}
          </div>
        ))}
        {canAct && (
          <div className="flex flex-wrap gap-1.5">
            {editing ? (
              <>
                <Button size="sm" onClick={saveEdit}>
                  Lưu
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
                  Hủy
                </Button>
              </>
            ) : (
              <>
                {review.possibleDuplicate ? (
                  <Button variant="ok" size="sm" onClick={() => act("merged")}>
                    Gộp
                  </Button>
                ) : (
                  <ApproveButton lacking={lacking} onApprove={() => act("approved")}>
                    {answered ? "✓ Duyệt sau phản hồi" : "✓ Duyệt"}
                  </ApproveButton>
                )}
                <Button variant="soft" size="sm" onClick={() => setEditing(true)}>
                  Sửa
                </Button>
                <Button variant="soft" size="sm" onClick={() => openDialog({ kind: "clarify", reviewId: review.id })}>
                  Yêu cầu làm rõ
                </Button>
                <Button variant="destructive" size="sm" onClick={() => act("rejected")}>
                  Loại
                </Button>
              </>
            )}
          </div>
        )}
      </div>
      <div className="flex flex-col items-start gap-2 bg-muted px-4.5 py-4">
        <AiMark>Nguồn</AiMark>
        <blockquote className="rounded-r-[10px] border-l-3 border-primary-pastel bg-card px-3 py-1.5 text-[13.5px]">
          “{review.source.quote}”
        </blockquote>
        <Link href={`/meetings/${review.meetingId}?tab=transcript`}>
          <SourceStamp>
            ▶ {getPerson(review.source.speaker).name} · {review.source.at}
          </SourceStamp>
        </Link>
      </div>
    </div>
  )
}
