import type { MetadataRoute } from "next"

import { PRIVATE_PATHS, PUBLIC_PATHS, SITE_URL } from "@/lib/site"

/**
 * /robots.txt: chỉ trang giới thiệu, đăng nhập, đăng ký là công khai. Các trang trong app cần
 * đăng nhập (và đã gắn noindex ở layout nhóm (app)), API, route trợ lý, link có
 * token (lời mời, đặt lại mật khẩu) đều chặn crawl. Không dùng API theo request
 * nên Next tạo sẵn lúc build (tĩnh).
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: [...PUBLIC_PATHS],
      disallow: [...PRIVATE_PATHS],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  }
}
