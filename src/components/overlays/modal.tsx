"use client"

import type { LucideIcon } from "lucide-react"
import { cn } from "cn"

import { toneSoftClass, type Tone } from "@/components/shared/kpi-card"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { InfoHint } from "@/components/ui/info-hint"

/** Khung hộp thoại theo mockup: icon + tiêu đề, thân, chân nền xám. */
export function Modal({
  open = true,
  onOpenChange,
  icon: Icon,
  tone = "primary",
  title,
  description,
  wide,
  dismissible = true,
  footer,
  children,
  className,
}: {
  open?: boolean
  onOpenChange: (open: boolean) => void
  icon: LucideIcon
  tone?: Tone
  title: string
  description?: string
  wide?: boolean
  /** false: không đóng bằng Esc/bấm ra ngoài (khi đang xử lý). */
  dismissible?: boolean
  footer?: React.ReactNode
  children: React.ReactNode
  /** Thêm lớp cho khung hộp thoại (vd. rộng hơn `wide` khi xem trước tài liệu). */
  className?: string
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={dismissible}
        onEscapeKeyDown={(e) => !dismissible && e.preventDefault()}
        onPointerDownOutside={(e) => !dismissible && e.preventDefault()}
        className={cn(
          "flex max-h-[calc(100dvh-40px)] flex-col gap-0 overflow-hidden rounded-[20px] p-0 shadow-float sm:max-w-130",
          wide && "sm:max-w-190",
          className
        )}
      >
        <div className="flex items-center gap-3 px-5 pt-4.5 pb-1.5">
          <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", toneSoftClass[tone])}>
            <Icon className="size-4.5" />
          </span>
          <div className="min-w-0 pr-8">
            <DialogTitle className="text-[17px] font-semibold">{title}</DialogTitle>
            {description ? (
              <DialogDescription className="mt-0.5 text-[12.5px]">{description}</DialogDescription>
            ) : (
              <DialogDescription className="sr-only">{title}</DialogDescription>
            )}
          </div>
        </div>
        <div className="flex min-h-0 flex-col gap-3.5 overflow-y-auto px-5 pt-3 pb-4.5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t bg-muted px-5 py-3.5">{footer}</div>}
      </DialogContent>
    </Dialog>
  )
}

export function FormField({
  label,
  children,
  className,
  htmlFor,
  hint,
}: {
  label: string
  children: React.ReactNode
  className?: string
  htmlFor?: string
  /** Chú thích hiện khi di chuột vào biểu tượng (i) cạnh nhãn. */
  hint?: React.ReactNode
}) {
  const Comp = htmlFor ? "div" : "label"
  const info = hint ? <InfoHint label={`Giải thích: ${label}`}>{hint}</InfoHint> : null
  return (
    <Comp className={cn("flex min-w-0 flex-col gap-1.5 text-[13px]", className)}>
      {htmlFor ? (
        <span className="flex items-center gap-1.5">
          <label htmlFor={htmlFor} className="text-[12.5px] font-semibold text-muted-foreground">
            {label}
          </label>
          {info}
        </span>
      ) : (
        <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-muted-foreground">
          {label}
          {info}
        </span>
      )}
      {children}
    </Comp>
  )
}

export function FieldRow({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("grid gap-3 sm:grid-cols-2", className)} {...props} />
}

/** Nhóm radio dạng phân đoạn (seg3 trong mockup). */
export function Segmented<T extends string>({
  name,
  options,
  value,
  onChange,
  label,
}: {
  name: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-0.75 rounded-lg bg-muted p-0.75">
      {options.map((o) => (
        <label
          key={o.value}
          className={cn(
            "flex-1 cursor-pointer rounded-md px-1 py-1.75 text-center text-[13px] font-semibold text-muted-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
            value === o.value && "bg-card text-primary-text shadow-card"
          )}
        >
          <input
            type="radio"
            name={name}
            value={o.value}
            checked={value === o.value}
            onChange={() => onChange(o.value)}
            className="sr-only"
          />
          {o.label}
        </label>
      ))}
    </div>
  )
}

/** Thẻ lựa chọn có vòng tròn đánh dấu (evt trong mockup). */
export function ChoiceCard({
  name,
  checked,
  onSelect,
  disabled,
  children,
}: {
  name: string
  checked: boolean
  onSelect: () => void
  disabled?: boolean
  children: React.ReactNode
}) {
  return (
    <label
      className={cn(
        "relative flex cursor-pointer items-center gap-3 rounded-[14px] border border-input px-3 py-2.5 hover:border-primary-pastel has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
        checked && "border-primary bg-primary-soft",
        disabled && "cursor-not-allowed opacity-55"
      )}
    >
      <input type="radio" name={name} checked={checked} onChange={onSelect} disabled={disabled} className="sr-only" />
      <span className="flex min-w-0 flex-1 items-center gap-3">{children}</span>
      <span
        aria-hidden
        className={cn(
          "size-5 shrink-0 rounded-full border-2 border-input",
          checked && "border-primary bg-primary shadow-[inset_0_0_0_3px_var(--card)]"
        )}
      />
    </label>
  )
}

/** Thẻ thông tin nền xám có icon bên trái. */
export function InfoCard({
  icon,
  children,
  aside,
}: {
  icon: React.ReactNode
  children: React.ReactNode
  aside?: React.ReactNode
}) {
  return (
    <div className="flex items-center gap-3 rounded-[14px] bg-muted px-3.5 py-3 text-[13px]">
      {icon}
      <div className="min-w-0 flex-1">{children}</div>
      {aside}
    </div>
  )
}
