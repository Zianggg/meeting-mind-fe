"use client"

import { useEffect, useRef, useState } from "react"
import Script from "next/script"

import * as live from "@/lib/api/live"

type GoogleId = {
  initialize(options: { client_id: string; callback: (res: { credential: string }) => void; ux_mode?: "popup" }): void
  renderButton(el: HTMLElement, options: Record<string, string | number>): void
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } }
  }
}

/** Client ID Google máy chủ đang dùng; null = máy chủ chưa bật đăng nhập Google. */
export function useGoogleClientId() {
  const [clientId, setClientId] = useState<string | null>(null)
  useEffect(() => {
    live
      .authProviders()
      .then((p) => setClientId(p.google))
      .catch(() => setClientId(null))
  }, [])
  return clientId
}

/**
 * Nút "Tiếp tục với Google" của Google Identity Services. Google trả về ID
 * token, backend tự xác minh chữ ký và Client ID rồi mới cấp phiên.
 */
export function GoogleButton({ clientId, onCredential }: { clientId: string; onCredential: (credential: string) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const callback = useRef(onCredential)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    callback.current = onCredential
  }, [onCredential])

  useEffect(() => {
    const google = window.google
    if (!loaded || !google || !ref.current) return
    google.accounts.id.initialize({ client_id: clientId, callback: (res) => callback.current(res.credential), ux_mode: "popup" })
    google.accounts.id.renderButton(ref.current, {
      type: "standard",
      theme: "outline",
      size: "large",
      text: "continue_with",
      shape: "pill",
      locale: "vi",
      width: Math.min(400, ref.current.offsetWidth || 320),
    })
  }, [loaded, clientId])

  return (
    <>
      <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onReady={() => setLoaded(true)} />
      <div ref={ref} className="flex min-h-11 w-full justify-center" aria-label="Đăng nhập bằng Google" />
    </>
  )
}

/** Gạch ngang "hoặc" giữa form mật khẩu và nút đăng nhập Google bên dưới. */
export function OrDivider() {
  return (
    <div className="flex items-center gap-3 text-xs font-semibold text-faint">
      <span className="h-px flex-1 bg-border" />
      hoặc
      <span className="h-px flex-1 bg-border" />
    </div>
  )
}
