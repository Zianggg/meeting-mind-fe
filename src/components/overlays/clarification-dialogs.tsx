"use client"

import { useState } from "react"
import { CircleHelp, MessageCircle } from "lucide-react"
import { toast } from "sonner"

import { FormField, InfoCard, Modal } from "@/components/overlays/modal"
import { useWorkspace } from "@/components/providers/workspace-store"
import { ProjectTag } from "@/components/shared/labels"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { NativeSelect } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import type { Clarification } from "@/lib/api/live"
import { getPerson, people } from "@/lib/data/people"
import { longDate } from "@/lib/format"

type Close = () => void

const pad = (n: number) => String(n).padStart(2, "0")

/** "dd/mm" */
const dayOf = (iso: string | null) => {
  if (!iso) return ""
  const d = new Date(iso)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`
}

/** Câu hỏi gợi ý theo phần đề xuất còn thiếu. */
function suggestQuestion(review: { assigneeId: string | null; deadline: string | null; deadlineRawText?: string }) {
  const asks: string[] = []
  if (!review.assigneeId) asks.push("Vui lòng bổ sung người thực hiện.")
  if (!review.deadline && review.deadlineRawText) asks.push(`Vui lòng xác nhận mốc thời gian “${review.deadlineRawText}” cụ thể.`)
  else if (!review.deadline) asks.push("Vui lòng bổ sung deadline.")
  return asks.join(" ")
}

/**
 * Người duyệt hỏi lại về một đề xuất AI trước khi duyệt thành task. Mặc định
 * gửi người phát biểu câu nguồn, không thì người đề xuất, rồi tới người thực hiện.
 */
export function ClarifyDialog({ reviewId, onClose }: { reviewId: string; onClose: Close }) {
  const { reviews, meetings, requestClarification } = useWorkspace()
  const review = reviews.find((r) => r.id === reviewId)
  const meeting = meetings.find((m) => m.id === review?.meetingId)

  // Người tham dự cuộc họp, kèm vai trò với đề xuất này.
  const roles = new Map<string, string[]>()
  const add = (id: string | null | undefined, role?: string) => {
    if (!id || !(id in people)) return
    const list = roles.get(id) ?? []
    if (role && !list.includes(role)) list.push(role)
    roles.set(id, list)
  }
  meeting?.participants.forEach((p) => add(p.userId))
  add(review?.source.speaker, "Người phát biểu")
  add(review?.proposerId, "Người đề xuất")
  add(review?.assigneeId, "Người thực hiện")

  const speaker = review?.source.speaker && roles.has(review.source.speaker) ? review.source.speaker : null
  const initial = speaker ?? (review?.proposerId && roles.has(review.proposerId) ? review.proposerId : review?.assigneeId) ?? ""
  const [recipient, setRecipient] = useState(initial)
  const [question, setQuestion] = useState(() => (review ? suggestQuestion(review) : ""))

  if (!review) return null

  const submit = () => {
    if (!recipient) return toast.error("Chọn người cần làm rõ")
    if (!question.trim()) return toast.error("Nhập nội dung cần làm rõ")
    requestClarification(review.id, recipient, question.trim())
    toast.success("Đã gửi yêu cầu làm rõ", { description: `${getPerson(recipient).name} sẽ thấy ở mục Yêu cầu làm rõ.` })
    onClose()
  }

  return (
    <Modal
      onOpenChange={onClose}
      icon={CircleHelp}
      tone="warn"
      title="Gửi yêu cầu làm rõ"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button onClick={submit}>Gửi yêu cầu</Button>
        </>
      }
    >
      <InfoCard icon={<ProjectTag projectId={meeting?.projectId ?? null} />}>
        <b className="block">{review.title}</b>
        <span className="text-muted-foreground">
          {meeting?.title}
          {meeting ? ` · ${dayOf(meeting.date)}` : ""}
        </span>
      </InfoCard>
      <FormField label="Gửi đến người làm rõ">
        <NativeSelect value={recipient} onChange={(e) => setRecipient(e.target.value)}>
          <option value="">Chọn người</option>
          {[...roles.entries()].map(([id, tags]) => (
            <option key={id} value={id}>
              {getPerson(id).name}
              {tags.length ? ` · ${tags.join(", ")}` : ""}
            </option>
          ))}
        </NativeSelect>
        <span className="text-xs text-muted-foreground">
          Mặc định gửi người phát biểu câu nguồn hoặc người đề xuất; đổi người nhận được. Người nhận cần xem được cuộc
          họp này.
        </span>
      </FormField>
      <FormField label="Câu hỏi cần làm rõ">
        <Textarea
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          rows={4}
          placeholder="VD: Ai phụ trách việc này? “Thứ Sáu” là ngày nào?"
        />
      </FormField>
    </Modal>
  )
}

/** Người được hỏi xem lại đề xuất, câu trích trong cuộc họp, rồi trả lời. */
export function AnswerClarificationDialog({ clarificationId, onClose }: { clarificationId: string; onClose: Close }) {
  const { clarifications, answerClarification } = useWorkspace()
  const c = clarifications.find((x) => x.id === clarificationId)
  const [answer, setAnswer] = useState("")
  if (!c) return null

  const submit = () => {
    if (!answer.trim()) return toast.error("Nhập thông tin phản hồi")
    answerClarification(c.id, answer.trim())
    toast.success("Đã gửi phản hồi", { description: `${getPerson(c.askedById).name} sẽ thấy câu trả lời ở đề xuất.` })
    onClose()
  }

  return (
    <Modal
      onOpenChange={onClose}
      icon={MessageCircle}
      title="Phản hồi yêu cầu làm rõ"
      wide
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button onClick={submit}>Gửi phản hồi</Button>
        </>
      }
    >
      <ClarificationTask c={c} aside={<Badge variant="warn">Cần làm rõ</Badge>} />
      <dl className="grid grid-cols-[150px_1fr] gap-x-3 gap-y-1.75 rounded-xl border px-3.5 py-3 text-[13px]">
        <dt className="text-muted-foreground">Người đề xuất</dt>
        <dd className="font-medium">{getPerson(c.task.proposerId).name}</dd>
        <dt className="text-muted-foreground">Người thực hiện</dt>
        <dd className="font-medium">
          {c.task.assigneeId ? getPerson(c.task.assigneeId).name : c.task.assigneeHint ? `“${c.task.assigneeHint}” (AI gợi ý)` : <span className="text-warn">Để trống</span>}
        </dd>
        <dt className="text-muted-foreground">Thời hạn</dt>
        <dd className="font-medium">
          {c.task.deadline ? longDate(c.task.deadline) : c.task.deadlineRawText ? `“${c.task.deadlineRawText}”` : <span className="text-warn">Để trống</span>}
        </dd>
        <dt className="text-muted-foreground">Người yêu cầu làm rõ</dt>
        <dd className="font-medium">{getPerson(c.askedById).name}</dd>
      </dl>
      <div className="text-[13px]">
        <b className="text-muted-foreground">Nội dung cần làm rõ</b>
        <p className="mt-1 text-[14px]">{c.question}</p>
      </div>
      {c.quote && (
        <div className="text-[13px]">
          <b className="text-muted-foreground">Trích dẫn cuộc họp</b>
          <blockquote className="mt-1 rounded-r-[10px] border-l-3 border-primary-pastel bg-muted px-3 py-1.5 text-[13.5px]">
            “{c.quote.text}”
          </blockquote>
          <span className="mt-1 inline-block rounded bg-primary-soft px-1.5 font-mono text-[11.5px] text-primary-text">
            ▶ {c.meetingTitle}
            {c.quote.speaker ? ` · ${getPerson(c.quote.speaker).name}` : ""}
            {c.quote.at ? ` · ${c.quote.at}` : ""}
          </span>
        </div>
      )}
      <FormField label="Thông tin phản hồi">
        <Textarea value={answer} onChange={(e) => setAnswer(e.target.value)} rows={4} placeholder="Trả lời nội dung cần làm rõ" autoFocus />
      </FormField>
    </Modal>
  )
}

/** Dự án, tên đề xuất, cuộc họp nguồn. */
export function ClarificationTask({ c, aside }: { c: Clarification; aside?: React.ReactNode }) {
  return (
    <InfoCard icon={<ProjectTag projectId={c.projectId} />} aside={aside}>
      <b className="block">{c.task.title}</b>
      <span className="text-muted-foreground">
        {c.meetingTitle}
        {c.meetingAt ? ` · ${dayOf(c.meetingAt)}` : ""}
      </span>
    </InfoCard>
  )
}
