"use client"

import { useState } from "react"
import { CircleAlert, FileText, Lock, Pencil } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"

import { useVisibleNotes } from "@/components/meeting/meeting-meta"
import { RecordPicker, useSelectedRecord } from "@/components/meeting/record-picker"
import { useUi } from "@/components/providers/ui-store"
import { useWorkspace } from "@/components/providers/workspace-store"
import { EmptyState } from "@/components/shared/empty-state"
import { AiMark, SourceStamp } from "@/components/shared/labels"
import { Panel, PanelHeader } from "@/components/shared/panel"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { ME, getPerson } from "@/lib/data/people"
import type { LiveMinutes } from "@/lib/api/adapters"
import type { Meeting, MinutesStatus } from "@/lib/data/types"

const steps: { key: MinutesStatus; label: string }[] = [
  { key: "draft", label: "Bản nháp" },
  { key: "pending_approval", label: "Chờ duyệt" },
  { key: "approved", label: "Đã duyệt" },
]

const h3 = "mt-5.5 mb-2 flex items-center gap-2 text-[14.5px] font-bold"
const p = "leading-7"
const ul = "my-1.5 list-disc pl-5 leading-7"

export function MinutesTab({ meeting }: { meeting: Meeting }) {
  const { records, setMinutesStatus, minutes } = useWorkspace()
  const live = minutes[meeting.id]
  const rec = records[meeting.id]
  const record = useSelectedRecord(meeting.id)
  const { openDialog } = useUi()
  const [editing, setEditing] = useState(false)

  if (!live) {
    // Biên bản nháp chỉ người ghi âm và người duyệt xem được (backend quyết định).
    const own = rec?.list.some((r) => r.mine)
    return (
      <>
        <RecordPicker meeting={meeting} />
        <Panel>
          <EmptyState
            icon={FileText}
            title={
              !rec && !meeting.minutesStatus
                ? "Biên bản sẽ được tạo sau khi xử lý xong bản ghi"
                : own
                  ? "Biên bản của bản ghi này chưa có"
                  : "Chưa có biên bản bạn xem được"
            }
            description={
              !rec || own
                ? undefined
                : "Biên bản nháp chỉ người ghi âm xem; PM xem khi được gửi duyệt. Bạn sẽ thấy biên bản khi PM duyệt."
            }
          />
        </Panel>
      </>
    )
  }

  const status = live.status
  const can = rec?.can
  // Đã gửi duyệt: khoá sửa (backend cũng chặn), để người duyệt đọc đúng bản sẽ được chốt.
  const locked = status === "pending_approval" && !!record?.mine
  const index = steps.findIndex((s) => s.key === status)
  const change = (next: MinutesStatus, message: string) => {
    setMinutesStatus(meeting.id, next)
    toast(message)
  }

  return (
    <>
      <RecordPicker meeting={meeting} />
      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        {/* Chỉ biên bản của thư ký qua duyệt (ghi âm cá nhân và bản ghi riêng của người khác thì không):
            chỉ khi đó mới hiện các bước Nháp → Chờ duyệt → Đã duyệt. */}
        <ol
          className={cn(
            "flex flex-wrap items-center gap-1.5 text-[12.5px] font-semibold",
            (!meeting.projectId || (record && !record.designated && !record.official)) && "hidden"
          )}
        >
          {steps.map((s, i) => (
            <li
              key={s.key}
              className={cn(
                "rounded-full bg-muted px-3 py-1.25 text-faint",
                i < index && "bg-ok-soft text-ok",
                i === index && "bg-primary-soft text-primary-text ring-1 ring-primary-pastel ring-inset"
              )}
            >
              {i < index && "✓ "}
              {s.label}
            </li>
          ))}
        </ol>
        {!editing && (
          <div className="ml-auto flex flex-wrap gap-2">
            {locked && (
              <Button variant="soft" disabled>
                <Lock /> Chỉnh sửa biên bản
              </Button>
            )}
            {!locked && can?.editMinutes && (
              <Button variant="soft" onClick={() => setEditing(true)}>
                <Pencil /> Chỉnh sửa biên bản
              </Button>
            )}
            {can?.submit && !can.approve && (
              <Button onClick={() => change("pending_approval", "Đã gửi duyệt")}>Gửi duyệt</Button>
            )}
            {can?.reject && (
              <Button variant="destructive" onClick={() => openDialog({ kind: "reject-minutes", meetingId: meeting.id })}>
                Không duyệt
              </Button>
            )}
            {can?.approve && (
              <Button onClick={() => change("approved", "Biên bản đã duyệt · mọi người trong cuộc họp xem được")}>
                Duyệt biên bản
              </Button>
            )}
          </div>
        )}
      </div>

      {live.rejected && (
        <div role="status" className="mb-4 flex gap-2.5 rounded-xl border border-bad/30 bg-bad-soft px-4 py-3 text-[13.5px]">
          <CircleAlert className="mt-0.5 size-4.5 shrink-0 text-bad" />
          <p>
            <span className="font-semibold text-bad">
              Không duyệt{live.rejected.by ? ` · ${getPerson(live.rejected.by).fullName}` : ""}
            </span>
            {" · "}
            {new Date(live.rejected.at).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })}
            <br />
            {live.rejected.reason}
          </p>
        </div>
      )}

      <div className="grid items-start gap-4.5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <Panel>
          {editing ? (
            <MinutesEditor key={live.id} meetingId={meeting.id} minutes={live} onDone={() => setEditing(false)} />
          ) : (
            <article className="max-w-190 px-4.5 py-4 text-[14px]">
              <div className="flex flex-wrap gap-3.5 text-[12.5px] text-muted-foreground">
                <AiMark />
                {record && (
                  <span className="font-bold text-primary-text">
                    ▍{record.mine ? "Bản ghi của bạn" : `Bản ghi của ${record.recordedByName}`}
                  </span>
                )}
                <span>
                  {status === "approved"
                    ? "Biên bản đã duyệt là bản chốt, không sửa nữa."
                    : status === "pending_approval"
                      ? "Biên bản đang chờ duyệt nên đã khoá sửa. Nếu không được duyệt, biên bản về nháp và sửa lại được."
                      : "Chỉ người ghi âm bản này sửa được biên bản."}
                </span>
              </div>
              <BackendMinutes minutes={live} />
              <AllowedNotes meetingId={meeting.id} />
            </article>
          )}
        </Panel>
        <Panel>
          <PanelHeader title="Phiên bản" />
          <ul className="divide-y text-[13px]">
            <li className="flex items-center gap-2.5 px-4.5 py-3">
              <span className="size-2.5 rounded-full bg-primary shadow-[0_0_0_4px_var(--primary-soft)]" />
              <b className="flex-1">
                v{live.versionNo} · {steps[index].label}
              </b>
            </li>
            {live.versionNo > 1 && (
              <li className="px-4.5 py-3 text-muted-foreground">
                Còn {live.versionNo - 1} phiên bản trước, chưa xem được từ giao diện.
              </li>
            )}
          </ul>
        </Panel>
      </div>
    </>
  )
}

