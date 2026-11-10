import type { Metadata } from "next"

import { KnowledgeView } from "@/components/knowledge/knowledge-view"

export const metadata: Metadata = { title: "Tri thức" }

export default async function KnowledgePage({ searchParams }: PageProps<"/knowledge">) {
  const { q } = await searchParams
  const query = typeof q === "string" ? q : ""
  // key theo truy vấn để ô tìm kiếm trên topbar cập nhật được notebook khi đang ở trang này.
  return <KnowledgeView key={query} initialQuery={query} />
}
