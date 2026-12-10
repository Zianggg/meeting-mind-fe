"use client"

import { useCallback, useEffect, useState } from "react"
import { Bot } from "lucide-react"
import { toast } from "sonner"

import { useWorkspace } from "@/components/providers/workspace-store"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import * as live from "@/lib/api/live"
import { ME } from "@/lib/data/people"
import type { Meeting } from "@/lib/data/types"

const ACTIVE: live.BotStatus[] = ["queued", "joining", "waiting_admission", "recording"]

const statusMeta: Record<live.BotStatus, { label: string; tone: "info" | "ai" | "warn" | "ok" | "bad" }> = {
  queued: { label: "Bot đang khởi động", tone: "info" },
  joining: { label: "Bot đang vào phòng", tone: "info" },
  waiting_admission: { label: "Chờ chủ phòng cho vào", tone: "warn" },
  recording: { label: "Bot đang ghi âm", tone: "ai" },
  left: { label: "Bot đã rời phòng", tone: "ok" },
  failed: { label: "Bot không vào được", tone: "bad" },
  cancelled: { label: "Đã huỷ bot", tone: "info" },
}

/**
 * Mời / dừng bot ghi âm cho cuộc họp Google Meet. Theo dõi trạng thái mỗi 4 giây
 * khi bot đang chạy; bot rời phòng thì nạp lại cuộc họp để thấy bước phiên âm.
 */
export function BotControl({ meeting }: { meeting: Meeting }) {
  const { access, reloadWorkspace, loadMeeting } = useWorkspace()
  const [session, setSession] = useState<live.BotSession | null>(null)
  const [pending, setPending] = useState(false)
  const active = !!session && ACTIVE.includes(session.status)

  const refresh = useCallback(async () => {
    try {
      const next = await live.getBot(meeting.id)
      setSession((prev) => {
        // Bot vừa kết thúc: cuộc họp chuyển sang xử lý bản ghi.
        if (prev && ACTIVE.includes(prev.status) && next && !ACTIVE.includes(next.status)) {
          void reloadWorkspace().then((list) => {
            const fresh = list.find((m) => m.id === meeting.id)
            if (fresh) void loadMeeting(fresh)
          })
        }
        return next
      })
    } catch {
      // Lỗi mạng tạm thời: lần hỏi sau sẽ thử lại.
    }
  }, [meeting.id, reloadWorkspace, loadMeeting])

  useEffect(() => {
    // Hỏi ngay trong callback hẹn giờ, không gọi setState đồng bộ trong effect.
    const first = setTimeout(refresh, 0)
    const timer = active ? setInterval(refresh, 4000) : undefined
    return () => {
      clearTimeout(first)
      if (timer) clearInterval(timer)
    }
  }, [refresh, active])

  // Khớp backend: PM/Admin, hoặc người tạo cuộc họp, được mời / dừng bot.
  const canControl = access.canManageMeeting(meeting) || meeting.createdById === ME
  if (!canControl && !session) return null

  const run = (call: () => Promise<unknown>, message: string) => {
    setPending(true)
    call()
      .then(() => {
        toast.success(message)
        return refresh()
      })
      .catch((err) => toast.error("Thao tác với bot không thành công", { description: err instanceof Error ? err.message : String(err) }))
      .finally(() => setPending(false))
  }

  const meta = session ? statusMeta[session.status] : null
  return (
    <div className="flex flex-wrap items-center gap-2">
      {meta && (
        <Badge variant={meta.tone} title={session?.error ?? undefined}>
          <Bot className="size-3.5" /> {meta.label}
          {session?.status === "failed" && session.error ? ` · ${session.error}` : ""}
        </Badge>
      )}
      {canControl &&
        (active ? (
          <Button variant="outline" disabled={pending} onClick={() => run(() => live.stopBot(meeting.id), "Đã yêu cầu bot rời phòng")}>
            Dừng bot
          </Button>
        ) : (
          <Button disabled={pending} onClick={() => run(() => live.inviteBot(meeting.id), "Bot đang vào phòng · bấm Cho vào (Admit) trong Meet")}>
            <Bot /> Mời bot ghi âm
          </Button>
        ))}
    </div>
  )
}
