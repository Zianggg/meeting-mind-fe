import type { Metadata } from "next"

import { ProjectsList } from "@/components/projects/projects-list"
import { Guard } from "@/components/shared/guard"

export const metadata: Metadata = { title: "Dự án" }

export default function ProjectsPage() {
  return (
    <Guard need="workspace">
      <ProjectsList />
    </Guard>
  )
}
