"use client"

import { AppSidebar } from "@/components/layout/app-sidebar"
import { AppTopbar } from "@/components/layout/app-topbar"
import { AssistantBot } from "@/components/layout/assistant-bot"
import { RecordingBar } from "@/components/layout/recording-bar"
import { FinishingDialog } from "@/components/record/finishing-dialog"
import { OverlayHost } from "@/components/overlays/overlay-host"
import { RecordingProvider } from "@/components/providers/recording-store"
import { UiProvider } from "@/components/providers/ui-store"
import { WorkspaceProvider } from "@/components/providers/workspace-store"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import type { UiRole } from "@/lib/data/types"

export function AppShell({ initialRole, children }: { initialRole: UiRole; children: React.ReactNode }) {
  return (
    <WorkspaceProvider initialRole={initialRole}>
      {/* Ghi âm nằm ở cấp này để chuyển trang vẫn ghi tiếp. */}
      <RecordingProvider>
        <UiProvider>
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
        </UiProvider>
      </RecordingProvider>
    </WorkspaceProvider>
  )
}
