"use client"

import { Check, FileText } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"

import { useVisibleNotes } from "@/components/meeting/notes-tab"
import { useUi } from "@/components/providers/ui-store"
import { useWorkspace } from "@/components/providers/workspace-store"
import { EmptyState } from "@/components/shared/empty-state"
import { AiMark, SourceStamp } from "@/components/shared/labels"
import { Panel, PanelHeader } from "@/components/shared/panel"
import { Button } from "@/components/ui/button"
import { ME, getPerson } from "@/lib/data/people"
import { getProject } from "@/lib/data/projects"
import type { LiveMinutes } from "@/lib/api/adapters"
import type { Meeting, MinutesStatus } from "@/lib/data/types"
import { shortDate } from "@/lib/format"

export const minutesStatusLabel: Record<MinutesStatus, string> = {
  draft: "Nháp",
  pending_approval: "Chờ duyệt",
  approved: "Đã duyệt",
}

const steps: { key: MinutesStatus; label: string }[] = [
  { key: "draft", label: "Bản nháp" },
  { key: "pending_approval", label: "Chờ duyệt" },
  { key: "approved", label: "Đã duyệt" },
]

const h3 = "mt-5.5 mb-2 flex items-center gap-2 text-[14.5px] font-bold"
const p = "leading-7"
const ul = "my-1.5 list-disc pl-5 leading-7"

