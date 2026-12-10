"use client"

import dynamic from "next/dynamic"
import { useCallback, useEffect, useId, useState } from "react"
import { FileText, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"

import { FormField, Modal } from "@/components/overlays/modal"
import { Panel, PanelHeader, RowList, RowTitle, rowClass } from "@/components/shared/panel"
import { Button } from "@/components/ui/button"
import { NativeSelect } from "@/components/ui/native-select"
import * as live from "@/lib/api/live"
import { getProject } from "@/lib/data/projects"
import type { Meeting } from "@/lib/data/types"
import { shortDate } from "@/lib/format"
import type { PreviewDoc } from "./document-preview"

// Chỉ tải khi mở xem trước (kèm mammoth cho .docx).
const DocumentPreview = dynamic(() => import("./document-preview").then((m) => m.DocumentPreview), { ssr: false })

const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err))

export function fileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

/** Ngày tải lên theo giờ máy, dạng `YYYY-MM-DD` để dùng chung `shortDate`. */
function uploadedDay(iso: string | null) {
  if (!iso) return null
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

/**
 * Tải tài liệu (.pdf, .docx, .txt, .md hoặc ảnh) vào một cuộc họp. Có
 * `meetingId` thì gắn thẳng; không thì cho chọn trong `meetings`. AI đọc tài
 * liệu (ảnh, PDF scan thì qua OCR) sau khi tải lên nên tài liệu vào notebook
 * chậm hơn vài giây.
 */
export function DocumentUploadDialog({
  meetingId,
  meetings = [],
  onClose,
  onUploaded,
}: {
  meetingId?: string
  meetings?: Meeting[]
  onClose: () => void
  onUploaded?: (doc: live.MeetingDocument) => void
}) {
  const inputId = useId()
  const [file, setFile] = useState<File | null>(null)
  const [target, setTarget] = useState(meetingId ?? meetings[0]?.id ?? "")
  const [pending, setPending] = useState(false)

  const submit = () => {
    if (!file) return toast.error("Chọn tài liệu trước khi tải lên")
    if (!target) return toast.error("Chọn cuộc họp để gắn tài liệu")
    if (file.size > live.DOCUMENT_MAX_MB * 1024 * 1024) {
      return toast.error(`Tài liệu vượt quá ${live.DOCUMENT_MAX_MB} MB`)
    }
    setPending(true)
    toast.promise(live.uploadMeetingDocument(target, file), {
      loading: "Đang tải tài liệu lên…",
      success: (doc) => {
        onUploaded?.(doc)
        onClose()
        return { message: "Đã tải tài liệu lên", description: "AI đang đọc tài liệu để đưa vào hỏi đáp." }
      },
      error: (err) => {
        setPending(false)
        return `Tải lên không thành công: ${errorText(err)}`
      },
    })
  }

  return (
    <Modal
      onOpenChange={onClose}
      icon={Upload}
      title="Tải tài liệu"
      description={`PDF, DOCX, TXT, Markdown hoặc ảnh (PNG, JPG, WEBP), tối đa ${live.DOCUMENT_MAX_MB} MB. Ai xem được cuộc họp đều hỏi được nội dung tài liệu.`}
      dismissible={!pending}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Hủy
          </Button>
          <Button onClick={submit} disabled={pending}>
            {pending ? "Đang tải lên…" : "Tải lên"}
          </Button>
        </>
      }
    >
      <label
        htmlFor={inputId}
        className="flex cursor-pointer flex-col items-center gap-1.5 rounded-[14px] border-2 border-dashed border-input p-6.5 text-center font-semibold text-muted-foreground hover:border-primary hover:bg-primary-soft hover:text-primary-text"
      >
        <FileText className="size-7.5" />
        Chọn tài liệu
        <span className="font-mono text-xs font-normal">PDF · DOCX · TXT · MD · PNG · JPG · WEBP</span>
        {file && (
          <span className="font-mono text-xs text-primary-text">
            {file.name} · {fileSize(file.size)}
          </span>
        )}
      </label>
      <input
        id={inputId}
        type="file"
        accept={live.DOCUMENT_ACCEPT}
        className="sr-only"
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
      />
      {!meetingId && (
        <FormField label="Cuộc họp">
          <NativeSelect value={target} onChange={(e) => setTarget(e.target.value)}>
            {meetings.length === 0 && <option value="">Không có cuộc họp nào bạn sửa được</option>}
            {meetings.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title} · {getProject(m.projectId)?.name ?? "Cá nhân"} · {shortDate(m.date)}
              </option>
            ))}
          </NativeSelect>
        </FormField>
      )}
    </Modal>
  )
}

