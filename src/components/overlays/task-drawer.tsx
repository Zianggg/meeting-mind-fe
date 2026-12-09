"use client"

import dynamic from "next/dynamic"

import { useUi } from "@/components/providers/ui-store"
import { useWorkspace } from "@/components/providers/workspace-store"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"

/**
 * Nội dung drawer (form, bình luận, nguồn) nặng và chỉ cần khi mở một task, nên
 * tách chunk riêng: lần mở đầu tiên tải chunk, các lần sau dùng lại từ bộ nhớ.
 * Khung Sheet vẫn gắn sẵn để hiệu ứng mở / đóng giữ nguyên.
 */
const TaskDetail = dynamic(() => import("@/components/overlays/task-detail").then((m) => m.TaskDetail), {
  loading: TaskDetailLoading,
})

export function TaskDrawer() {
  const { taskId, closeTask } = useUi()
  const task = useWorkspace().tasks.find((t) => t.id === taskId)

  return (
    <Sheet open={!!task} onOpenChange={(open) => !open && closeTask()}>
      <SheetContent className="w-full gap-0 p-0 sm:max-w-135">
        {task && <TaskDetail key={task.id} task={task} onClose={closeTask} />}
      </SheetContent>
    </Sheet>
  )
}

/** Khung chờ khi chunk chi tiết task đang tải (chỉ thấy ở lần mở đầu tiên). */
function TaskDetailLoading() {
  return (
    <>
      <div className="border-b px-5 py-4.5 pr-12">
        <SheetTitle className="sr-only">Đang mở task</SheetTitle>
        <SheetDescription className="sr-only">Chi tiết task đang tải</SheetDescription>
        <Skeleton className="h-6 w-3/4" />
      </div>
      <div className="flex flex-col gap-3 px-5 pt-4.5" aria-busy>
        <div className="flex gap-2">
          <Skeleton className="h-5.5 w-20 rounded-full" />
          <Skeleton className="h-5.5 w-16 rounded-full" />
          <Skeleton className="h-5.5 w-14 rounded-full" />
        </div>
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-8 w-full" />
        ))}
      </div>
    </>
  )
}
