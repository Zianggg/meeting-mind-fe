import type { Metadata } from "next"

import { ProjectDetail } from "@/components/projects/project-detail"

export const metadata: Metadata = { title: "Dự án" }

export default async function ProjectPage({ params }: PageProps<"/projects/[id]">) {
  const { id } = await params
  return <ProjectDetail id={id} />
}
