import {
  CircleCheck,
  Mic,
  Speech,
  Sparkles,
  Star,
  TextSearch,
  AudioLines,
} from "lucide-react"
import { cn } from "cn"

import { UserAvatar } from "@/components/shared/user-avatar"
import type { Person } from "@/lib/data/people"

const features = [
  { icon: Speech, title: "Đa diễn giả", caption: "Tự động phân tách" },
  { icon: CircleCheck, title: "Action Items", caption: "Bóc tách deadline" },
  { icon: TextSearch, title: "RAG Search", caption: "Truy vấn tức thời" },
]

const trustedBy: Pick<Person, "name" | "initials" | "tone">[] = [
  { name: "Thu Yến", initials: "TY", tone: "sky" },
  { name: "Hải Anh", initials: "HA", tone: "violet" },
  { name: "Minh Đức", initials: "MD", tone: "emerald" },
]

const waveBars = [0.45, 0.8, 0.55, 1, 0.65, 0.9, 0.5]

export function AuthHero({ className }: { className?: string }) {
  return (
    <section className={cn("flex flex-col gap-8", className)}>
      <div className="space-y-5">
        <span className="inline-flex items-center gap-2 rounded-full border border-brand/15 bg-brand-soft px-3.5 py-1.5 text-sm font-medium text-brand">
          <Sparkles className="size-4" />
          Trợ lý AI cuộc họp
        </span>
        <h2 className="font-heading text-[40px] leading-[1.1] font-bold tracking-tight xl:text-[44px]">
          Ghi chép thông minh.
          <br />
          <span className="text-brand">Hành động tức thì.</span>
        </h2>
        <p className="max-w-lg text-[17px] leading-relaxed text-on-surface-variant">
          Tự động phân tích đa diễn giả tiếng Việt, trích xuất biên bản họp và
          việc cần làm chính xác trong vài giây.
        </p>
      </div>

      <div
        aria-label="Xem trước màn hình cuộc họp"
        className="max-w-xl motion-safe:animate-rise rounded-2xl bg-card p-4 shadow-float ring-1 ring-border/70"
      >
        <div className="flex items-start gap-3 border-b border-border/70 pb-3">
          <span className="flex size-9 items-center justify-center rounded-lg bg-brand-soft text-brand">
            <AudioLines className="size-4.5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-sm font-semibold">
              Cuộc họp Kế hoạch Q3 & Sản phẩm
              <span className="size-2 rounded-full bg-success-strong" />
            </p>
            <p className="text-xs text-outline">Đang trực tiếp • 00:42:15</p>
          </div>
          <span className="rounded-md border border-brand/15 bg-brand-soft px-2 py-1 font-mono text-[11px] text-brand">
            Độ chuẩn 99.4%
          </span>
        </div>

        <div className="mt-3 flex items-center justify-between rounded-lg bg-background px-3 py-2.5 text-xs text-on-surface-variant">
          <span className="flex items-center gap-1.5">
            <Mic className="size-3.5 text-outline" />
            Diễn giả 1
          </span>
          <span aria-hidden className="flex h-4 items-center gap-0.75">
            {waveBars.map((scale, index) => (
              <span
                key={index}
                className="h-full w-1 origin-center rounded-full bg-tertiary motion-safe:animate-equalize"
                style={{
                  transform: `scaleY(${scale})`,
                  animationDelay: `${index * 0.12}s`,
                }}
              />
            ))}
          </span>
        </div>

        <div className="mt-2.5 flex gap-2.5 rounded-lg border border-brand/10 bg-brand-soft/50 px-3 py-2.5 text-xs">
          <Sparkles className="mt-0.5 size-4 shrink-0 text-brand" />
          <p className="text-on-surface-variant">
            <span className="block font-semibold text-foreground">
              Trợ lý AI đang tóm tắt:
            </span>
            Đã thống nhất tính năng mới và chốt deadline Q3 vào Thứ 6 tuần tới.
          </p>
        </div>

        <div className="mt-2.5 flex items-center gap-2.5 rounded-lg border border-success-border/60 bg-success-container px-3 py-2.5 text-xs">
          <CircleCheck className="size-4 shrink-0 text-success" />
          <p className="flex-1 font-medium text-success">
            Task tự động: Hoàn thiện tài liệu PRD
          </p>
          <span className="rounded-md border border-success-border bg-card px-2 py-0.5 text-[11px] font-medium text-success">
            Gán: Team Lead
          </span>
        </div>
      </div>

      <ul className="grid max-w-xl grid-cols-3 gap-3">
        {features.map((feature, index) => (
          <li
            key={feature.title}
            className="flex flex-col motion-safe:animate-rise items-center gap-1 rounded-xl bg-card/70 px-2 py-3.5 text-center ring-1 ring-border/70"
            style={{ animationDelay: `${150 + index * 120}ms` }}
          >
            <feature.icon className="size-4.5 text-brand" />
            <span className="text-sm font-semibold">{feature.title}</span>
            <span className="text-[11px] text-outline">{feature.caption}</span>
          </li>
        ))}
      </ul>

      <div className="flex max-w-xl items-center justify-between gap-4 border-t border-border/70 pt-5">
        <div className="flex items-center gap-3">
          <div className="flex -space-x-2">
            {trustedBy.map((person) => (
              <UserAvatar
                key={person.initials}
                person={person}
                size="sm"
                className="ring-2 ring-background"
              />
            ))}
          </div>
          <p className="text-sm text-on-surface-variant">
            10,000+ cá nhân & DN tin dùng
          </p>
        </div>
        <p className="flex items-center gap-1 text-sm font-semibold text-warning-strong">
          <Star className="size-3.5 fill-current" />
          4.9/5 TrustScore
        </p>
      </div>
    </section>
  )
}
