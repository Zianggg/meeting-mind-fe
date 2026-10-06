import { cn } from "cn"

import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
} from "@/components/ui/avatar"
import type { AvatarTone, Person } from "@/lib/data/people"
import { avatarToneClass } from "@/lib/tones"

const sizeClass = {
  xs: "size-5 text-[9px]",
  sm: "size-7 text-[11px]",
  md: "size-9 text-xs",
  lg: "size-10 text-sm",
} as const

type AvatarSize = keyof typeof sizeClass
type AvatarPerson = Pick<Person, "name" | "initials" | "tone">

export function UserAvatar({
  person,
  size = "md",
  tone,
  className,
}: {
  person: AvatarPerson
  size?: AvatarSize
  tone?: AvatarTone
  className?: string
}) {
  return (
    <Avatar className={cn(sizeClass[size], className)} title={person.name}>
      <AvatarFallback
        className={cn("font-semibold", avatarToneClass[tone ?? person.tone])}
      >
        {person.initials}
      </AvatarFallback>
    </Avatar>
  )
}

export function AvatarStack({
  people,
  max = 3,
  extra,
  size = "sm",
  className,
}: {
  people: AvatarPerson[]
  max?: number
  /** Số người không hiển thị; mặc định tính từ danh sách. */
  extra?: number
  size?: AvatarSize
  className?: string
}) {
  const shown = people.slice(0, max)
  const rest = extra ?? people.length - shown.length

  return (
    <AvatarGroup
      className={cn("*:data-[slot=avatar]:ring-card", className)}
      role="group"
      aria-label={`${people.length + (extra ?? 0)} người: ${people.map((p) => p.name).join(", ")}`}
    >
      {shown.map((person) => (
        <UserAvatar key={person.name} person={person} size={size} />
      ))}
      {rest > 0 && (
        <AvatarGroupCount
          className={cn(
            sizeClass[size],
            "bg-surface-high font-semibold text-primary ring-card"
          )}
        >
          +{rest}
        </AvatarGroupCount>
      )}
    </AvatarGroup>
  )
}
