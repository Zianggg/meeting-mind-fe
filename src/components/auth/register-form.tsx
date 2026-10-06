"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  ArrowRight,
  CircleCheck,
  IdCard,
  Lock,
  RotateCcwKey,
  UserRound,
} from "lucide-react"
import { toast } from "sonner"

import { IconInput, PasswordInput } from "@/components/auth/auth-fields"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { notInMockup } from "@/lib/mockup"

type Errors = Partial<Record<"name" | "identifier" | "password" | "confirm" | "terms", string>>

const DEMO_PASSWORD = "meetingmind26"

export function RegisterForm() {
  const router = useRouter()
  const [password, setPassword] = useState(DEMO_PASSWORD)
  const [confirm, setConfirm] = useState(DEMO_PASSWORD)
  const [errors, setErrors] = useState<Errors>({})
  const [pending, setPending] = useState(false)

  const confirmMatches = confirm.length > 0 && confirm === password

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const next: Errors = {}

    if (!String(form.get("name") ?? "").trim()) next.name = "Vui lòng nhập họ và tên."
    if (!String(form.get("identifier") ?? "").trim())
      next.identifier = "Vui lòng nhập tên đăng nhập hoặc email."
    if (password.length < 8) next.password = "Mật khẩu cần tối thiểu 8 ký tự."
    if (!confirmMatches) next.confirm = "Mật khẩu xác nhận chưa khớp."
    if (form.get("terms") !== "on") next.terms = "Bạn cần đồng ý với điều khoản để tiếp tục."

    setErrors(next)
    if (Object.keys(next).length > 0) return

    setPending(true)
    toast.success("Tạo tài khoản thành công", {
      description: "Workspace mặc định đã sẵn sàng.",
    })
    router.push("/dashboard")
  }

  return (
    <form noValidate onSubmit={handleSubmit}>
      <FieldGroup className="gap-4">
        <Field data-invalid={!!errors.name}>
          <FieldLabel htmlFor="name">Họ và tên</FieldLabel>
          <IconInput
            icon={IdCard}
            id="name"
            name="name"
            autoComplete="name"
            defaultValue="My Hoàng"
            aria-invalid={!!errors.name}
          />
          <FieldError>{errors.name}</FieldError>
        </Field>

        <Field data-invalid={!!errors.identifier}>
          <FieldLabel htmlFor="identifier">Tên đăng nhập hoặc Email</FieldLabel>
          <IconInput
            icon={UserRound}
            id="identifier"
            name="identifier"
            autoComplete="email"
            defaultValue="hntramyy@gmail.com"
            aria-invalid={!!errors.identifier}
          />
          <FieldError>{errors.identifier}</FieldError>
        </Field>

        <Field data-invalid={!!errors.password}>
          <FieldLabel htmlFor="password">Mật khẩu</FieldLabel>
          <PasswordInput
            icon={Lock}
            id="password"
            name="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={!!errors.password}
          />
          <FieldError>{errors.password}</FieldError>
        </Field>

        <Field data-invalid={!!errors.confirm}>
          <FieldLabel htmlFor="confirm">Xác nhận mật khẩu</FieldLabel>
          <PasswordInput
            icon={RotateCcwKey}
            id="confirm"
            name="confirm"
            autoComplete="new-password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            aria-invalid={!!errors.confirm}
            status={
              confirmMatches ? (
                <CircleCheck
                  className="text-success-strong"
                  aria-label="Mật khẩu khớp"
                />
              ) : (
                false
              )
            }
          />
          <FieldError>{errors.confirm}</FieldError>
        </Field>

        <Field orientation="horizontal" className="items-start gap-2.5" data-invalid={!!errors.terms}>
          <Checkbox id="terms" name="terms" defaultChecked className="mt-0.5 data-checked:border-brand data-checked:bg-brand" />
          <FieldLabel
            htmlFor="terms"
            className="block leading-relaxed font-normal text-on-surface-variant"
          >
            Tôi đồng ý với{" "}
            <a
              href="#dieu-khoan"
              className="font-medium text-brand hover:underline"
              onClick={(event) => {
                event.preventDefault()
                notInMockup("Điều khoản dịch vụ")
              }}
            >
              Điều khoản dịch vụ
            </a>{" "}
            và{" "}
            <a
              href="#chinh-sach-bao-mat"
              className="font-medium text-brand hover:underline"
              onClick={(event) => {
                event.preventDefault()
                notInMockup("Chính sách bảo mật dữ liệu")
              }}
            >
              Chính sách bảo mật dữ liệu
            </a>{" "}
            của MeetingMind.
          </FieldLabel>
        </Field>
        <FieldError className="-mt-2">{errors.terms}</FieldError>

        <Button
          type="submit"
          size="xl"
          disabled={pending}
          className="h-11 rounded-xl bg-brand text-[15px] shadow-sm hover:bg-brand/90"
        >
          {pending ? "Đang tạo tài khoản…" : "Tạo tài khoản miễn phí"}
          <ArrowRight data-icon="inline-end" />
        </Button>
      </FieldGroup>
    </form>
  )
}