const lines = (text: string) =>
  text
    .split("\n")
    .map((l) => l.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean)

/** Người ghi âm sửa biên bản nháp của mình: tóm tắt, quyết định, vấn đề còn mở. */
function MinutesEditor({ meetingId, minutes, onDone }: { meetingId: string; minutes: LiveMinutes; onDone: () => void }) {
  const { updateMinutes } = useWorkspace()
  const [summary, setSummary] = useState(minutes.summary)
  const [decisions, setDecisions] = useState(minutes.decisions.join("\n"))
  const [openIssues, setOpenIssues] = useState(minutes.openIssues.join("\n"))
  const [sections, setSections] = useState(minutes.sections)
  const [saving, setSaving] = useState(false)

  const save = async () => {
    setSaving(true)
    const ok = await updateMinutes(meetingId, {
      summary: summary.trim(),
      decisions: lines(decisions),
      openIssues: lines(openIssues),
      ...(sections.length ? { sections } : {}),
    })
    setSaving(false)
    if (ok) {
      toast.success("Đã lưu biên bản")
      onDone()
    }
  }

  const field = "flex flex-col gap-1.5 text-[13px] font-semibold"
  return (
    <form
      className="flex max-w-190 flex-col gap-4 px-4.5 py-4"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <label className={field}>
        Tóm tắt
        <Textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={5} className="font-normal" />
      </label>
      {sections.map((s, i) => (
        <label key={s.title} className={field}>
          {s.title}
          <Textarea
            value={s.content}
            onChange={(e) => setSections(sections.map((x, j) => (j === i ? { ...x, content: e.target.value } : x)))}
            rows={3}
            className="font-normal"
          />
        </label>
      ))}
      {!sections.length && (
        <>
          <label className={field}>
            Quyết định <span className="font-normal text-muted-foreground">mỗi dòng một quyết định</span>
            <Textarea value={decisions} onChange={(e) => setDecisions(e.target.value)} rows={4} className="font-normal" />
          </label>
          <label className={field}>
            Vấn đề còn mở <span className="font-normal text-muted-foreground">mỗi dòng một vấn đề</span>
            <Textarea value={openIssues} onChange={(e) => setOpenIssues(e.target.value)} rows={4} className="font-normal" />
          </label>
        </>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" disabled={saving} onClick={onDone}>
          Huỷ
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? "Đang lưu…" : "Lưu biên bản"}
        </Button>
      </div>
    </form>
  )
}

/** Ghi chú cá nhân mà chủ sở hữu đã cho phép đưa vào biên bản. */
function AllowedNotes({ meetingId }: { meetingId: string }) {
  const allowed = useVisibleNotes(meetingId).filter((n) => n.visibility === "private" && n.allowInMinutes)
  if (!allowed.length) return null
  return (
    <>
      <h3 className={h3}>Ghi chú bổ sung</h3>
      <ul className={ul}>
        {allowed.map((n) => (
          <li key={n.id} className="border-l-3 border-primary-pastel pl-2.5">
            {n.body} <span className="text-xs font-bold text-primary-text">{n.authorId === ME ? "Ghi chú của bạn" : getPerson(n.authorId).name}</span>{" "}
            <SourceStamp>{n.at}</SourceStamp>
          </li>
        ))}
      </ul>
    </>
  )
}

/** Nội dung một mục: giữ xuống dòng và gạch đầu dòng AI viết. */
function SectionBody({ text }: { text: string }) {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean)
  const bullets = lines.length > 1 && lines.every((l) => /^[-•*]\s/.test(l))
  if (bullets) {
    return (
      <ul className={ul}>
        {lines.map((l, i) => (
          <li key={i}>{l.replace(/^[-•*]\s*/, "")}</li>
        ))}
      </ul>
    )
  }
  return (
    <>
      {lines.map((l, i) => (
        <p key={i} className={p}>
          {l}
        </p>
      ))}
    </>
  )
}

