"use client"

import { useState } from "react"
import { ArrowLeftRight, ChevronDown, Columns3, Plus, SquareKanban } from "lucide-react"
import { toast } from "sonner"

import { useReview } from "@/components/review/review-provider"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { members } from "@/lib/data/members"

const UNASSIGNED = "unassigned"

export function ReviewActions() {
  const { tasks } = useReview()
  const approved = tasks.filter((task) => task.code.startsWith("AI-")).length

  function exportTo(tool: string) {
    if (approved === 0) {
      toast.info(`Chưa có task mới để đồng bộ sang ${tool}`, {
        description: "Chỉ task đã được duyệt mới vào hàng đợi đồng bộ.",
      })
      return
    }
    toast.success(`Đã đưa ${approved} task vào hàng đợi đồng bộ ${tool}`, {
      description: "Thử lại không tạo bản trùng — trạng thái hiển thị trên từng task.",
    })
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="tonal"
            size="xl"
            className="rounded-xl bg-surface-low text-foreground hover:bg-surface-container"
          >
            <ArrowLeftRight data-icon="inline-start" className="text-primary" />
            Xuất sang Jira/Trello
            <ChevronDown data-icon="inline-end" className="text-outline" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64 p-1.5">
          <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
            Đồng bộ một chiều các task đã duyệt
          </DropdownMenuLabel>
          <DropdownMenuItem className="gap-2.5 py-2" onSelect={() => exportTo("Jira")}>
            <SquareKanban className="text-primary" />
            Jira · MeetingMind Core (MMC)
          </DropdownMenuItem>
          <DropdownMenuItem className="gap-2.5 py-2" onSelect={() => exportTo("Trello")}>
            <Columns3 className="text-primary" />
            Trello · Sprint 23 Board
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AddTaskDialog />
    </>
  )
}

export function AddTaskDialog({ trigger }: { trigger?: React.ReactNode }) {
  const { addTask } = useReview()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const title = String(form.get("title") ?? "").trim()
    if (!title) {
      setError("Vui lòng nhập tên task.")
      return
    }
    const assigneeEmail = String(form.get("assignee") ?? UNASSIGNED)
    const task = addTask({
      title,
      tag: String(form.get("tag") ?? "").trim(),
      assignee: members.find((member) => member.email === assigneeEmail)?.person,
      deadline: String(form.get("deadline") ?? "").trim() || undefined,
    })
    setError(null)
    setOpen(false)
    toast.success("Đã thêm task vào cột Cần làm", {
      description: `${task.code} · ${task.title}`,
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setError(null)
      }}
    >
      <DialogTrigger asChild>
        {trigger ?? (
          <Button
            variant="tonal"
            size="xl"
            className="rounded-xl bg-surface-low text-foreground hover:bg-surface-container"
          >
            <Plus data-icon="inline-start" className="text-primary" />
            Thêm task thủ công
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="gap-5 p-6 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">Thêm task thủ công</DialogTitle>
          <DialogDescription>
            Task tạo tay không có trích dẫn cuộc họp; có thể để trống người thực
            hiện và hạn.
          </DialogDescription>
        </DialogHeader>
        <form id="add-task-form" noValidate onSubmit={handleSubmit}>
          <FieldGroup className="gap-4">
            <Field data-invalid={!!error}>
              <FieldLabel htmlFor="task-title">Tên task</FieldLabel>
              <Input
                id="task-title"
                name="title"
                className="h-10"
                placeholder="Ví dụ: Chuẩn bị checklist go-live SAML SSO"
                aria-invalid={!!error}
                autoFocus
              />
              <FieldError>{error}</FieldError>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="task-tag">Nhãn</FieldLabel>
                <Input id="task-tag" name="tag" className="h-10" placeholder="Security" />
              </Field>
              <Field>
                <FieldLabel htmlFor="task-deadline">Hạn</FieldLabel>
                <Input
                  id="task-deadline"
                  name="deadline"
                  className="h-10"
                  placeholder="dd/mm"
                />
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="task-assignee">Người thực hiện</FieldLabel>
              <Select name="assignee" defaultValue={UNASSIGNED}>
                <SelectTrigger id="task-assignee" className="h-10 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={UNASSIGNED}>Chưa giao</SelectItem>
                  {members
                    .filter((member) => member.status === "active")
                    .map((member) => (
                      <SelectItem key={member.email} value={member.email}>
                        {member.person.name} · {member.title}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </Field>
          </FieldGroup>
        </form>
        <DialogFooter className="-mx-6 -mb-6 px-6">
          <DialogClose asChild>
            <Button variant="outline" size="lg">
              Hủy
            </Button>
          </DialogClose>
          <Button type="submit" form="add-task-form" size="lg">
            Thêm task
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
