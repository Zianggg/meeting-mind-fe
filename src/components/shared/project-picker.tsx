"use client"

import { useState } from "react"
import { ChevronDown, Folder } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { getProject, personalProject } from "@/lib/data/projects"
import { matchesSearch } from "@/lib/text"

export const PERSONAL = "personal"

/** Chọn nhiều dự án để lọc. Danh sách rỗng nghĩa là "Tất cả". */
export function ProjectPicker({
  options,
  value,
  onChange,
}: {
  /** projectId, hoặc `PERSONAL` cho ghi âm cá nhân. */
  options: string[]
  value: string[]
  onChange: (next: string[]) => void
}) {
  const [query, setQuery] = useState("")
  const info = (id: string) => (id === PERSONAL ? personalProject : getProject(id)!)

  const label = value.length === 0 ? "Tất cả" : value.length === 1 ? info(value[0]).name : `${value.length} dự án`
  const shown = options.filter((id) => matchesSearch(query, info(id).name, info(id).key))

  return (
    <Popover onOpenChange={(open) => !open && setQuery("")}>
      <PopoverTrigger asChild>
        <Button variant="outline">
          <Folder className="size-4" />
          Dự án: <span className="text-primary-text">{label}</span>
          <ChevronDown className="size-3" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-1.5">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Tìm trong ${options.length} dự án…`}
          className="mb-1.5"
          aria-label="Tìm dự án"
        />
        <div className="flex max-h-70 flex-col gap-px overflow-auto">
          {shown.map((id) => {
            const p = info(id)
            const checked = value.includes(id)
            return (
              <label
                key={id}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium hover:bg-muted"
              >
                <Checkbox
                  checked={checked}
                  onCheckedChange={(c) => onChange(c ? [...value, id] : value.filter((v) => v !== id))}
                />
                <i className="size-2.5 shrink-0 rounded-[3px]" style={{ background: p.color }} />
                {p.name}
                <span className="ml-auto font-mono text-xs text-muted-foreground">{p.key}</span>
              </label>
            )
          })}
          {shown.length === 0 && <p className="px-2.5 py-2 text-[13px] text-muted-foreground">Không tìm thấy dự án</p>}
        </div>
        <div className="mt-1.5 flex justify-between border-t px-1 pt-2">
          <Button variant="ghost" size="sm" onClick={() => onChange([])}>
            Bỏ chọn
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

export function inSelection(value: string[], projectId: string | null) {
  return value.length === 0 || value.includes(projectId ?? PERSONAL)
}
