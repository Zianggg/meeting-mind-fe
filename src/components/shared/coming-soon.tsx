import Link from "next/link"
import type { LucideIcon } from "lucide-react"

import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"

/** Trang giữ chỗ cho mục menu chưa có trong bộ design. */
export function ComingSoon({
  title,
  description,
  icon: Icon,
}: {
  title: string
  description: string
  icon: LucideIcon
}) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={title} />
      <Empty className="rounded-2xl border border-dashed border-outline-variant bg-card/60 py-20">
        <EmptyHeader>
          <EmptyMedia
            variant="icon"
            className="size-12 rounded-xl bg-surface-high text-primary [&_svg:not([class*='size-'])]:size-6"
          >
            <Icon />
          </EmptyMedia>
          <EmptyTitle className="text-base font-semibold">
            Màn hình này chưa có trong bộ design
          </EmptyTitle>
          <EmptyDescription>{description}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild variant="tonal" size="lg">
            <Link href="/dashboard">Về Dashboard</Link>
          </Button>
        </EmptyContent>
      </Empty>
    </div>
  )
}
