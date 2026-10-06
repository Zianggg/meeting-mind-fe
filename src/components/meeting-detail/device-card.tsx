"use client"

import { Mic } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"

import { useSession } from "@/components/meeting-detail/session-context"
import { IconTile } from "@/components/shared/icon-tile"
import { Card } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { recordingDevices } from "@/lib/data/live-meeting"

/** Biên độ tương đối của từng vạch; các vạch cuối là mức tín hiệu tốt (xanh lá). */
const GAIN_BARS = [0.55, 0.85, 0.35, 0.7, 1, 0.6, 0.4, 0.75, 0.9, 1, 0.8, 0.5]
const STRONG_FROM = 8

export function DeviceCard() {
  const { status, paused } = useSession()
  if (status !== "recording") return null

  return (
    <Card className="flex-col gap-4 p-4 sm:p-5 md:flex-row md:items-center">
      <div className="flex min-w-0 items-center gap-3">
        <IconTile icon={Mic} />
        <div className="min-w-0">
          <p
            id="device-label"
            className="text-[11px] font-semibold tracking-wider text-outline uppercase"
          >
            Thiết bị thu âm
          </p>
          <Select
            defaultValue={recordingDevices[0].id}
            onValueChange={(value) =>
              toast.success("Đã chuyển thiết bị thu âm", {
                description: recordingDevices.find((device) => device.id === value)?.label,
              })
            }
          >
            <SelectTrigger
              aria-labelledby="device-label"
              className="h-auto max-w-full border-0 px-0 py-0.5 text-sm font-medium text-foreground focus-visible:ring-2"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {recordingDevices.map((device) => (
                <SelectItem key={device.id} value={device.id}>
                  {device.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-1 items-center gap-3 md:justify-end">
        <span className="text-xs text-outline">Gain:</span>
        <div
          role="meter"
          aria-label="Mức tín hiệu micro"
          aria-valuemin={-60}
          aria-valuemax={0}
          aria-valuenow={-6}
          aria-valuetext="-6 dB, tín hiệu tốt"
          className="flex h-9 max-w-sm flex-1 items-center gap-1 rounded-lg bg-surface-low px-3"
        >
          {GAIN_BARS.map((scale, index) => (
            <span
              key={index}
              className={cn(
                "h-5 w-1 origin-center rounded-full motion-safe:animate-equalize",
                index >= STRONG_FROM ? "bg-success-strong" : index % 3 === 1 ? "bg-tertiary" : "bg-primary-container",
                paused && "opacity-40 [animation-play-state:paused]"
              )}
              style={{ transform: `scaleY(${scale})`, animationDelay: `${index * 0.09}s` }}
            />
          ))}
        </div>
        <span className="font-mono text-xs font-semibold text-success">-6 dB</span>
      </div>
    </Card>
  )
}
