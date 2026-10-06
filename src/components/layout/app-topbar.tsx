"use client"

import { useEffect, useRef, useSyncExternalStore } from "react"
import Link from "next/link"
import {
  Bell,
  CircleCheck,
  CircleHelp,
  Search,
  Sparkles,
  TriangleAlert,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Kbd } from "@/components/ui/kbd"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { notInMockup } from "@/lib/mockup"

const notifications = [
  {
    icon: Sparkles,
    tone: "text-primary",
    title: "AI vừa đề xuất 3 task từ Họp Sprint Review Q3",
    time: "5 phút trước",
    href: "/review",
  },
  {
    icon: TriangleAlert,
    tone: "text-destructive",
    title: "Task “Phân tích dữ liệu Q2” đã quá hạn",
    time: "1 giờ trước",
    href: "/risks",
  },
  {
    icon: CircleCheck,
    tone: "text-success",
    title: "Biên bản Họp Điều hành Quý 3 đã sẵn sàng để duyệt",
    time: "Hôm qua",
    href: "/meetings",
  },
]

const subscribeNoop = () => () => {}

function useIsApplePlatform() {
  return useSyncExternalStore(
    subscribeNoop,
    () => /Mac|iPhone|iPad/.test(navigator.userAgent),
    () => false
  )
}

export function AppTopbar() {
  const searchRef = useRef<HTMLInputElement>(null)
  const shortcut = useIsApplePlatform() ? "⌘K" : "Ctrl K"

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  return (
    <header className="sticky top-0 z-20 flex h-18 shrink-0 items-center gap-2 border-b border-sidebar-border bg-card/85 px-4 backdrop-blur-md sm:gap-3 sm:px-6">
      <SidebarTrigger className="-ml-1 size-9 text-on-surface-variant xl:hidden" />

      <form
        role="search"
        className="min-w-0 flex-1 lg:max-w-3xl"
        onSubmit={(event) => {
          event.preventDefault()
          notInMockup("Tìm kiếm toàn cục")
        }}
      >
        <InputGroup className="h-10 rounded-xl border-transparent bg-surface-low has-[[data-slot=input-group-control]:focus-visible]:bg-card">
          <InputGroupAddon className="pl-3">
            <Search className="text-outline" />
          </InputGroupAddon>
          <InputGroupInput
            ref={searchRef}
            type="search"
            aria-label="Tìm kiếm toàn cục"
            placeholder="Tìm theo nội dung nói, người phát biểu, task hoặc quyết định..."
            className="placeholder:text-outline"
          />
          <InputGroupAddon align="inline-end" className="hidden pr-2.5 sm:flex">
            <Kbd className="border border-outline-variant/60 bg-surface-high font-mono text-[11px]">
              {shortcut}
            </Kbd>
          </InputGroupAddon>
        </InputGroup>
      </form>

      <div className="ml-auto flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon-lg"
          className="text-on-surface-variant hover:bg-surface-low"
          aria-label="Trung tâm trợ giúp"
          onClick={() => notInMockup("Trung tâm trợ giúp")}
        >
          <CircleHelp className="size-5" />
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-lg"
              className="relative text-on-surface-variant hover:bg-surface-low"
              aria-label={`Thông báo, ${notifications.length} chưa đọc`}
            >
              <Bell className="size-5" />
              <span className="absolute top-2 right-2 size-2 rounded-full bg-destructive ring-2 ring-card" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80 p-0">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <p className="font-heading text-sm font-semibold">Thông báo</p>
              <Badge variant="secondary">{notifications.length} mới</Badge>
            </div>
            <div className="p-1.5">
              {notifications.map((item) => (
                <DropdownMenuItem key={item.title} asChild className="items-start gap-3 px-2.5 py-2.5">
                  <Link href={item.href}>
                    <item.icon className={`mt-0.5 ${item.tone}`} />
                    <span className="flex flex-col gap-0.5">
                      <span className="text-sm leading-snug">{item.title}</span>
                      <span className="text-xs text-muted-foreground">
                        {item.time}
                      </span>
                    </span>
                  </Link>
                </DropdownMenuItem>
              ))}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
