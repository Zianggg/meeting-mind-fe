/**
 * Thông tin công khai của site dùng cho SEO: metadataBase, sitemap, robots, ảnh
 * chia sẻ. Đặt NEXT_PUBLIC_SITE_URL khi chạy ở tên miền khác (vd. bản thử).
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://meetingmind.ript.vn").replace(/\/+$/, "")

export const SITE_NAME = "MeetingMind"

export const SITE_TAGLINE = "Trợ lý cuộc họp AI cho tiếng Việt"

export const SITE_DESCRIPTION =
  "Trợ lý cuộc họp AI: phiên âm tiếng Việt, phân tách người nói, biên bản tự động, đầu việc có nguồn kiểm chứng và hỏi đáp trên dữ liệu cuộc họp."

/** Trang công khai, cho máy tìm kiếm lập chỉ mục (còn lại đều cần đăng nhập). */
export const PUBLIC_PATHS = ["/", "/login", "/register"] as const

/**
 * Mã xác minh Google Search Console (thẻ meta google-site-verification). Đọc lúc
 * build vì layout gốc là trang tĩnh: truyền bằng build arg GOOGLE_SITE_VERIFICATION.
 */
export const GOOGLE_SITE_VERIFICATION = process.env.GOOGLE_SITE_VERIFICATION?.trim() || undefined

/** Đường dẫn chỉ dành cho người đã đăng nhập hoặc mang token riêng: không cho crawl. */
export const PRIVATE_PATHS = [
  "/api/",
  "/assistant/",
  "/dashboard",
  "/meetings",
  "/projects",
  "/record",
  "/work",
  "/knowledge",
  "/settings",
  "/invite",
  "/reset-password",
] as const