/** Biên bản AI sinh ra, lấy từ phiên bản hiện tại của backend. */
function BackendMinutes({ minutes }: { minutes: LiveMinutes }) {
  // Dự án có mẫu biên bản: hiện theo đúng các mục của mẫu.
  if (minutes.sections.length) {
    return (
      <>
        {minutes.templateName && <p className="mt-3 text-[12.5px] text-muted-foreground">Theo mẫu “{minutes.templateName}”</p>}
        <h3 className={h3}>
          Tóm tắt <AiMark />
        </h3>
        <p className={p}>{minutes.summary || "AI chưa tóm tắt được nội dung."}</p>
        {minutes.sections.map((s) => (
          <div key={s.title}>
            <h3 className={h3}>
              {s.title} <AiMark />
            </h3>
            <SectionBody text={s.content || "Không có"} />
          </div>
        ))}
        <p className="mt-4 text-[12.5px] text-muted-foreground">Phiên bản {minutes.versionNo}</p>
      </>
    )
  }
  return (
    <>
      <h3 className={h3}>
        Tóm tắt <AiMark />
      </h3>
      <p className={p}>{minutes.summary || "AI chưa tóm tắt được nội dung."}</p>
      <h3 className={h3}>
        Quyết định <AiMark />
      </h3>
      <ul className={ul}>
        {minutes.decisions.length ? minutes.decisions.map((d) => <li key={d}>{d}</li>) : <li>Không có</li>}
      </ul>
      <h3 className={h3}>
        Vấn đề còn mở <AiMark />
      </h3>
      <ul className={ul}>
        {minutes.openIssues.length ? minutes.openIssues.map((o) => <li key={o}>{o}</li>) : <li>Không có</li>}
      </ul>
      <p className="mt-4 text-[12.5px] text-muted-foreground">Phiên bản {minutes.versionNo}</p>
    </>
  )
}
