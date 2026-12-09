import { ogAlt, ogContentType, ogImage, ogSize } from "@/components/brand/og-card"

/*
 * Trang /login tự đặt `openGraph` (tiêu đề, mô tả, url) nên không thừa hưởng ảnh
 * của tầng gốc (metadata gộp nông): đặt ảnh riêng ở đây. Tạo sẵn lúc build.
 */
export const alt = ogAlt
export const size = ogSize
export const contentType = ogContentType

export default function Image() {
  return ogImage({ heading: "Ghi chép thông minh. Hành động tức thì." })
}
