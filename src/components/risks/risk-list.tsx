import { Info, TriangleAlert } from "lucide-react"
import { cn } from "cn"

import { RiskAlertItem } from "@/components/risks/risk-alert-item"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { riskAlerts } from "@/lib/data/risks"

export function RiskList() {
  return (
    <section aria-labelledby="risk-heading" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="risk-heading"
          className="flex items-center gap-2.5 font-heading text-xl font-semibold tracking-tight"
        >
          <span aria-hidden className="size-2 rounded-full bg-destructive" />
          Cảnh báo rủi ro đang mở
        </h2>
        <p className="flex items-center gap-1.5 text-[13px] text-on-surface-variant">
          <Info className="size-4 text-primary" />
          AI không tự đổi deadline hay phân công — PM xác nhận, bỏ qua hoặc điều chỉnh.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {riskAlerts.map((alert) => {
          const danger = alert.severity === "danger"
          return (
            <Card
              key={alert.id}
              className={cn(
                "gap-0 p-5 sm:p-6",
                danger ? "ring-danger-container" : "ring-warning-border"
              )}
            >
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                <Badge variant={danger ? "danger" : "warning"} className="h-6 gap-1 px-2.5 font-semibold">
                  <TriangleAlert />
                  {danger ? "Nghiêm trọng" : "Cần chú ý"}
                </Badge>
                <span className="font-medium text-on-surface-variant">{alert.project}</span>
                <span className="text-outline">· Phát hiện {alert.detectedAt}</span>
              </div>
              <RiskAlertItem alert={alert} className="mt-4" />
            </Card>
          )
        })}
      </div>
    </section>
  )
}
