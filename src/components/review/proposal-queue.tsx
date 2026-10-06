"use client"

import { useState } from "react"
import {
  AlarmClock,
  Brain,
  Calendar,
  CircleCheck,
  CirclePlay,
  ListChecks,
  Pencil,
  Quote,
  Speech,
  Tag,
  Video,
} from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"

import { useReview } from "@/components/review/review-provider"
import { IconTile } from "@/components/shared/icon-tile"
import { UserAvatar } from "@/components/shared/user-avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { members } from "@/lib/data/members"
import { priorityMeta, type Proposal } from "@/lib/data/review"

export function ProposalQueue() {
  const { pending, showQuotes, setShowQuotes } = useReview()
  const [editing, setEditing] = useState<Proposal | null>(null)

  return (
    <section aria-labelledby="queue-heading" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2
          id="queue-heading"
          className="flex flex-wrap items-baseline gap-x-2.5 font-heading text-xl font-semibold tracking-tight"
        >
          <span aria-hidden className="size-2 -translate-y-0.5 rounded-full bg-destructive" />
          Hàng đợi đề xuất AI chờ phê duyệt
          <span className="font-sans text-sm font-normal text-on-surface-variant">
            ({pending.length} mục cần xử lý gấp từ các cuộc họp gần nhất)
          </span>
        </h2>
        <Button
          variant="link"
          size="sm"
          className="px-0 font-semibold"
          aria-pressed={!showQuotes}
          onClick={() => setShowQuotes(!showQuotes)}
        >
          <Speech data-icon="inline-start" />
          {showQuotes ? "Ẩn trích dẫn âm thanh" : "Hiện trích dẫn âm thanh"}
        </Button>
      </div>

      {pending.map((proposal) => (
        <ProposalCard
          key={proposal.id}
          proposal={proposal}
          showQuote={showQuotes}
          onEdit={() => setEditing(proposal)}
        />
      ))}

      {pending.length === 0 && (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-outline-variant bg-card/60 px-6 py-12 text-center">
          <CircleCheck className="size-10 text-success-strong" />
          <p className="font-heading font-semibold">Đã xử lý hết đề xuất AI</p>
          <p className="text-sm text-on-surface-variant">
            Các task đã duyệt nằm trong cột &ldquo;Cần làm&rdquo; của Task Board.
          </p>
        </div>
      )}

      <EditProposalDialog proposal={editing} onClose={() => setEditing(null)} />
    </section>
  )
}

