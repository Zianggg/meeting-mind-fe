"use client"

import { useCallback, useState } from "react"
import dynamic from "next/dynamic"

import type { Turn } from "@/components/layout/assistant-panel"
import { MascotBot } from "@/components/layout/mascot-bot"
import { api, getSession } from "@/lib/api/client"

/**
 * Trợ lý hướng dẫn sử dụng: bot linh vật ở góc phải là nút mở khung chat.
 * Câu hỏi gửi tới /assistant/chat (route phía máy chủ gọi Claude), chỉ trả lời
 * cách dùng MeetingMind. Hội thoại giữ trong bộ nhớ, chuyển trang vẫn còn.
 */

/** Khung chat tải theo yêu cầu: chỉ khi bấm bot lần đầu (đa số phiên không mở trợ lý). */
const AssistantPanel = dynamic(() => import("@/components/layout/assistant-panel").then((m) => m.AssistantPanel))

async function ask(messages: Turn[]): Promise<Response> {
  const send = () => {
    const session = getSession()
    const headers: Record<string, string> = { "Content-Type": "application/json" }
    if (session) {
      headers.Authorization = `Bearer ${session.accessToken}`
      if (session.workspaceId) headers["x-workspace-id"] = session.workspaceId
    }
    return fetch("/assistant/chat", { method: "POST", headers, body: JSON.stringify({ messages }) })
  }
  let res = await send()
  if (res.status === 401 && getSession()) {
    // Token hết hạn: gọi một API thường để client.ts tự đổi token, rồi hỏi lại.
    await api("/user/me").catch(() => null)
    res = await send()
  }
  return res
}

export function AssistantBot() {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [turns, setTurns] = useState<Turn[]>([])
  const [draft, setDraft] = useState("")
  const [loggedIn, setLoggedIn] = useState(true)

  // Ổn định để khung chat không gỡ / gắn lại listener phím Esc mỗi lần gõ chữ.
  const close = useCallback(() => setOpen(false), [])

  const toggle = () => {
    // Bản demo (không có phiên đăng nhập) không gọi được trợ lý: xét lại mỗi lần mở.
    if (!open) setLoggedIn(Boolean(getSession()))
    setOpen(!open)
  }

  async function submit(text: string) {
    const question = text.trim().slice(0, 1000)
    if (!question || busy) return
    const history: Turn[] = [...turns, { role: "user", content: question }]
    setTurns([...history, { role: "assistant", content: "" }])
    setDraft("")
    setBusy(true)
    const write = (content: string) =>
      setTurns((prev) => [...prev.slice(0, -1), { role: "assistant", content }])

    try {
      const res = await ask(history)
      if (!res.ok || !res.body) {
        const json = await res.json().catch(() => null)
        write(json?.message ?? "Trợ lý đang gặp sự cố, bạn thử lại sau ít phút nhé.")
        return
      }
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let answer = ""
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        answer += decoder.decode(value, { stream: true })
        write(answer)
      }
      if (!answer.trim()) write("Mình chưa trả lời được câu này, bạn hỏi lại cách khác nhé.")
    } catch {
      write("Không kết nối được tới trợ lý, bạn kiểm tra mạng rồi thử lại nhé.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {open && (
        <AssistantPanel
          turns={turns}
          busy={busy}
          loggedIn={loggedIn}
          draft={draft}
          onDraftChange={setDraft}
          onSubmit={submit}
          onReset={() => setTurns([])}
          onClose={close}
        />
      )}
      <MascotBot open={open} busy={busy} onToggle={toggle} />
    </>
  )
}
