"use client"

import { createContext, useContext, useMemo, useState } from "react"

import type { Person } from "@/lib/data/people"
import {
  boardColumns,
  boardTasks,
  proposals as initialProposals,
  type BoardTask,
  type ColumnId,
  type Proposal,
} from "@/lib/data/review"

type ProposalPatch = Partial<Pick<Proposal, "title" | "assignee" | "deadline">>

type NewTask = { title: string; tag: string; assignee?: Person; deadline?: string }

type ReviewContextValue = {
  pending: Proposal[]
  tasks: BoardTask[]
  showQuotes: boolean
  setShowQuotes: (value: boolean) => void
  approve: (id: string) => BoardTask | undefined
  skip: (id: string) => () => void
  update: (id: string, patch: ProposalPatch) => void
  addTask: (task: NewTask) => BoardTask
  columnTotal: (column: ColumnId) => number
  boardTotal: number
}

const ReviewContext = createContext<ReviewContextValue | null>(null)

export function useReview() {
  const context = useContext(ReviewContext)
  if (!context) throw new Error("useReview phải nằm trong ReviewProvider.")
  return context
}

/**
 * Giữ trạng thái hàng đợi duyệt và Task Board khi chuyển giữa các tab
 * /review, /tasks, /risks (layout không bị unmount khi điều hướng).
 */
export function ReviewProvider({ children }: { children: React.ReactNode }) {
  const [pending, setPending] = useState(initialProposals)
  const [added, setAdded] = useState<BoardTask[]>([])
  const [showQuotes, setShowQuotes] = useState(true)

  const value = useMemo<ReviewContextValue>(() => {
    const nextCode = (prefix: string) => `${prefix}-${120 + added.length + 1}`

    return {
      pending,
      tasks: [...added, ...boardTasks],
      showQuotes,
      setShowQuotes,
      approve(id) {
        const proposal = pending.find((item) => item.id === id)
        if (!proposal) return undefined
        const code = nextCode("AI")
        const task: BoardTask = {
          id: code,
          column: "todo",
          code,
          title: proposal.title,
          tag: {
            label: proposal.tags[0],
            tone: proposal.priority === "high" ? "danger" : "secondary",
          },
          assignee: proposal.assignee,
          meta: {
            kind: "deadline",
            label: `Hạn: ${proposal.deadline.label}`,
            overdue: proposal.deadline.urgent,
          },
          source: `${proposal.quote.speaker} · ${proposal.quote.timestamp}`,
        }
        setPending((items) => items.filter((item) => item.id !== id))
        setAdded((items) => [task, ...items])
        return task
      },
      skip(id) {
        const index = pending.findIndex((item) => item.id === id)
        const proposal = pending[index]
        if (!proposal) return () => {}
        setPending((items) => items.filter((item) => item.id !== id))
        return () =>
          setPending((items) =>
            items.some((item) => item.id === id)
              ? items
              : [...items.slice(0, index), proposal, ...items.slice(index)]
          )
      },
      update(id, patch) {
        setPending((items) =>
          items.map((item) => (item.id === id ? { ...item, ...patch } : item))
        )
      },
      addTask(input) {
        const code = nextCode("MAN")
        const task: BoardTask = {
          id: code,
          column: "todo",
          code,
          title: input.title,
          tag: { label: input.tag || "Thủ công", tone: "neutral" },
          assignee: input.assignee,
          meta: input.deadline ? { kind: "deadline", label: `Hạn: ${input.deadline}` } : undefined,
        }
        setAdded((items) => [task, ...items])
        return task
      },
      columnTotal(column) {
        const base = boardColumns.find((item) => item.id === column)?.total ?? 0
        return base + added.filter((task) => task.column === column).length
      },
      boardTotal:
        boardColumns.reduce((sum, column) => sum + column.total, 0) + added.length,
    }
  }, [pending, added, showQuotes])

  return <ReviewContext.Provider value={value}>{children}</ReviewContext.Provider>
}