function ProposalCard({
  proposal,
  showQuote,
  onEdit,
}: {
  proposal: Proposal
  showQuote: boolean
  onEdit: () => void
}) {
  const { approve, skip } = useReview()
  const meta = priorityMeta[proposal.priority]
  const DeadlineIcon = proposal.deadline.urgent ? AlarmClock : Calendar
  const replayLabel = proposal.quote.timestamp.slice(0, 5)

  return (
    <article className="relative overflow-hidden rounded-2xl bg-card p-5 shadow-card ring-1 ring-border/70 sm:p-6">
      <div
        aria-hidden
        className={cn("absolute inset-x-0 top-0 h-1 bg-linear-to-r", meta.accent)}
      />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 gap-4">
          <IconTile icon={proposal.icon} tone={meta.tile} size="lg" />
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={meta.badge} className="h-6 px-2.5 font-semibold">
                {meta.label}
              </Badge>
              <Badge variant="secondary" className="h-6 gap-1 px-2.5 font-semibold">
                <Brain />
                Độ tin cậy {proposal.confidence.toFixed(1)}%
              </Badge>
            </div>
            <p className="flex items-start gap-1.5 text-[13px] text-on-surface-variant">
              <Video className="mt-0.5 size-4 shrink-0 text-primary" />
              {proposal.source}
            </p>
            <h3 className="font-heading text-lg leading-snug font-semibold tracking-tight">
              {proposal.title}
            </h3>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-4 self-start rounded-xl bg-surface-low px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <UserAvatar person={proposal.assignee} size="md" />
            <div className="leading-tight">
              <p className="text-xs text-outline">Giao cho</p>
              <p className="font-heading text-sm font-semibold">{proposal.assignee.name}</p>
            </div>
          </div>
          <span aria-hidden className="h-8 w-px bg-border" />
          <p
            className={cn(
              "flex items-center gap-1.5 text-sm font-semibold",
              proposal.deadline.urgent ? "text-destructive" : "text-foreground"
            )}
          >
            <DeadlineIcon className="size-4.5" />
            Hạn: {proposal.deadline.label}
          </p>
        </div>
      </div>

      {showQuote && (
        <figure className="mt-5 flex flex-col gap-3 rounded-xl bg-surface-low p-4 sm:flex-row sm:items-center sm:p-5">
          <Quote aria-hidden className="size-4 shrink-0 self-start fill-primary text-primary" />
          <div className="min-w-0 flex-1 space-y-1">
            <figcaption className="flex flex-wrap items-baseline gap-x-2 text-sm">
              <span className="font-heading font-semibold">{proposal.quote.speaker}</span>
              <span className="font-mono text-xs text-outline">
                ({proposal.quote.role ? `${proposal.quote.role} ` : ""}@ {proposal.quote.timestamp})
              </span>
            </figcaption>
            <blockquote className="text-[15px] leading-relaxed text-on-surface-variant italic">
              &ldquo;{proposal.quote.text}&rdquo;
            </blockquote>
          </div>
          <Button
            variant="outline"
            size="lg"
            className="shrink-0 self-start rounded-lg border-transparent bg-card font-semibold text-primary shadow-sm hover:bg-card hover:text-primary sm:self-center"
            onClick={() =>
              toast.info(`Đang phát đoạn ${proposal.quote.timestamp}`, {
                description: `${proposal.quote.speaker} — ${proposal.source}`,
              })
            }
          >
            <CirclePlay data-icon="inline-start" />
            Nghe lại đoạn {replayLabel}
          </Button>
        </figure>
      )}

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 text-[13px] text-on-surface-variant">
          <Tag className="size-4 text-primary" />
          Gắn thẻ tự động:
          {proposal.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-md bg-surface-container px-2 py-0.5 text-xs font-bold text-foreground"
            >
              #{tag}
            </span>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <Button
            variant="ghost"
            size="lg"
            className="text-on-surface-variant"
            onClick={() => {
              const undo = skip(proposal.id)
              toast("Đã bỏ qua đề xuất", {
                description: proposal.title,
                action: { label: "Hoàn tác", onClick: undo },
              })
            }}
          >
            {proposal.skipLabel}
          </Button>
          <Button variant="secondary" size="lg" className="px-3.5" onClick={onEdit}>
            <Pencil data-icon="inline-start" />
            Chỉnh sửa
          </Button>
          <Button
            size="lg"
            className="px-3.5"
            onClick={() => {
              const task = approve(proposal.id)
              if (task)
                toast.success("Đã tạo task chính thức", {
                  description: `${task.code} · ${task.title} → cột “Cần làm”`,
                  icon: <ListChecks className="size-4" />,
                })
            }}
          >
            <CircleCheck data-icon="inline-start" />
            Chấp thuận & Tạo task
          </Button>
        </div>
      </div>
    </article>
  )
}

function EditProposalDialog({
  proposal,
  onClose,
}: {
  proposal: Proposal | null
  onClose: () => void
}) {
  const { update } = useReview()

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!proposal) return
    const form = new FormData(event.currentTarget)
    const title = String(form.get("title") ?? "").trim() || proposal.title
    const assigneeEmail = String(form.get("assignee") ?? "")
    const assignee =
      members.find((member) => member.email === assigneeEmail)?.person ?? proposal.assignee
    const deadline = String(form.get("deadline") ?? "").trim()

    update(proposal.id, {
      title,
      assignee,
      deadline: deadline ? { label: deadline, urgent: false } : proposal.deadline,
    })
    toast.success("Đã cập nhật đề xuất", { description: title })
    onClose()
  }

  return (
    <Dialog open={proposal !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="gap-5 p-6 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">Chỉnh sửa đề xuất trước khi duyệt</DialogTitle>
          <DialogDescription>
            Đề xuất vẫn ở trạng thái chờ duyệt cho tới khi bạn bấm &ldquo;Chấp
            thuận & Tạo task&rdquo;.
          </DialogDescription>
        </DialogHeader>
        {proposal && (
          <form id="edit-proposal-form" noValidate onSubmit={handleSubmit}>
            <FieldGroup className="gap-4">
              <Field>
                <FieldLabel htmlFor="proposal-title">Tên task</FieldLabel>
                <Input
                  id="proposal-title"
                  name="title"
                  className="h-10"
                  defaultValue={proposal.title}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="proposal-assignee">Người thực hiện</FieldLabel>
                  <Select
                    name="assignee"
                    defaultValue={
                      members.find((member) => member.person.id === proposal.assignee.id)?.email ??
                      "current"
                    }
                  >
                    <SelectTrigger id="proposal-assignee" className="h-10 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {!members.some((member) => member.person.id === proposal.assignee.id) && (
                        <SelectItem value="current">{proposal.assignee.name}</SelectItem>
                      )}
                      {members.map((member) => (
                        <SelectItem key={member.email} value={member.email}>
                          {member.person.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel htmlFor="proposal-deadline">Hạn</FieldLabel>
                  <Input
                    id="proposal-deadline"
                    name="deadline"
                    className="h-10"
                    defaultValue={proposal.deadline.label}
                  />
                </Field>
              </div>
              <FieldDescription>
                Nguồn: {proposal.quote.speaker} @ {proposal.quote.timestamp} — câu
                gốc được giữ nguyên để đối chiếu.
              </FieldDescription>
            </FieldGroup>
          </form>
        )}
        <DialogFooter className="-mx-6 -mb-6 px-6">
          <DialogClose asChild>
            <Button variant="outline" size="lg">
              Hủy
            </Button>
          </DialogClose>
          <Button type="submit" form="edit-proposal-form" size="lg">
            Lưu thay đổi
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
