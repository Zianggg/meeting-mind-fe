import type { Metadata } from "next"

import { ProjectDetail } from "@/components/projects/project-detail"
import { Guard } from "@/components/shared/guard"
import { getProject, projects } from "@/lib/data/projects"

export function generateStaticParams() {
  return projects.map((p) => ({ id: p.id }))
}

export async function generateMetadata({ params }: PageProps<"/projects/[id]">): Promise<Metadata> {
  const { id } = await params
  return { title: getProject(id)?.name ?? "Dự án" }
}

export default async function ProjectPage({ params }: PageProps<"/projects/[id]">) {
  const { id } = await params
  return (
    <Guard need="workspace">
      <ProjectDetail id={id} />
    </Guard>
  )
}
