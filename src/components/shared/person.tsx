import { cn } from "cn"

import { Badge } from "@/components/ui/badge"
import { getPerson, initialOf } from "@/lib/data/people"

const sizeClass = {
  xs: "size-5 text-[9px]",
  sm: "size-5.5 text-[10px]",
  md: "size-7 text-[11.5px]",
  lg: "size-9 text-sm",
} as const

export type AvatarSize = keyof typeof sizeClass

export function PersonAvatar({
  id,
  size = "md",
  className,
}: {
  id: string
  size?: AvatarSize
  className?: string
}) {
  const person = getPerson(id)
  return (
    <span
      title={person.name}
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-full font-bold",
        sizeClass[size],
        person.tone,
        className
      )}
    >
      {initialOf(person)}
    </span>
  )
}

export function AvatarStack({ ids, max = 4, size = "sm" }: { ids: string[]; max?: number; size?: AvatarSize }) {
  const shown = ids.slice(0, max)
  const rest = ids.length - shown.length
  return (
    <span
      className="flex"
      role="group"
      aria-label={`${ids.length} người: ${ids.map((id) => getPerson(id).name).join(", ")}`}
    >
      {shown.map((id, i) => (
        <PersonAvatar key={id} id={id} size={size} className={cn("ring-2 ring-card", i > 0 && "-ml-2")} />
      ))}
      {rest > 0 && (
        <span
          className={cn(
            "-ml-2 inline-grid place-items-center rounded-full bg-muted font-bold text-muted-foreground ring-2 ring-card",
            sizeClass[size]
          )}
        >
          +{rest}
        </span>
      )}
    </span>
  )
}

/** Avatar + tên; để trống thì hiện nhãn "Chưa giao" (§6.9: được phép để trống). */
export function PersonInline({ id, emptyLabel = "Chưa giao" }: { id: string | null | undefined; emptyLabel?: string }) {
  if (!id) return <Badge variant="warn">{emptyLabel}</Badge>
  return (
    <span className="inline-flex items-center gap-2">
      <PersonAvatar id={id} size="sm" />
      {getPerson(id).name}
    </span>
  )
}
