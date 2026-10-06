"use client"

import { useState } from "react"
import { Mail, UserPlus } from "lucide-react"
import { toast } from "sonner"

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
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function InviteMemberDialog() {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get("email") ?? "").trim()

    if (!EMAIL_PATTERN.test(email)) {
      setError("Email chưa đúng định dạng.")
      return
    }

    setError(null)
    setOpen(false)
    toast.success("Đã gửi lời mời", {
      description: `${email} · hạn nhận lời mời 48 giờ`,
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
        <Button size="xl" className="rounded-xl">
          <UserPlus data-icon="inline-start" />
          Mời thành viên mới
        </Button>
      </DialogTrigger>
      <DialogContent className="gap-5 p-6 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">
            Mời thành viên vào workspace
          </DialogTitle>
          <DialogDescription>
            Người được mời chỉ có quyền sau khi chấp nhận lời mời.
          </DialogDescription>
        </DialogHeader>
        <form id="invite-form" noValidate onSubmit={handleSubmit}>
          <FieldGroup className="gap-4">
            <Field data-invalid={!!error}>
              <FieldLabel htmlFor="invite-email">Email</FieldLabel>
              <InputGroup className="h-10">
                <InputGroupAddon>
                  <Mail />
                </InputGroupAddon>
                <InputGroupInput
                  id="invite-email"
                  name="email"
                  type="email"
                  placeholder="ten.ho@company.com"
                  aria-invalid={!!error}
                  autoFocus
                />
              </InputGroup>
              <FieldError>{error}</FieldError>
            </Field>
            <Field>
              <FieldLabel htmlFor="invite-role">Quyền workspace</FieldLabel>
              <Select name="role" defaultValue="member">
                <SelectTrigger id="invite-role" className="h-10 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="member">Member</SelectItem>
                  <SelectItem value="viewer">Viewer (chỉ xem)</SelectItem>
                </SelectContent>
              </Select>
              <FieldDescription>
                Chỉ Owner mới bổ nhiệm được Admin. PM là vai trò trong từng dự án.
              </FieldDescription>
            </Field>
          </FieldGroup>
        </form>
        <DialogFooter className="-mx-6 -mb-6 px-6">
          <DialogClose asChild>
            <Button variant="outline" size="lg">
              Hủy
            </Button>
          </DialogClose>
          <Button type="submit" form="invite-form" size="lg">
            Gửi lời mời
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