/**
 * Tài liệu đính kèm một cuộc họp thật (chế độ live). Quyền thêm/xoá do backend
 * quyết (ngang sửa biên bản); `canEdit` chỉ để ẩn nút với người chắc chắn không có.
 */
export function MeetingDocumentsPanel({ meeting, canEdit }: { meeting: Meeting; canEdit: boolean }) {
  const [docs, setDocs] = useState<live.MeetingDocument[] | null>(null)
  const [uploading, setUploading] = useState(false)
  const [confirming, setConfirming] = useState<string | null>(null)
  const [preview, setPreview] = useState<PreviewDoc | null>(null)

  const reload = useCallback(
    () =>
      live
        .listMeetingDocuments(meeting.id)
        .then(setDocs)
        .catch((err) => {
          setDocs([])
          toast.error("Không tải được danh sách tài liệu", { description: errorText(err) })
        }),
    [meeting.id]
  )

  useEffect(() => {
    void reload()
  }, [reload])

  const remove = (doc: live.MeetingDocument) => {
    setConfirming(null)
    live
      .deleteMeetingDocument(doc._id)
      .then(() => {
        toast.success("Đã xóa tài liệu", { description: doc.fileName })
        return reload()
      })
      .catch((err) => toast.error("Xóa tài liệu không thành công", { description: errorText(err) }))
  }

  return (
    <Panel>
      <PanelHeader title="Tài liệu" count={docs?.length ?? 0}>
        {canEdit && (
          <Button variant="soft" size="sm" onClick={() => setUploading(true)}>
            <Upload /> Tải tài liệu
          </Button>
        )}
      </PanelHeader>
      <RowList>
        {docs?.map((d) => (
          <div key={d._id} className={rowClass}>
            <FileText className="size-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <RowTitle title={`Xem trước ${d.fileName}`}>
                <button
                  type="button"
                  className="max-w-full truncate text-left hover:text-primary-text hover:underline"
                  onClick={() => setPreview({ id: d._id, name: d.fileName, meetingId: d.meetingId })}
                >
                  {d.fileName}
                </button>
              </RowTitle>
              <div className="font-mono text-[11.5px] text-muted-foreground">
                {fileSize(d.sizeBytes)}
                {d.createdAt && ` · ${shortDate(uploadedDay(d.createdAt))}`}
              </div>
            </div>
            {canEdit &&
              (confirming === d._id ? (
                <>
                  <Button variant="destructive" size="sm" onClick={() => remove(d)}>
                    Xóa
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setConfirming(null)}>
                    Hủy
                  </Button>
                </>
              ) : (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Xóa ${d.fileName}`}
                  title="Xóa tài liệu"
                  onClick={() => setConfirming(d._id)}
                >
                  <Trash2 />
                </Button>
              ))}
          </div>
        ))}
        {docs === null && <p className="px-4.5 py-3 text-muted-foreground">Đang tải…</p>}
        {docs?.length === 0 && <p className="px-4.5 py-3 text-muted-foreground">Chưa có tài liệu</p>}
      </RowList>
      {preview && <DocumentPreview doc={preview} onClose={() => setPreview(null)} />}
      {uploading && (
        <DocumentUploadDialog meetingId={meeting.id} onClose={() => setUploading(false)} onUploaded={() => void reload()} />
      )}
    </Panel>
  )
}
