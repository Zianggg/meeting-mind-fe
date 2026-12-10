"use client"

import { useEffect, useRef, useState } from "react"
import { Check, Mic, Play, RotateCcw, ShieldCheck, Square, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"

import { MicLevel, micAvailable } from "@/components/overlays/record-dialog"
import { PageHeader } from "@/components/shared/page-header"
import { Panel, PanelBody, PanelHeader } from "@/components/shared/panel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { voiceQualityMeta, voiceStatusMeta } from "@/components/settings/admin-settings"
import * as live from "@/lib/api/live"

/** Câu đọc mẫu: đủ dài và đủ âm khác nhau để vân giọng ổn định. */
const SENTENCES = [
  "Hôm nay tôi tham gia cuộc họp để cập nhật tiến độ dự án và thống nhất kế hoạch cho tuần tới.",
  "Tôi sẽ phụ trách phần việc được giao, kiểm tra lại số liệu và gửi báo cáo trước sáng thứ Sáu.",
  "Nếu gặp vướng mắc, tôi sẽ trao đổi ngay với cả nhóm để cùng tìm cách giải quyết sớm nhất.",
]
const MIN_SECONDS = 4
const MAX_SECONDS = 15

type Sample = { blob: Blob; url: string; seconds: number }

const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err))

/**
 * Đăng ký giọng nói: đọc ba câu mẫu, server tính vân giọng để gợi ý tên người
 * nói trong transcript các cuộc họp mình tham dự. Câu mẫu được lưu để admin
 * nghe và xác nhận; chỉ vân giọng đã xác nhận mới được dùng.
 */
