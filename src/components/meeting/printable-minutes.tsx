"use client"

import { useSelectedRecord } from "@/components/meeting/record-picker"
import { useWorkspace } from "@/components/providers/workspace-store"
import { ME, getPerson } from "@/lib/data/people"
import { getProject } from "@/lib/data/projects"
import type { Meeting } from "@/lib/data/types"
import { addMinutes } from "@/lib/format"

const statusText = { draft: "Bản nháp", pending_approval: "Chờ duyệt", approved: "Đã duyệt" } as const

const dateText = (iso: string) => {
  const [y, m, d] = iso.split("-")
  return `${d}/${m}/${y}`
}

/** Dòng nội dung một mục: giữ gạch đầu dòng AI viết. */
function Lines({ text }: { text: string }) {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean)
  if (lines.length > 1 && lines.every((l) => /^[-•*]\s/.test(l))) {
    return (
      <ul className="list-disc pl-6">
        {lines.map((l, i) => (
          <li key={i}>{l.replace(/^[-•*]\s*/, "")}</li>
        ))}
      </ul>
    )
  }
  return (
    <>
      {lines.map((l, i) => (
        <p key={i}>{l}</p>
      ))}
    </>
  )
}

/**
 * Bản in của biên bản (In / lưu PDF): chỉ hiện khi in, thay cho giao diện màn
 * hình. Ghi rõ cuộc họp, chủ trì, thư ký, người ghi và nội dung biên bản.
 */
export function PrintableMinutes({ meeting }: { meeting: Meeting }) {
  const { minutes, notes } = useWorkspace()
  const live = minutes[meeting.id]
  const record = useSelectedRecord(meeting.id)
  const host = meeting.participants.find((p) => p.role === "host")?.userId ?? meeting.createdById
  const secretary = meeting.participants.find((p) => p.role === "secretary")?.userId
  const project = getProject(meeting.projectId)
  const extraNotes = (notes[meeting.id] ?? []).filter((n) => n.visibility === "private" && n.allowInMinutes)

  const h2 = "mt-5 mb-1.5 text-[13pt] font-bold"
  return (
    <article className="hidden text-[11.5pt] leading-relaxed text-black print:block">
      <header className="border-b border-black pb-3 text-center">
        <p className="text-[10pt] tracking-widest uppercase">Biên bản cuộc họp</p>
        <h1 className="mt-1 text-[17pt] font-bold">{meeting.title}</h1>
      </header>
      <table className="mt-3 w-full text-[11pt]">
        <tbody>
          <tr>
            <td className="w-40 py-0.5 font-semibold">Thời gian</td>
            <td>
              {dateText(meeting.date)}, {meeting.time} – {addMinutes(meeting.time, meeting.durationMin)}
            </td>
          </tr>
          <tr>
            <td className="py-0.5 font-semibold">Dự án</td>
            <td>{project?.name ?? "Cá nhân"}</td>
          </tr>
          <tr>
            <td className="py-0.5 font-semibold">Chủ trì</td>
            <td>{getPerson(host).fullName}</td>
          </tr>
          <tr>
            <td className="py-0.5 font-semibold">Thư ký</td>
            <td>{secretary ? getPerson(secretary).fullName : "—"}</td>
          </tr>
          {record && (
            <tr>
              <td className="py-0.5 font-semibold">Người ghi biên bản</td>
              <td>{record.mine ? getPerson(ME).fullName : record.recordedByName}</td>
            </tr>
          )}
          <tr>
            <td className="py-0.5 align-top font-semibold">Người tham dự</td>
            <td>{meeting.participants.map((p) => getPerson(p.userId).fullName).join(", ")}</td>
          </tr>
          {live && (
            <tr>
              <td className="py-0.5 font-semibold">Trạng thái</td>
              <td>
                {statusText[live.status]} · phiên bản {live.versionNo}
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {!live ? (
        <p className="mt-6 italic">Cuộc họp chưa có biên bản.</p>
      ) : (
        <>
          <h2 className={h2}>Tóm tắt</h2>
          <Lines text={live.summary || "Không có"} />
          {live.sections.length ? (
            live.sections.map((s) => (
              <section key={s.title}>
                <h2 className={h2}>{s.title}</h2>
                <Lines text={s.content || "Không có"} />
              </section>
            ))
          ) : (
            <>
              <h2 className={h2}>Quyết định</h2>
              {live.decisions.length ? (
                <ul className="list-disc pl-6">
                  {live.decisions.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              ) : (
                <p>Không có</p>
              )}
              <h2 className={h2}>Vấn đề còn mở</h2>
              {live.openIssues.length ? (
                <ul className="list-disc pl-6">
                  {live.openIssues.map((o) => (
                    <li key={o}>{o}</li>
                  ))}
                </ul>
              ) : (
                <p>Không có</p>
              )}
            </>
          )}
          {extraNotes.length > 0 && (
            <>
              <h2 className={h2}>Ghi chú bổ sung</h2>
              <ul className="list-disc pl-6">
                {extraNotes.map((n) => (
                  <li key={n.id}>
                    {n.body} ({getPerson(n.authorId).name}, {n.at})
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}

      <footer className="mt-10 grid grid-cols-2 gap-6 text-center text-[11pt]">
        <div>
          <p className="font-semibold">Thư ký</p>
          <p className="mt-14">{secretary ? getPerson(secretary).fullName : ""}</p>
        </div>
        <div>
          <p className="font-semibold">Chủ trì</p>
          <p className="mt-14">{getPerson(host).fullName}</p>
        </div>
      </footer>
    </article>
  )
}
