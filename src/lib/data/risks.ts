export type RiskAlert = {
  id: string
  title: string
  severity: "danger" | "warning"
  /** Quy tắc sinh ra cảnh báo — bắt buộc hiển thị (PROJECT_OVERVIEW 6.11). */
  rule: string
  /** Dữ liệu cụ thể đã kích hoạt quy tắc. */
  data: string
  project: string
  detectedAt: string
}

export const riskAlerts: RiskAlert[] = [
  {
    id: "r-overdue-q2",
    title: "Task quá hạn",
    severity: "danger",
    rule: "Deadline đã qua.",
    data: "Task “Phân tích dữ liệu Q2” hết hạn ngày 12/03/2026.",
    project: "Chiến lược Sản phẩm",
    detectedAt: "Hôm nay, 07:00",
  },
  {
    id: "r-blocked-kms",
    title: "Phụ thuộc chưa hoàn thành",
    severity: "warning",
    rule: "Task phụ thuộc chưa Done khi task chính còn ≤ 3 ngày tới hạn.",
    data: "“Mã hóa KMS tầng database” (SEC-104, hạn 15/10) đang chờ “Soạn thảo chính sách Zero-Trust RBAC” (SEC-99).",
    project: "Bảo mật SOC2 Type II & Compliance",
    detectedAt: "Hôm qua, 18:20",
  },
]
