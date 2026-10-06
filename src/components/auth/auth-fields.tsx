"use client"

import { useState } from "react"
import { Eye, EyeOff, type LucideIcon } from "lucide-react"

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"

type InputProps = Omit<React.ComponentProps<"input">, "type">

export function IconInput({
  icon: Icon,
  type = "text",
  trailing,
  ...props
}: InputProps & {
  icon: LucideIcon
  type?: string
  trailing?: React.ReactNode
}) {
  return (
    <InputGroup className="h-11 rounded-xl bg-card">
      <InputGroupAddon className="pl-3.5">
        <Icon className="text-outline" />
      </InputGroupAddon>
      <InputGroupInput type={type} className="md:text-[15px]" {...props} />
      {trailing && (
        <InputGroupAddon align="inline-end" className="pr-3">
          {trailing}
        </InputGroupAddon>
      )}
    </InputGroup>
  )
}

export function PasswordInput({
  icon,
  status,
  ...props
}: InputProps & { icon: LucideIcon; status?: React.ReactNode }) {
  const [visible, setVisible] = useState(false)

  return (
    <IconInput
      icon={icon}
      type={visible ? "text" : "password"}
      trailing={
        status ?? (
          <InputGroupButton
            size="icon-xs"
            className="text-outline hover:text-foreground"
            aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            aria-pressed={visible}
            onClick={() => setVisible((value) => !value)}
          >
            {visible ? <EyeOff /> : <Eye />}
          </InputGroupButton>
        )
      }
      {...props}
    />
  )
}
