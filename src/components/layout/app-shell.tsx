"use client"

import dynamic from "next/dynamic"

import { AppSidebar } from "@/components/layout/app-sidebar"
import { AppTopbar } from "@/components/layout/app-topbar"
import { RecordingBar } from "@/components/layout/recording-bar"
import { OverlayHost } from "@/components/overlays/overlay-host"

/*
 * Hai phần gắn ở mọi trang nhưng không cần cho lần vẽ đầu, nên tách chunk và chỉ
 * tải ở trình duyệt sau khi trang đã tương tác được (ssr: false):
 * - Bot linh vật + trợ lý: kéo theo thư viện hoạt hình @aora-bot/react và CSS của nó,
 *   chỉ là trang trí / nút mở chat ở góc màn hình.
 * - Hộp thoại "Đang hoàn tất bản ghi": chỉ hiện sau khi bấm Kết thúc ghi âm.
 */
const AssistantBot = dynamic(() => import("@/components/layout/assistant-bot").then((m) => m.AssistantBot), {
  ssr: false,
})
const FinishingDialog = dynamic(() => import("@/components/record/finishing-dialog").then((m) => m.FinishingDialog), {
  ssr: false,
})
import { RecordingProvider } from "@/components/providers/recording-store"
import { WorkspaceProvider } from "@/components/providers/workspace-store"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import type { UiRole } from "@/lib/data/types"

export function AppShell({ initialRole, children }: { initialRole: UiRole; children: React.ReactNode }) {
  return (
    <WorkspaceProvider initialRole={initialRole}>
      {/* Ghi âm nằm ở cấp này để chuyển trang vẫn ghi tiếp. */}
      <RecordingProvider>
        {/* Hộp thoại dùng store Zustand (useUiStore), không cần Provider. */}
        <>
          <SidebarProvider style={{ "--sidebar-width": "15.75rem" } as React.CSSProperties}>
            <AppSidebar />
            <SidebarInset className="min-w-0 bg-background">
              <div className="mx-auto w-full max-w-360 flex-1 px-4 pt-5.5 pb-24 sm:px-7 sm:pb-32">
                <div data-print="hide">
                  <AppTopbar />
                </div>
                {children}
              </div>
            </SidebarInset>
          </SidebarProvider>
          <OverlayHost />
          <RecordingBar />
          <FinishingDialog />
          <AssistantBot />
        </>
      </RecordingProvider>
    </WorkspaceProvider>
  )
}