export function MinutesTab({ meeting }: { meeting: Meeting }) {
  const { access, setMinutesStatus, minutes } = useWorkspace()
  const live = minutes[meeting.id]
  const { openDialog } = useUi()
  const status = meeting.minutesStatus

  if (!status) {
    return (
      <Panel>
        <EmptyState icon={FileText} title="Biên bản sẽ được tạo sau khi xử lý xong bản ghi" />
      </Panel>
    )
  }

  const index = steps.findIndex((s) => s.key === status)
  const canApprove = access.canManageMeeting(meeting)
  const canEdit = access.canEditTranscript(meeting)
  const change = (next: MinutesStatus, message: string) => {
    setMinutesStatus(meeting.id, next)
    toast(message)
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <ol className="flex flex-wrap items-center gap-1.5 text-[12.5px] font-semibold">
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
        <div className="ml-auto flex flex-wrap gap-2">
          {status === "draft" && canEdit && (
            <>
              <Button variant="soft" onClick={() => toast("Mở trình soạn biên bản")}>
                Sửa
              </Button>
              <Button onClick={() => change("pending_approval", "Đã gửi duyệt")}>Gửi duyệt</Button>
            </>
          )}
          {status === "pending_approval" && canApprove && (
            <>
              <Button variant="destructive" onClick={() => change("draft", "Đã trả về bản nháp")}>
                Từ chối
              </Button>
              <Button onClick={() => change("approved", "Biên bản đã duyệt · chuyển sang Đã hoàn tất")}>Duyệt biên bản</Button>
            </>
          )}
          {status === "approved" && (
            <>
              {canApprove && (
                <Button variant="outline" onClick={() => change("draft", "Đã mở phiên bản nháp mới từ bản đã duyệt")}>
                  Mở bản nháp mới
                </Button>
              )}
              {canApprove && (
                <Button variant="soft" onClick={() => openDialog({ kind: "share", meetingId: meeting.id })}>
                  Chia sẻ biên bản
                </Button>
              )}
              <Button onClick={() => toast.success("Đã xuất biên bản PDF")}>Xuất PDF</Button>
            </>
          )}
        </div>
      </div>

      <div className="grid items-start gap-4.5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <Panel>
          <article className="max-w-190 px-4.5 py-4 text-[14px]">
            <div className="flex flex-wrap gap-3.5 text-[12.5px] text-muted-foreground">
              <AiMark />
              <span className="font-bold text-primary-text">▍Người sửa</span>
              <span>Biên bản đã duyệt không sửa trực tiếp — mở bản nháp mới để thay đổi.</span>
            </div>
            {live ? (
              <BackendMinutes minutes={live} />
            ) : meeting.id === "m-9" ? (
              <SprintReviewMinutes />
            ) : (
              <GenericMinutes meeting={meeting} />
            )}
            <AllowedNotes meetingId={meeting.id} />
          </article>
        </Panel>
        <Panel>
          <PanelHeader title="Phiên bản" />
          {live ? (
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
          ) : (
            <ul className="divide-y text-[13px]">
              <li className="flex items-center gap-2.5 px-4.5 py-3">
                <span className="size-2.5 rounded-full bg-primary shadow-[0_0_0_4px_var(--primary-soft)]" />
                <b className="flex-1">
                  v{meeting.id === "m-9" ? 3 : 2} · {steps[index].label}
                </b>
                <span className="text-muted-foreground">08/10</span>
              </li>
              {meeting.id === "m-9" && (
                <li className="flex items-center gap-2.5 px-4.5 py-3">
                  <span className="size-2.5 rounded-full bg-input" />
                  <b className="flex-1">v2 · Đã duyệt</b>
                  <Button variant="ghost" size="sm">
                    Xem
                  </Button>
                </li>
              )}
              <li className="flex items-center gap-2.5 px-4.5 py-3">
                <span className="size-2.5 rounded-full bg-input" />
                <b className="flex-1">v1 · AI tạo</b>
                {canApprove && (
                  <Button variant="ghost" size="sm" onClick={() => toast("Đã khôi phục v1 thành bản nháp mới")}>
                    Khôi phục
                  </Button>
                )}
              </li>
            </ul>
          )}
        </Panel>
      </div>
    </>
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

function SprintReviewMinutes() {
  return (
    <>
      <h3 className={h3}>Mục tiêu</h3>
      <p className={p}>Rà soát task tồn, chốt phương án đăng nhập và kế hoạch kiểm thử.</p>
      <h3 className={h3}>Người tham dự</h3>
      <p className={p}>My (chủ trì), Nam, Lan (thư ký), Phúc, Hà, 1 khách mời.</p>
      <h3 className={h3}>
        Nội dung cuộc họp <AiMark />
      </h3>
      <p className={p}>
        <b>1. Rà soát 4 task tồn.</b> 2 task đã xong. “Cập nhật tài liệu API” của Nam trễ 1 ngày, Nam cam kết xong trong
        tuần. <SourceStamp>00:02:10</SourceStamp>
      </p>
      <p className={p}>
        <b>2. API đăng nhập.</b> Nam hỏi có nên đổi sang Redis, nhóm chưa thống nhất nên ghi nhận là ý tưởng. Phúc đã xong
        giao diện màn đăng nhập, đang chờ API để ghép. Cả nhóm chốt dùng OAuth; khách sẽ gửi thông tin OAuth sau.{" "}
        <SourceStamp>00:12:10</SourceStamp>
      </p>
      <p className={p}>
        <b>3. Kế hoạch kiểm thử.</b> Lan bắt đầu kiểm thử khi Nam gửi bản đầu tiên vào thứ Sáu. Lan cần thêm tài khoản test
        trên staging. Hạn hoàn thành kiểm thử chưa được nêu. <SourceStamp>00:13:02</SourceStamp>
      </p>
      <h3 className={h3}>
        Quyết định <AiMark />
      </h3>
      <ul className={ul}>
        <li>
          Dùng OAuth cho đăng nhập. <SourceStamp>00:23:10</SourceStamp>
        </li>
      </ul>
      <h3 className={h3}>Ý tưởng chưa thống nhất</h3>
      <ul className={ul}>
        <li className="border-l-3 border-primary-pastel pl-2.5">
          Đổi sang Redis. <span className="text-xs font-bold text-primary-text">My sửa</span> <SourceStamp>00:12:10</SourceStamp>
        </li>
      </ul>
      <h3 className={h3}>Đầu việc</h3>
      <ul className={ul}>
        <li>
          Nam — API đăng nhập — thứ Sáu 09/10/2026. <SourceStamp>00:12:35</SourceStamp>
        </li>
        <li>
          Lan — Kiểm thử API đăng nhập — chưa có hạn. <SourceStamp>00:12:35</SourceStamp>
        </li>
        <li>
          Tạo tài khoản test staging cho Lan. <SourceStamp>00:13:02</SourceStamp>
        </li>
      </ul>
      <h3 className={h3}>Vấn đề còn mở</h3>
      <ul className={ul}>
        <li>Chưa có hạn kiểm thử và người duyệt cuối.</li>
        <li>Chờ khách gửi thông tin OAuth.</li>
      </ul>
      <h3 className={h3}>Bước tiếp theo</h3>
      <p className={p}>Chuyển task tồn vào Sprint review 12/10.</p>
    </>
  )
}

/** Biên bản AI sinh ra, lấy từ phiên bản hiện tại của backend. */
function BackendMinutes({ minutes }: { minutes: LiveMinutes }) {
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

function GenericMinutes({ meeting }: { meeting: Meeting }) {
  const { tasks } = useWorkspace()
  const names = meeting.participants.map((x) => getPerson(x.userId).name)
  const items = tasks.filter((t) => t.meetingId === meeting.id)
  const project = getProject(meeting.projectId)
  return (
    <>
      <h3 className={h3}>Mục tiêu</h3>
      <p className={p}>{project ? `${meeting.title} dự án ${project.name}.` : "Ghi âm cá nhân của My."}</p>
      <h3 className={h3}>Người tham dự</h3>
      <p className={p}>{names.join(", ")}.</p>
      <h3 className={h3}>
        Nội dung cuộc họp <AiMark />
      </h3>
      <p className={p}>
        <b>1. Cập nhật tiến độ.</b> {names[0]} điểm lại các đầu việc từ buổi trước; phần lớn đúng tiến độ.{" "}
        <SourceStamp>00:02:10</SourceStamp>
      </p>
      <p className={p}>
        <b>2. Vướng mắc.</b> {names[1] ?? names[0]} còn vướng môi trường test, cần hỗ trợ thêm. <SourceStamp>00:08:17</SourceStamp>
      </p>
      <p className={p}>
        <b>3. Việc tiếp theo.</b> Chốt các việc tiếp theo và hạn hoàn thành, cập nhật lên board sau họp.{" "}
        <SourceStamp>00:14:24</SourceStamp>
      </p>
      <h3 className={h3}>
        Quyết định <AiMark />
      </h3>
      <ul className={ul}>
        <li>
          Giữ nguyên kế hoạch hiện tại. <SourceStamp>00:20:10</SourceStamp>
        </li>
      </ul>
      <h3 className={h3}>Đầu việc</h3>
      <ul className={ul}>
        {items.length ? (
          items.map((t) => (
            <li key={t.id}>
              {t.assigneeId ? getPerson(t.assigneeId).name : "Chưa giao"} — {t.title} — {shortDate(t.deadline)}
            </li>
          ))
        ) : (
          <li>Không có</li>
        )}
      </ul>
      <h3 className={h3}>Bước tiếp theo</h3>
      <p className={p}>
        <Check className="mr-1 inline size-4 text-ok" />
        Rà soát lại ở cuộc họp tiếp theo.
      </p>
    </>
  )
}
