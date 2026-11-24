"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Mic, Play, RotateCcw } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"

import { ProjectOptions } from "@/components/overlays/meeting-dialogs"
import { FormField, InfoCard, Modal } from "@/components/overlays/modal"
import { useRecording } from "@/components/providers/recording-store"
import { useWorkspace } from "@/components/providers/workspace-store"
import { DateTile } from "@/components/shared/labels"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import * as live from "@/lib/api/live"
import { TODAY } from "@/lib/data/meetings"
import { ME } from "@/lib/data/people"
import { getProject } from "@/lib/data/projects"
import { nowTime } from "@/lib/format"

const TEST_SECONDS = 3

/**
 * Trình duyệt chỉ cho dùng micro trên trang an toàn (HTTPS hoặc localhost): mở
 * bằng http://<IP> thì navigator.mediaDevices không tồn tại.
 */
const NO_MIC_HTTP =
  "Trình duyệt chỉ cho ghi âm trên trang HTTPS. Mở MeetingMind qua địa chỉ https:// (tên miền), hoặc dùng \"Tải tệp ghi âm\"."

export const micAvailable = () => typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia

/** Mức âm thật của micro, vẽ thành cột chạy từ phải sang trái. */
/**
 * Tên micro gọn để danh sách chọn không tràn khỏi hộp thoại: bỏ phần mô tả phần cứng
 * trong ngoặc ("Microphone Array (2- Intel® Smart Sound…)" → "Microphone Array"),
 * cắt còn 40 ký tự; tên đầy đủ vẫn xem được khi rê chuột (title).
 */
export function micLabel(label: string, index: number) {
  const short = label.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim()
  const name = short || label.trim() || `Micro ${index + 1}`
  return name.length > 40 ? `${name.slice(0, 39)}…` : name
}

export function MicLevel({ stream, bars = 24 }: { stream: MediaStream | null; bars?: number }) {
  const [levels, setLevels] = useState<number[]>(() => Array(bars).fill(0))
  useEffect(() => {
    if (!stream) return
    const ctx = new AudioContext()
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 1024
    ctx.createMediaStreamSource(stream).connect(analyser)
    const buffer = new Float32Array(analyser.fftSize)
    const id = setInterval(() => {
      analyser.getFloatTimeDomainData(buffer)
      const rms = Math.sqrt(buffer.reduce((sum, v) => sum + v * v, 0) / buffer.length)
      // Giọng nói thường quanh 0,02–0,2 RMS: phóng lên cho dễ thấy.
      setLevels((l) => [...l.slice(1), Math.min(1, rms * 6)])
    }, 100)
    return () => {
      clearInterval(id)
      void ctx.close()
    }
  }, [stream])
  return (
    <div className="flex h-7 items-end gap-0.75" aria-hidden>
      {levels.map((v, i) => (
        <i key={i} className="w-1.25 rounded-[2px] bg-current transition-[height]" style={{ height: `${Math.max(12, v * 100)}%` }} />
      ))}
    </div>
  )
}

/**
 * Bắt đầu ghi âm: chọn micro, nghe thử, rồi vào màn ghi âm. Có `meetingId` thì
 * ghi cho cuộc họp đang mở; không có thì là ghi âm nhanh — tạo cuộc họp trực
 * tiếp mới (đặt tên, chọn dự án) rồi ghi ngay.
 */
