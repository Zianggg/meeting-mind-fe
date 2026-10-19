"use client"

import { FileText } from "lucide-react"

import { useUi } from "@/components/providers/ui-store"
import { useWorkspace } from "@/components/providers/workspace-store"
import { EmptyState } from "@/components/shared/empty-state"
import { DateTile, PhaseBadge } from "@/components/shared/labels"
import { PageHeader } from "@/components/shared/page-header"
import { Panel, PanelHeader, RowList, RowTitle, rowClass } from "@/components/shared/panel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { sourceLabel } from "@/lib/data/meetings"

/** Tài liệu được chia sẻ riêng cho khách mời; biên bản chỉ hiện khi đã chia sẻ. */
const sharedWithGuest: Record<string, { name: string; kind: string; shared: boolean }[]> = {
  "m-2": [
    { name: "Đặc tả API đăng nhập.pdf", kind: "Tài liệu", shared: true },
    { name: "Agenda họp khách hàng", kind: "Agenda", shared: true },
  ],
  "m-11": [
    { name: "Bản demo luồng đăng nhập", kind: "Tài liệu", shared: true },
    { name: "Biên bản", kind: "Biên bản", shared: false },
  ],
}

export function InvitedView() {
  const { meetings } = useWorkspace()
  const { openDialog } = useUi()
  const invited = meetings.filter((m) => sharedWithGuest[m.id] && m.participants.some((p) => p.userId === "guest"))

  return (
    <>
      <PageHeader title="Cuộc họp được mời" badge={<Badge variant="warn">Khách mời</Badge>} />
      <p className="-mt-2 mb-4.5 text-[13px] text-muted-foreground">
        Bạn chỉ xem được tài liệu được chia sẻ cụ thể. Transcript và ghi chú nội bộ không hiển thị với khách mời.
      </p>
      {invited.length === 0 ? (
        <Panel>
          <EmptyState title="Chưa có cuộc họp nào được chia sẻ" />
        </Panel>
      ) : (
        <div className="grid gap-4.5 md:grid-cols-2">
          {invited.map((m) => (
            <Panel key={m.id}>
              <PanelHeader
                title={
                  <span className="flex items-center gap-2.5">
                    <DateTile date={m.date} />
                    <span>
                      <h2 className="text-[15px] font-semibold">{m.title}</h2>
                      <span className="font-mono text-xs text-muted-foreground">
                        {m.time} · {sourceLabel[m.sourceType]}
                      </span>
                    </span>
                  </span>
                }
              >
                <PhaseBadge phase={m.phase} />
              </PanelHeader>
              <RowList>
                {sharedWithGuest[m.id].map((d) => (
                  <div key={d.name} className={rowClass}>
                    <FileText className="size-4 text-muted-foreground" />
                    <RowTitle>{d.name}</RowTitle>
                    {d.shared ? (
                      <>
                        <Badge variant="info">{d.kind}</Badge>
                        <Button variant="soft" size="sm" onClick={() => openDialog({ kind: "document", name: d.name })}>
                          Xem
                        </Button>
                      </>
                    ) : (
                      <Badge>Chưa chia sẻ</Badge>
                    )}
                  </div>
                ))}
              </RowList>
            </Panel>
          ))}
        </div>
      )}
    </>
  )
}
