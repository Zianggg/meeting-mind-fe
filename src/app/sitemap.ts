import type { MetadataRoute } from "next"

import { SITE_URL } from "@/lib/site"

/**
 * /sitemap.xml: chỉ các trang công khai — trang giới thiệu "/", đăng nhập, đăng ký;
 * trang trong app cần đăng nhập, trang lời mời / đặt lại mật khẩu đi
 * kèm token riêng nên cũng không. Tạo sẵn lúc build (tĩnh).
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/login`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/register`, changeFrequency: "monthly", priority: 0.6 },
  ]
}