export function RecordDialog({ meetingId, onClose }: { meetingId?: string; onClose: () => void }) {
  const router = useRouter()
  const { meetings, reloadWorkspace } = useWorkspace()
  const meeting = meetingId ? meetings.find((m) => m.id === meetingId) : undefined
  const recording = useRecording()
  const [quickTitle, setQuickTitle] = useState(() => `Ghi âm nhanh ${nowTime()}`)
  const [quickProject, setQuickProject] = useState("")
  const [creating, setCreating] = useState(false)
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [deviceId, setDeviceId] = useState("")
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [micError, setMicError] = useState<string | null>(null)
  const [test, setTest] = useState<"idle" | "recording" | "ready">("idle")
  const [testUrl, setTestUrl] = useState<string | null>(null)
  const playerRef = useRef<HTMLAudioElement | null>(null)
  const supported = micAvailable()

  // Mở micro đang chọn để hiện mức âm và thu thử; đóng hộp thoại hoặc đổi micro thì tắt.
  useEffect(() => {
    if (!micAvailable()) return
    let opened: MediaStream | null = null
    let cancelled = false
    navigator.mediaDevices
      .getUserMedia({ audio: deviceId ? { deviceId: { exact: deviceId } } : true })
      .then(async (s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop())
        opened = s
        setStream(s)
        setMicError(null)
        // Tên micro chỉ đọc được sau khi người dùng đã cho phép dùng micro.
        setDevices((await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audioinput"))
      })
      .catch((err) => {
        if (!cancelled) setMicError(err instanceof Error ? err.message : String(err))
      })
    return () => {
      cancelled = true
      opened?.getTracks().forEach((t) => t.stop())
    }
  }, [deviceId])

  useEffect(() => () => void (testUrl && URL.revokeObjectURL(testUrl)), [testUrl])

  if (meetingId && !meeting) return null
  const project = meeting ? getProject(meeting.projectId) : undefined

  const recordTest = () => {
    if (!stream) return
    const recorder = new MediaRecorder(stream)
    const chunks: Blob[] = []
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data)
    recorder.onstop = () => {
      setTestUrl(URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType })))
      setTest("ready")
    }
    recorder.start()
    setTest("recording")
    setTimeout(() => recorder.state !== "inactive" && recorder.stop(), TEST_SECONDS * 1000)
  }

  const playTest = () => {
    if (!testUrl) return
    playerRef.current?.pause()
    playerRef.current = new Audio(testUrl)
    playerRef.current.play().catch(() => toast.error("Không phát được bản thu thử"))
  }

  const start = async () => {
    playerRef.current?.pause()
    const picked = devices.find((d) => d.deviceId === deviceId)
    const label = picked ? micLabel(picked.label, devices.indexOf(picked)) : "Micro mặc định của máy"
    let target = meeting
    if (!target) {
      if (!quickTitle.trim()) return toast.error("Đặt tên cho cuộc họp")
      setCreating(true)
      try {
        const id = await live.createMeeting({
          title: quickTitle.trim(),
          projectId: quickProject || null,
          when: `${TODAY}T${nowTime()}`,
          sourceType: "in_person",
          participantIds: [ME],
        })
        target = (await reloadWorkspace()).find((m) => m.id === id)
      } catch (err) {
        toast.error("Không tạo được cuộc họp", { description: err instanceof Error ? err.message : String(err) })
      } finally {
        setCreating(false)
      }
      if (!target) return
    }
    recording.prepare(target, deviceId, label)
    onClose()
    router.push("/record")
  }

  return (
    <Modal
      onOpenChange={onClose}
      icon={Mic}
      tone="bad"
      title={meeting ? "Bắt đầu ghi âm" : "Ghi âm nhanh"}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button variant="destructive" onClick={start} disabled={!supported || !!micError || recording.busy || creating}>
            {creating ? "Đang tạo cuộc họp…" : "Vào màn ghi âm"}
          </Button>
        </>
      }
    >
      {meeting ? (
        <InfoCard icon={<DateTile date={meeting.date} />}>
          <b>{meeting.title}</b>
          <br />
          <span className="text-muted-foreground">
            {project?.name ?? "Cá nhân"} · {meeting.time}
          </span>
        </InfoCard>
      ) : (
        <>
          <FormField label="Tên cuộc họp">
            <Input value={quickTitle} onChange={(e) => setQuickTitle(e.target.value)} autoFocus />
          </FormField>
          <FormField label="Dự án">
            <NativeSelect className="w-full" value={quickProject} onChange={(e) => setQuickProject(e.target.value)}>
              <ProjectOptions />
            </NativeSelect>
          </FormField>
        </>
      )}

      <FormField label="Micro">
        <NativeSelect className="w-full" value={deviceId} onChange={(e) => setDeviceId(e.target.value)}>
          <option value="">Micro mặc định của máy</option>
          {devices
            .filter((d) => d.deviceId && d.deviceId !== "default")
            .map((d, i) => (
              <option key={d.deviceId} value={d.deviceId} title={d.label}>
                {micLabel(d.label, i)}
              </option>
            ))}
        </NativeSelect>
      </FormField>

      {!supported ? (
        <p className="rounded-[14px] bg-bad-soft px-3.5 py-3 text-[13px] text-bad">{NO_MIC_HTTP}</p>
      ) : micError ? (
        <p className="rounded-[14px] bg-bad-soft px-3.5 py-3 text-[13px] text-bad">
          Không mở được micro: {micError}. Kiểm tra trình duyệt đã được cho phép dùng micro (biểu tượng ổ khoá cạnh thanh địa chỉ).
        </p>
      ) : (
        <div className="flex items-center gap-3 rounded-[14px] bg-muted px-3.5 py-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ok text-white">
            <Mic className="size-4.5" />
          </span>
          <div className="min-w-0 flex-1">
            <b className="text-[13px]">Kiểm tra micro</b>
            <div className={cn(stream ? "text-ok" : "text-faint")}>
              <MicLevel stream={stream} />
            </div>
          </div>
          {test === "idle" && (
            <Button variant="soft" size="sm" onClick={recordTest} disabled={!stream}>
              ● Thu thử {TEST_SECONDS}s
            </Button>
          )}
          {test === "recording" && (
            <Button variant="soft" size="sm" disabled>
              Đang thu…
            </Button>
          )}
          {test === "ready" && (
            <div className="flex gap-1.5">
              <Button variant="soft" size="sm" onClick={playTest}>
                <Play /> Nghe thử
              </Button>
              <Button variant="ghost" size="sm" onClick={recordTest} aria-label="Thu lại">
                <RotateCcw />
              </Button>
            </div>
          )}
        </div>
      )}

      <p className="text-[12.5px] text-muted-foreground">
        Nên thông báo cho người tham dự trước khi ghi âm. Bản ghi được tải lên khi bạn bấm kết thúc; đóng tab giữa chừng sẽ mất
        bản ghi.
      </p>
    </Modal>
  )
}
