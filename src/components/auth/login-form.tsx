"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowRight, Lock, UserRound } from "lucide-react"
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
import { currentUser } from "@/lib/data/people"
import { notInMockup } from "@/lib/mockup"

export function LoginForm() {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const identifier = String(form.get("identifier") ?? "").trim()
    const password = String(form.get("password") ?? "")

    if (!identifier || !password) {
      setError("Vui lòng nhập tên đăng nhập hoặc email và mật khẩu.")
      return
    }

    setError(null)
    setPending(true)
    toast.success("Đăng nhập thành công", {
      description: `Chào mừng trở lại, ${currentUser.name}!`,
    })
    router.push("/dashboard")
  }

  return (
    <form noValidate onSubmit={handleSubmit}>
      <FieldGroup className="gap-4">
        <Field>
          <FieldLabel htmlFor="identifier">Tên đăng nhập hoặc Email</FieldLabel>
          <IconInput
            icon={UserRound}
            id="identifier"
            name="identifier"
            autoComplete="username"
            defaultValue="hntramyy@gmail.com"
            aria-invalid={!!error}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="password">Mật khẩu</FieldLabel>
          <PasswordInput
            icon={Lock}
            id="password"
            name="password"
            autoComplete="current-password"
            defaultValue="meetingmind26"
            aria-invalid={!!error}
          />
        </Field>

        <div className="flex items-center justify-between gap-3">
          <Field orientation="horizontal" className="w-auto gap-2.5">
            <Checkbox id="remember" name="remember" defaultChecked className="data-checked:border-brand data-checked:bg-brand" />
            <FieldLabel
              htmlFor="remember"
              className="font-normal text-on-surface-variant"
            >
              Ghi nhớ
            </FieldLabel>
          </Field>
          <button
            type="button"
            className="rounded-sm text-sm font-semibold text-brand hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            onClick={() => notInMockup("Khôi phục mật khẩu")}
          >
            Quên mật khẩu?
          </button>
        </div>

        {error && <FieldError>{error}</FieldError>}

        <Button
          type="submit"
          size="xl"
          disabled={pending}
          className="h-11 rounded-xl bg-brand text-[15px] shadow-sm hover:bg-brand/90"
        >
          {pending ? "Đang đăng nhập…" : "Đăng nhập"}
          <ArrowRight data-icon="inline-end" />
        </Button>
      </FieldGroup>
    </form>
  )
}
