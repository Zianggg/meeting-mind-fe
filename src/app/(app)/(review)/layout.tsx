import { ReviewActions } from "@/components/review/review-actions"
import { ReviewProvider } from "@/components/review/review-provider"
import { ReviewTabs } from "@/components/review/review-tabs"
import { PageHeader } from "@/components/shared/page-header"

/** Layout chung của 3 tab /review, /tasks, /risks — giữ trạng thái khi chuyển tab. */
export default function ReviewLayout({ children }: { children: React.ReactNode }) {
  return (
    <ReviewProvider>
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Hàng đợi duyệt AI & Task Board"
          accent
          actions={<ReviewActions />}
        />
        <ReviewTabs />
        {children}
      </div>
    </ReviewProvider>
  )
}
