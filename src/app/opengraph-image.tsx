import { ogAlt, ogContentType, ogImage, ogSize } from "@/components/brand/og-card"

/*
 * Ảnh chia sẻ mặc định cho mọi trang (dán link vào Zalo, Facebook, Slack...).
 * Không đọc dữ liệu theo request nên Next tạo sẵn một lần lúc build.
 */
export const alt = ogAlt
export const size = ogSize
export const contentType = ogContentType

export default function Image() {
  return ogImage({ heading: "Ghi chép thông minh. Hành động tức thì." })
}
