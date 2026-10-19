"use client"

import { useEffect, useRef, useSyncExternalStore } from "react"
import { useRouter } from "next/navigation"
import { Search } from "lucide-react"

import { useWorkspace } from "@/components/providers/workspace-store"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Kbd } from "@/components/ui/kbd"
import { SidebarTrigger } from "@/components/ui/sidebar"

const subscribeNoop = () => () => {}

function useShortcutLabel() {
  return useSyncExternalStore(
    subscribeNoop,
    () => (/Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘K" : "Ctrl K"),
    () => "Ctrl K"
  )
}

export function AppTopbar() {
  const router = useRouter()
  const { access } = useWorkspace()
  const searchRef = useRef<HTMLInputElement>(null)
  const shortcut = useShortcutLabel()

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
    <header className="flex items-center gap-3 pb-5">
      <SidebarTrigger className="-ml-1 size-9 text-muted-foreground lg:hidden" />
      {!access.isGuest && (
        <form
          role="search"
          className="ml-auto w-full max-w-80 min-w-0"
          onSubmit={(event) => {
            event.preventDefault()
            const q = searchRef.current?.value.trim()
            router.push(q ? `/knowledge?q=${encodeURIComponent(q)}` : "/knowledge")
          }}
        >
          <InputGroup className="h-9.5 rounded-xl bg-card has-[[data-slot=input-group-control]:focus-visible]:border-primary-pastel has-[[data-slot=input-group-control]:focus-visible]:ring-primary-soft">
            <InputGroupAddon className="pl-3">
              <Search className="text-faint" />
            </InputGroupAddon>
            <InputGroupInput
              ref={searchRef}
              type="search"
              aria-label="Tìm kiếm"
              placeholder="Tìm cuộc họp, task, quyết định…"
            />
            <InputGroupAddon align="inline-end" className="hidden pr-2.5 sm:flex">
              <Kbd className="font-mono text-[11px]">{shortcut}</Kbd>
            </InputGroupAddon>
          </InputGroup>
        </form>
      )}
    </header>
  )
}