export function VoiceSettings() {
  const [status, setStatus] = useState<live.VoiceStatus | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [enrolling, setEnrolling] = useState(false)
  const [consent, setConsent] = useState(false)
  const [samples, setSamples] = useState<(Sample | null)[]>(() => SENTENCES.map(() => null))
  const [active, setActive] = useState<number | null>(null)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const startedRef = useRef(0)

  useEffect(() => {
    live
      .voiceStatus()
      .then(setStatus)
      .catch((err) => setLoadError(errorText(err)))
  }, [])

  // Đồng hồ và tự dừng khi đọc quá lâu.
  useEffect(() => {
    if (active === null) return
    const id = setInterval(() => {
      // Mốc bắt đầu đặt trong onstart (chạy sau start một chút).
      if (!startedRef.current) return
      const seconds = (Date.now() - startedRef.current) / 1000
      setElapsed(seconds)
      if (seconds >= MAX_SECONDS) recorderRef.current?.stop()
    }, 200)
    return () => clearInterval(id)
  }, [active])

  const clearSamples = () =>
    setSamples((list) => {
      list.forEach((s) => s && URL.revokeObjectURL(s.url))
      return SENTENCES.map(() => null)
    })

  const record = async (index: number) => {
    if (!micAvailable()) return toast.error("Trình duyệt chỉ cho ghi âm trên trang HTTPS")
    let media: MediaStream
    try {
      media = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (err) {
      return toast.error("Không mở được micro", { description: errorText(err) })
    }
    const recorder = new MediaRecorder(media)
    const chunks: Blob[] = []
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data)
    }
    recorder.onstop = () => {
      media.getTracks().forEach((t) => t.stop())
      setStream(null)
      setActive(null)
      const seconds = (Date.now() - startedRef.current) / 1000
      if (seconds < MIN_SECONDS) {
        toast.error(`Mẫu ${index + 1} quá ngắn`, { description: "Đọc hết câu rồi mới bấm Dừng." })
        return
      }
      const blob = new Blob(chunks, { type: recorder.mimeType })
      setSamples((list) =>
        list.map((s, i) => {
          if (i !== index) return s
          if (s) URL.revokeObjectURL(s.url)
          return { blob, url: URL.createObjectURL(blob), seconds }
        })
      )
    }
    startedRef.current = 0
    recorder.onstart = () => {
      startedRef.current = Date.now()
    }
    recorder.start()
    recorderRef.current = recorder
    setElapsed(0)
    setStream(media)
    setActive(index)
  }

  const save = async () => {
    setSaving(true)
    try {
      const next = await live.enrollVoice(samples.map((s) => s!.blob))
      setStatus(next)
      setEnrolling(false)
      setConsent(false)
      clearSamples()
      toast.success("Đã lưu giọng nói", {
        description: "Admin workspace sẽ nghe và xác nhận; sau đó transcript gợi ý tên bạn khi nhận ra giọng.",
      })
    } catch (err) {
      toast.error("Chưa lưu được giọng nói", { description: errorText(err) })
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    try {
      setStatus(await live.deleteVoice())
      setConfirmDelete(false)
      toast.success("Đã xoá giọng nói", { description: "Vân giọng của bạn không còn được lưu." })
    } catch (err) {
      toast.error("Chưa xoá được", { description: errorText(err) })
    }
  }

  const ready = consent && samples.every(Boolean) && active === null && !saving

  return (
    <>
      <PageHeader title="Giọng nói của tôi" />

      <Panel className="mb-4">
        <PanelBody className="flex flex-wrap items-center gap-4">
          <span
            className={cn(
              "grid size-11 shrink-0 place-items-center rounded-2xl",
              status?.enrolled ? "bg-ok-soft text-ok" : "bg-muted text-muted-foreground"
            )}
          >
            {status?.enrolled ? <ShieldCheck className="size-5.5" /> : <Mic className="size-5.5" />}
          </span>
          <div className="min-w-0 flex-1">
            {loadError ? (
              <p className="text-bad">{loadError}</p>
            ) : !status ? (
              <p className="text-muted-foreground">Đang tải…</p>
            ) : status.enrolled ? (
              <>
                <b className="flex flex-wrap items-center gap-2">
                  Đã đăng ký giọng nói
                  {status.status && (
                    <Badge variant={voiceStatusMeta[status.status].tone}>
                      {status.status === "pending" ? "Chờ admin xác nhận" : voiceStatusMeta[status.status].label}
                    </Badge>
                  )}
                  {status.quality && <Badge variant={voiceQualityMeta[status.quality].tone}>{voiceQualityMeta[status.quality].label}</Badge>}
                </b>
                <p className="text-[13px] text-muted-foreground">
                  {status.sampleCount} mẫu · {Math.round(status.seconds ?? 0)} giây giọng nói
                  {!!status.learnedCount && ` · học thêm từ ${status.learnedCount} đoạn họp`} · cập nhật{" "}
                  {status.updatedAt ? new Date(status.updatedAt).toLocaleDateString("vi-VN") : ""}
                  {status.status === "rejected" && " · Admin chưa chấp nhận mẫu này, hãy ghi lại ở chỗ yên tĩnh."}
                </p>
              </>
            ) : (
              <>
                <b>Chưa đăng ký giọng nói</b>
                <p className="text-[13px] text-muted-foreground">
                  Transcript sẽ ghi bạn là “Người nói 1, 2…” cho tới khi có người gán tên.
                </p>
              </>
            )}
          </div>
          {status && !enrolling && (
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => setEnrolling(true)}>
                {status.enrolled ? "Đăng ký lại" : "Đăng ký giọng nói"}
              </Button>
              {status.enrolled &&
                (confirmDelete ? (
                  <>
                    <Button variant="destructive" onClick={remove}>
                      <Trash2 /> Xoá hẳn
                    </Button>
                    <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
                      Giữ lại
                    </Button>
                  </>
                ) : (
                  <Button variant="outline" onClick={() => setConfirmDelete(true)}>
                    <Trash2 /> Xoá giọng nói
                  </Button>
                ))}
            </div>
          )}
        </PanelBody>
      </Panel>

      {enrolling && (
        <Panel className="mb-4">
          <PanelHeader title="Đọc ba câu mẫu" />
          <PanelBody className="flex flex-col gap-3">
            <p className="text-[13px] text-muted-foreground">
              Ngồi chỗ yên tĩnh, đọc to và tự nhiên như khi họp. Mỗi câu khoảng 5–10 giây.
            </p>
            <ol className="flex flex-col gap-2.5">
              {SENTENCES.map((sentence, i) => {
                const sample = samples[i]
                const recording = active === i
                return (
                  <li
                    key={i}
                    className={cn(
                      "flex flex-wrap items-center gap-3 rounded-xl border px-3.5 py-3",
                      recording && "border-bad bg-bad-soft/40",
                      sample && !recording && "border-ok/40 bg-ok-soft/40"
                    )}
                  >
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-[12px] font-bold">
                      {sample && !recording ? <Check className="size-4 text-ok" /> : i + 1}
                    </span>
                    <p className="min-w-0 flex-1 basis-48 text-[14.5px] leading-relaxed">“{sentence}”</p>
                    {recording ? (
                      <div className="flex items-center gap-3">
                        <span className="text-bad">
                          <MicLevel stream={stream} bars={14} />
                        </span>
                        <span className="w-12 font-mono text-sm tabular-nums">{elapsed.toFixed(0)}s</span>
                        <Button variant="destructive" size="sm" onClick={() => recorderRef.current?.stop()}>
                          <Square /> Dừng
                        </Button>
                      </div>
                    ) : sample ? (
                      <div className="flex items-center gap-1.5">
                        <span className="mr-1 text-xs text-muted-foreground">{sample.seconds.toFixed(0)} giây</span>
                        <Button variant="soft" size="sm" onClick={() => new Audio(sample.url).play()}>
                          <Play /> Nghe lại
                        </Button>
                        <Button variant="ghost" size="sm" disabled={active !== null} onClick={() => record(i)} aria-label={`Ghi lại câu ${i + 1}`}>
                          <RotateCcw />
                        </Button>
                      </div>
                    ) : (
                      <Button variant="destructive" size="sm" disabled={active !== null} onClick={() => record(i)}>
                        <Mic /> Ghi câu {i + 1}
                      </Button>
                    )}
                  </li>
                )
              })}
            </ol>
            <label className="flex items-start gap-2.5 rounded-xl bg-muted px-3.5 py-3 text-[13px]">
              <Checkbox checked={consent} onCheckedChange={(c) => setConsent(!!c)} className="mt-0.5" />
              <span>
                Tôi đồng ý cho MeetingMind lưu <b>vân giọng</b> và các câu mẫu của tôi (dữ liệu sinh trắc học) để admin xác
                nhận và nhận ra tôi trong các cuộc họp tôi tham dự. Khi một đoạn nói được xác nhận là của tôi, hệ thống
                học thêm vân giọng từ đoạn đó (chỉ lưu vector, không lưu âm thanh). Tôi có thể xoá bất cứ lúc nào.
              </span>
            </label>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="outline"
                disabled={active !== null || saving}
                onClick={() => {
                  setEnrolling(false)
                  setConsent(false)
                  clearSamples()
                }}
              >
                Huỷ
              </Button>
              <Button disabled={!ready} onClick={save}>
                {saving ? "Đang xử lý giọng…" : "Lưu giọng nói"}
              </Button>
            </div>
          </PanelBody>
        </Panel>
      )}

      <Panel>
        <PanelHeader title="Giọng nói được dùng thế nào" />
        <PanelBody>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[13.5px] text-muted-foreground">
            <li>
              Sau mỗi cuộc họp có bạn tham dự, hệ thống so giọng từng “Người nói” với vân giọng của bạn. Đủ giống thì transcript
              ghi tên bạn ở dạng <b>gợi ý</b>, người sửa transcript xác nhận hoặc đổi lại.
            </li>
            <li>
              Lưu vân giọng (một dãy số) và các câu mẫu để admin workspace nghe, xác nhận. Chỉ giọng đã được xác nhận mới dùng để gợi ý
              tên.
            </li>
            <li>Chỉ dùng trong các cuộc họp bạn được mời; không dùng cho mục đích khác.</li>
            <li>Xoá giọng nói thì vân giọng và các câu mẫu bị xoá hẳn; các tên đã xác nhận trong transcript cũ vẫn giữ.</li>
          </ul>
          <div className="mt-3">
            <Badge>Kết quả nhận giọng tốt nhất khi micro phòng họp thu rõ từng người</Badge>
          </div>
        </PanelBody>
      </Panel>
    </>
  )
}
