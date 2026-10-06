"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Bot,
  CalendarPlus,
  ChevronDown,
  CirclePlus,
  CloudUpload,
  EllipsisVertical,
  LogOut,
  Mic,
  Settings,
  UserRound,
} from "lucide-react"
import { cn } from "cn"

import { WorkspaceLogo } from "@/components/brand/logo"
import { UserAvatar } from "@/components/shared/user-avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { currentUser } from "@/lib/data/people"
import { notInMockup } from "@/lib/mockup"
import { LIVE_MEETING_HREF, isNavActive, navGroups } from "@/lib/navigation"

const quickActionClass =
  "flex h-14 flex-col items-center justify-center gap-1 rounded-lg bg-surface-low text-[11px] font-medium text-on-surface-variant outline-none transition-colors hover:bg-surface-high hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 [&_svg]:size-4 [&_svg]:text-primary"

export function AppSidebar() {
  const pathname = usePathname()
  const { isMobile, setOpenMobile } = useSidebar()
  const recording = pathname === LIVE_MEETING_HREF

  const closeOnMobile = () => {
    if (isMobile) setOpenMobile(false)
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-18 shrink-0 justify-center border-b border-sidebar-border px-5 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:px-0">
        <Link
          href="/dashboard"
          onClick={closeOnMobile}
          className="w-fit rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <WorkspaceLogo textClassName="group-data-[collapsible=icon]:sr-only" />
        </Link>
      </SidebarHeader>

      <SidebarContent className="gap-0 px-3 pt-4 pb-2 group-data-[collapsible=icon]:items-center">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              size="xl"
              className="w-full justify-between rounded-xl px-3.5 shadow-sm group-data-[collapsible=icon]:size-10 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
            >
              <span className="flex items-center gap-2">
                <CirclePlus className="size-4.5" />
                <span className="group-data-[collapsible=icon]:sr-only">Cuộc họp mới</span>
              </span>
              <ChevronDown className="opacity-80 group-data-[collapsible=icon]:hidden" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-64 p-1.5" align="start">
            <DropdownMenuItem asChild className="gap-2.5 py-2">
              <Link href={LIVE_MEETING_HREF} onClick={closeOnMobile}>
                <Mic /> Ghi âm họp trực tiếp
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem
              className="gap-2.5 py-2"
              onSelect={() => notInMockup("Tải bản ghi có sẵn")}
            >
              <CloudUpload /> Tải bản ghi có sẵn
            </DropdownMenuItem>
            <DropdownMenuItem
              className="gap-2.5 py-2"
              onSelect={() => notInMockup("Mời bot vào họp trực tuyến")}
            >
              <Bot /> Mời bot vào họp trực tuyến
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="gap-2.5 py-2"
              onSelect={() => notInMockup("Lên lịch từ Calendar")}
            >
              <CalendarPlus /> Lên lịch từ Calendar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="mt-2.5 grid grid-cols-3 gap-2 group-data-[collapsible=icon]:hidden">
          <Link
            href={LIVE_MEETING_HREF}
            onClick={closeOnMobile}
            aria-current={recording ? "page" : undefined}
            className={cn(
              quickActionClass,
              recording && "bg-brand-soft text-primary ring-1 ring-tertiary/50"
            )}
          >
            <span className="relative">
              <Mic />
              {recording && (
                <span className="absolute -top-0.5 -right-1 size-2 animate-pulse rounded-full bg-live ring-2 ring-brand-soft" />
              )}
            </span>
            Ghi âm
          </Link>
          <button
            type="button"
            className={quickActionClass}
            onClick={() => notInMockup("Tải bản ghi lên")}
          >
            <CloudUpload />
            Tải lên
          </button>
          <button
            type="button"
            className={quickActionClass}
            onClick={() => notInMockup("Bot AI vào họp trực tuyến")}
          >
            <Bot />
            Bot AI
          </button>
        </div>

        {navGroups.map((group) => (
          <SidebarGroup key={group.label} className="px-0 pt-4 pb-0 group-data-[collapsible=icon]:pt-2">
            <SidebarGroupLabel className="h-7 px-3 text-[11px] font-semibold tracking-wider text-outline uppercase">
              {group.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                {group.items.map((item) => {
                  const active = isNavActive(pathname, item.href)
                  const liveDot = recording && item.href === "/meetings"

                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        tooltip={item.title}
                        className="h-10 gap-3 rounded-lg px-3 text-sm text-on-surface-variant hover:bg-surface-low hover:text-foreground data-active:bg-sidebar-accent data-active:font-semibold data-active:text-sidebar-accent-foreground group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0! [&_svg]:size-4.5"
                      >
                        <Link href={item.href} onClick={closeOnMobile}>
                          <item.icon
                            className={cn(!active && item.iconClassName)}
                          />
                          <span className="group-data-[collapsible=icon]:sr-only">{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                      {item.badge && (
                        <SidebarMenuBadge
                          className={cn(
                            "right-3 -translate-y-1/2 rounded-full px-1.5 font-semibold peer-data-[size=default]/menu-button:top-1/2",
                            item.badge.tone === "danger"
                              ? "bg-danger-container text-on-danger-container peer-hover/menu-button:text-on-danger-container peer-data-active/menu-button:text-on-danger-container"
                              : "bg-secondary text-secondary-foreground peer-hover/menu-button:text-secondary-foreground peer-data-active/menu-button:text-secondary-foreground"
                          )}
                        >
                          {item.badge.value}
                        </SidebarMenuBadge>
                      )}
                      {liveDot && (
                        <SidebarMenuBadge className="right-3 -translate-y-1/2 peer-data-[size=default]/menu-button:top-1/2">
                          <span className="size-2 animate-pulse rounded-full bg-live" />
                          <span className="sr-only">Đang ghi âm</span>
                        </SidebarMenuBadge>
                      )}
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-3 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:px-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex w-full items-center gap-3 rounded-xl bg-surface-low p-2.5 text-left outline-none transition-colors hover:bg-surface-container focus-visible:ring-3 focus-visible:ring-ring/50 group-data-[collapsible=icon]:w-auto group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0.5"
            >
              <UserAvatar person={currentUser} size="lg" />
              <span className="min-w-0 flex-1 leading-tight group-data-[collapsible=icon]:sr-only">
                <span className="block truncate font-heading text-sm font-semibold">
                  {currentUser.name}
                </span>
                <span className="block truncate text-xs text-outline">
                  {currentUser.headline}
                </span>
              </span>
              <EllipsisVertical
                aria-hidden
                className="size-4 shrink-0 text-outline group-data-[collapsible=icon]:hidden"
              />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="end" className="w-56">
            <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
              {currentUser.email}
            </DropdownMenuLabel>
            <DropdownMenuItem onSelect={() => notInMockup("Hồ sơ cá nhân")}>
              <UserRound /> Hồ sơ cá nhân
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/settings" onClick={closeOnMobile}>
                <Settings /> Cài đặt
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild variant="destructive">
              <Link href="/login">
                <LogOut /> Đăng xuất
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
