"use client"

import { useState } from "react"

import { AppSidebar } from "@/components/layout/app-sidebar"
import { AppTopbar } from "@/components/layout/app-topbar"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { useMediaQuery } from "@/hooks/use-media-query"

/**
 * Khung ứng dụng: sidebar mở đầy đủ từ 1280px, thu thành thanh icon ở 1024–1279px
 * (DESIGN_SYSTEM.md mục 3), và thành drawer dưới 1024px.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const isWide = useMediaQuery("(min-width: 1280px)", true)
  const [override, setOverride] = useState<boolean | null>(null)

  return (
    <SidebarProvider
      open={override ?? isWide}
      onOpenChange={setOverride}
      style={
        {
          "--sidebar-width": "18rem",
          "--sidebar-width-icon": "4.5rem",
        } as React.CSSProperties
      }
    >
      <AppSidebar />
      <SidebarInset className="min-w-0">
        <AppTopbar />
        <div className="mx-auto flex w-full max-w-340 flex-1 flex-col px-4 py-6 sm:px-6">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
