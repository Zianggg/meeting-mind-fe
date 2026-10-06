import type { Metadata } from "next"
import { Bot, Check, ListFilter, Plus, Zap } from "lucide-react"

import { ProjectsExplorer } from "@/components/projects/projects-explorer"
import { WeeklyActivityCard } from "@/components/projects/weekly-activity-card"
import { IconTile } from "@/components/shared/icon-tile"
import { PageHeader } from "@/components/shared/page-header"
import { ToastButton } from "@/components/shared/toast-button"
import { Badge } from "@/components/ui/badge"
import { projects } from "@/lib/data/projects"

export const metadata: Metadata = { title: "Quản lý dự án" }

const NOT_IN_MOCKUP = "Luồng này chưa có màn hình trong bản mockup."

export default function ProjectsPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Quản lý Dự án"
        accent
        badge={
          <Badge variant="secondary" className="h-6 px-2.5 font-semibold">
            {projects.length} không gian
          </Badge>
        }
        actions={
          <>
            <ToastButton
              variant="tonal"
              size="xl"
              tone="info"
              className="rounded-xl bg-surface-low text-foreground hover:bg-surface-container"
              message="Lọc theo phòng ban"
              description={NOT_IN_MOCKUP}
            >
              <ListFilter data-icon="inline-start" />
              Lọc theo phòng ban
            </ToastButton>
            <ToastButton
              size="xl"
              tone="info"
              className="rounded-xl"
              message="Tạo dự án mới"
              description={NOT_IN_MOCKUP}
            >
              <Plus data-icon="inline-start" />
              Tạo dự án mới
            </ToastButton>
          </>
        }
      />

      <ProjectsExplorer />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,320px)]">
        <section className="flex flex-col gap-4 self-start rounded-2xl bg-surface-low p-5 sm:flex-row sm:p-6">
          <IconTile icon={Bot} tone="solid" size="lg" />
          <div className="min-w-0">
            <h2 className="font-heading text-lg font-semibold tracking-tight">
              Quy tắc tự động gán cuộc họp bằng AI
            </h2>
            <p className="mt-1.5 text-[15px] leading-relaxed text-on-surface-variant">
              MeetingMind tự động phân loại bản ghi, tóm tắt và danh sách hành
              động vào từng dự án dựa trên từ khóa ngữ cảnh và thành viên tham
              dự. Mọi gợi ý vẫn chờ PM xác nhận trước khi thành dữ liệu chính
              thức.
            </p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs font-semibold text-primary">
              <span className="flex items-center gap-1.5">
                <Check className="size-3.5" />
                98.4% độ chuẩn xác
              </span>
              <span className="flex items-center gap-1.5">
                <Zap className="size-3.5" />
                Xử lý tức thời
              </span>
            </div>
          </div>
        </section>

        <WeeklyActivityCard />
      </div>
    </div>
  )
}
