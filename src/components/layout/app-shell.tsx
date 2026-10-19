"use client"

import { AppSidebar } from "@/components/layout/app-sidebar"
import { AppTopbar } from "@/components/layout/app-topbar"
import { OverlayHost } from "@/components/overlays/overlay-host"
import { RecordingProvider } from "@/components/providers/recording-store"
import { UiProvider } from "@/components/providers/ui-store"
import { WorkspaceProvider } from "@/components/providers/workspace-store"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import type { DemoRole } from "@/lib/data/types"

export function AppShell({ initialRole, children }: { initialRole: DemoRole; children: React.ReactNode }) {
  return (
    <WorkspaceProvider initialRole={initialRole}>
      <RecordingProvider>
        <UiProvider>
          <SidebarProvider style={{ "--sidebar-width": "15.75rem" } as React.CSSProperties}>
            <AppSidebar />
            <SidebarInset className="min-w-0 bg-background">
              <div className="mx-auto w-full max-w-360 flex-1 px-4 pt-5.5 pb-14 sm:px-7">
                <AppTopbar />
                {children}
              </div>
            </SidebarInset>
          </SidebarProvider>
          <OverlayHost />
        </UiProvider>
      </RecordingProvider>
    </WorkspaceProvider>
  )
}
