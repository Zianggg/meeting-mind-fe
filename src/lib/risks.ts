import { DEMO_TODAY } from "@/lib/data/meetings"
import { getPerson } from "@/lib/data/people"
import type { ActionItem, RiskFlag, RiskType } from "@/lib/data/types"
import { shortDate } from "@/lib/format"

/**
 * Quy tắc cảnh báo (§6.11). Mỗi cảnh báo nêu rõ quy tắc sinh ra nó. Nhiều deadline
 * dồn vào một người chỉ là dấu hiệu "cần rà soát", không kết luận quá tải.
 */
export const riskRules: Record<
  RiskType,
  { label: string; tone: "bad" | "warn" | "info"; icon: string; rule: string; action: string }
> = {
  overdue: { label: "Quá hạn", tone: "bad", icon: "!", rule: "Quá hạn > 0 ngày", action: "Xử lý" },
  blocked: { label: "Bị chặn", tone: "bad", icon: "■", rule: "Trạng thái Blocked", action: "Xem" },
  unassigned: {
    label: "Thiếu người phụ trách",
    tone: "warn",
    icon: "?",
    rule: "Task đã duyệt chưa có người thực hiện",
    action: "Giao người",
  },
  blocked_dependency: {
    label: "Phụ thuộc chưa xong",
    tone: "info",
    icon: "⇢",
    rule: "Task phụ thuộc chưa Done",
    action: "Xem",
  },
  deadline_conflict: {
    label: "Dồn deadline",
    tone: "warn",
    icon: "≡",
    rule: "≥ 5 deadline cùng ngày cho một người",
    action: "Xem",
  },
}

export const isOverdue = (task: ActionItem) =>
  !!task.deadline && task.deadline < DEMO_TODAY && task.status !== "done"

export function computeRisks(tasks: ActionItem[], ignored: ReadonlySet<string>): RiskFlag[] {
  const flags: RiskFlag[] = []
  const add = (flag: Omit<RiskFlag, "key">) => {
    const key = `${flag.type}|${flag.taskId ?? flag.title}`
    if (!ignored.has(key)) flags.push({ key, ...flag })
  }
  const open = tasks.filter((t) => t.status !== "done")
  const base = (t: ActionItem) => ({
    title: t.title,
    projectId: t.projectId,
    userId: t.assigneeId,
    taskId: t.id,
    deadline: t.deadline,
  })

  tasks.filter(isOverdue).forEach((t) => add({ type: "overdue", ...base(t) }))
  tasks
    .filter((t) => t.status === "blocked")
    .forEach((t) => add({ type: "blocked", ...base(t), reason: t.blockedReason }))
  open.filter((t) => !t.assigneeId).forEach((t) => add({ type: "unassigned", ...base(t) }))
  open.forEach((t) => {
    const dep = t.dependsOnId ? tasks.find((x) => x.id === t.dependsOnId) : undefined
    if (dep && dep.status !== "done") add({ type: "blocked_dependency", ...base(t), reason: `Chờ: ${dep.title}` })
  })

  const perDay = new Map<string, number>()
  open.forEach((t) => {
    if (t.assigneeId && t.deadline) {
      const k = `${t.assigneeId}|${t.deadline}`
      perDay.set(k, (perDay.get(k) ?? 0) + 1)
    }
  })
  perDay.forEach((count, k) => {
    if (count < 5) return
    const [userId, deadline] = k.split("|")
    add({
      type: "deadline_conflict",
      title: `${getPerson(userId).name} có ${count} deadline ngày ${shortDate(deadline)}`,
      userId,
      deadline,
    })
  })

  return flags
}
