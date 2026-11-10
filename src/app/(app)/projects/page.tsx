import type { Metadata } from "next"

import { ProjectsList } from "@/components/projects/projects-list"

export const metadata: Metadata = { title: "Dự án" }

export default function ProjectsPage() {
  return <ProjectsList />
}
