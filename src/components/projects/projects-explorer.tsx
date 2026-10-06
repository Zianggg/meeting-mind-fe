"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import {
  Archive,
  ArrowRight,
  BellRing,
  CircleCheck,
  EllipsisVertical,
  FolderSearch,
  History,
  LayoutGrid,
  List,
  Search,
  Settings2,
  Users,
  Video,
} from "lucide-react"
import { cn } from "cn"

import { IconTile } from "@/components/shared/icon-tile"
import { AvatarStack } from "@/components/shared/user-avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Progress } from "@/components/ui/progress"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  projectCategories,
  projects,
  type Project,
  type ProjectCategory,
} from "@/lib/data/projects"
import { notInMockup } from "@/lib/mockup"
import { matchesSearch } from "@/lib/text"

type CategoryFilter = ProjectCategory | "all"

export function ProjectsExplorer() {
  const [category, setCategory] = useState<CategoryFilter>("all")
  const [query, setQuery] = useState("")
  const [view, setView] = useState<"grid" | "list">("grid")

  const counts = useMemo(() => {
    const result: Record<CategoryFilter, number> = { all: projects.length, tech: 0, ops: 0, product: 0 }
    for (const project of projects) result[project.category] += 1
    return result
  }, [])

  const visible = projects.filter(
    (project) =>
      (category === "all" || project.category === category) &&
      matchesSearch(query, project.name, project.repo, project.description)
  )

  return (
    <>
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
        <ToggleGroup
          type="single"
          value={category}
          onValueChange={(value) => value && setCategory(value as CategoryFilter)}
          aria-label="Lọc dự án theo nhóm"
          spacing={2}
          className="w-full overflow-x-auto pb-1 xl:w-auto xl:pb-0"
        >
          {projectCategories.map((item) => (
            <ToggleGroupItem
              key={item.value}
              value={item.value}
              className="h-12 shrink-0 flex-col gap-0 rounded-xl bg-surface-low px-5 leading-tight text-on-surface-variant hover:bg-surface-container data-[state=on]:bg-surface-container data-[state=on]:font-semibold data-[state=on]:text-foreground"
            >
              {item.label}
              <span className="tabular-nums">({counts[item.value]})</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        <div className="flex items-center gap-2 xl:ml-auto">
          <InputGroup className="h-11 min-w-0 flex-1 rounded-xl bg-card xl:w-60 xl:flex-none">
            <InputGroupAddon className="pl-3.5">
              <Search className="text-outline" />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              aria-label="Tìm dự án"
              placeholder="Tìm tên dự án, tag..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="placeholder:text-outline"
            />
          </InputGroup>
          <ToggleGroup
            type="single"
            value={view}
            onValueChange={(value) => value && setView(value as "grid" | "list")}
            aria-label="Kiểu hiển thị"
            spacing={1}
          >
            <ToggleGroupItem
              value="grid"
              aria-label="Dạng lưới"
              className="size-11 rounded-xl text-on-surface-variant data-[state=on]:bg-surface-high data-[state=on]:text-primary"
            >
              <LayoutGrid />
            </ToggleGroupItem>
            <ToggleGroupItem
              value="list"
              aria-label="Dạng danh sách"
              className="size-11 rounded-xl text-on-surface-variant data-[state=on]:bg-surface-high data-[state=on]:text-primary"
            >
              <List />
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
      </div>

      {visible.length > 0 ? (
        <div className={cn("grid gap-6", view === "grid" && "lg:grid-cols-2")}>
          {visible.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      ) : (
        <Card className="items-center gap-3 px-6 py-14 text-center">
          <FolderSearch className="size-10 text-outline" />
          <p className="text-sm text-on-surface-variant">
            Không có dự án nào khớp bộ lọc hiện tại.
          </p>
          <Button
            variant="tonal"
            onClick={() => {
              setQuery("")
              setCategory("all")
            }}
          >
            Xóa bộ lọc
          </Button>
        </Card>
      )}
    </>
  )
}

function ProjectCard({ project }: { project: Project }) {
  const risk = project.atRisk

  return (
    <Card className="gap-0 p-5 transition-shadow hover:shadow-float sm:p-6">
      <div className="flex items-start gap-4">
        <IconTile icon={project.icon} tone={risk ? "danger" : "soft"} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-col-reverse items-start gap-2 sm:flex-row sm:justify-between sm:gap-3">
            <h3 className="font-heading text-xl leading-snug font-semibold tracking-tight">
              {project.name}
            </h3>
            <Badge variant={project.status.tone} className="h-6 shrink-0 gap-1.5 px-2.5 font-semibold">
              <span className="size-1.5 rounded-full bg-current" />
              {project.status.label}
            </Badge>
          </div>
          <p className="mt-1 text-xs font-medium tracking-wide text-outline">
            Kho lưu trữ: {project.repo}
          </p>
        </div>
      </div>

      <p className="mt-4 line-clamp-2 text-[15px] leading-relaxed text-on-surface-variant">
        {project.description}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-surface-low px-4 py-3 text-sm font-medium">
        <span className="flex items-center gap-1.5">
          <Video className="size-4 text-primary" />
          {project.meetings} cuộc họp
        </span>
        <span aria-hidden className="size-1 rounded-full bg-outline-variant" />
        <span className="flex items-center gap-1.5">
          <Users className="size-4 text-primary" />
          {project.members} thành viên
        </span>
        <span aria-hidden className="size-1 rounded-full bg-outline-variant" />
        <span
          className={cn(
            "flex items-center gap-1.5",
            project.tasks.urgent && "font-semibold text-destructive"
          )}
        >
          {project.tasks.urgent ? (
            <BellRing className="size-4" />
          ) : (
            <CircleCheck className="size-4 text-primary" />
          )}
          {project.tasks.label}
        </span>
      </div>

      <div className="mt-5">
        <div className="flex items-center justify-between text-xs font-semibold tracking-wide">
          <span className="text-on-surface-variant">{project.progress.label}</span>
          <span className={risk ? "text-destructive" : "text-primary"}>
            {project.progress.value}%
          </span>
        </div>
        <Progress
          value={project.progress.value}
          aria-label={project.progress.label}
          className="mt-2 h-2 bg-surface-container"
          indicatorClassName={risk ? "bg-destructive" : undefined}
        />
      </div>

      <p className="mt-4 flex items-center gap-2 rounded-lg bg-surface-low/70 px-3 py-2 text-[13px] text-on-surface-variant">
        <History className={cn("size-4 shrink-0", risk ? "text-destructive" : "text-primary")} />
        <span className="truncate">{project.activity}</span>
      </p>

      <div className="mt-auto flex items-center gap-2 pt-6">
        <AvatarStack people={project.team} extra={project.extraMembers} size="md" />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="ml-auto text-on-surface-variant"
              aria-label={`Tùy chọn cho ${project.name}`}
            >
              <EllipsisVertical />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem asChild>
              <Link href="/meetings">
                <Video /> Xem cuộc họp
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => notInMockup("Cài đặt dự án")}>
              <Settings2 /> Cài đặt dự án
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => notInMockup("Lưu trữ dự án")}>
              <Archive /> Lưu trữ dự án
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button
          variant="tonal"
          size="lg"
          className="px-3.5"
          onClick={() => notInMockup(`Không gian dự án “${project.name}”`)}
        >
          Truy cập không gian
          <ArrowRight data-icon="inline-end" />
        </Button>
      </div>
    </Card>
  )
}
