"use client"

import Link from "next/link"
import { useSyncExternalStore } from "react"
import { ArrowRight } from "lucide-react"

import { Button } from "@/components/ui/button"
import { getSession } from "@/lib/api/client"

/** Phiên nằm trong localStorage; tab khác đăng nhập / đăng xuất thì sự kiện "storage" báo về. */
function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange)
  return () => window.removeEventListener("storage", onChange)
}

const hasSession = () => getSession() !== null
/** Trang giới thiệu dựng tĩnh lúc build: phía máy chủ luôn coi là khách. */
const noSessionOnServer = () => false

/**
 * Nút hành động của trang giới thiệu. Khách: Đăng nhập / Tạo workspace; đã đăng
 * nhập: vào thẳng ứng dụng. Tách thành client component để "/" vẫn là trang tĩnh.
 */
export function LandingCta({ variant }: { variant: "header" | "hero" }) {
  const signedIn = useSyncExternalStore(subscribe, hasSession, noSessionOnServer)
  const size = variant === "hero" ? "lg" : "sm"

  if (signedIn) {
    return (
      <Button asChild size={size}>
        <Link href="/dashboard">
          Vào ứng dụng <ArrowRight />
        </Link>
      </Button>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button asChild size={size} variant={variant === "hero" ? "outline" : "ghost"}>
        <Link href="/login">Đăng nhập</Link>
      </Button>
      <Button asChild size={size}>
        <Link href="/register">
          Tạo workspace <ArrowRight />
        </Link>
      </Button>
    </div>
  )
}
