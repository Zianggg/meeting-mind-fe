import type { Metadata } from "next"

import { KnowledgeView } from "@/components/knowledge/knowledge-view"
import { Guard } from "@/components/shared/guard"

export const metadata: Metadata = { title: "Tri thức" }

export default async function KnowledgePage({ searchParams }: PageProps<"/knowledge">) {
  const { q } = await searchParams
  const query = typeof q === "string" ? q : ""
  // key theo truy vấn để ô tìm kiếm trên topbar cập nhật được notebook khi đang ở trang này.
  return (
    <Guard need="workspace">
      <KnowledgeView key={query} initialQuery={query} />
    </Guard>
  )
}
