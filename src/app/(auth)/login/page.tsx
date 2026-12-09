import type { Metadata } from "next"

import { LoginForm } from "@/components/auth/login-form"
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, SITE_URL } from "@/lib/site"

const description =
  "Đăng nhập MeetingMind: ghi âm và phiên âm cuộc họp tiếng Việt, tự tạo biên bản, trích xuất đầu việc có nguồn kiểm chứng và hỏi đáp trên dữ liệu cuộc họp."

/**
 * /login là trang vào công khai ("/" chuyển hướng về đây) nên mang metadata SEO
 * đầy đủ: canonical không kèm `?invite=`, Open Graph riêng (ảnh ở opengraph-image.tsx).
 */
export const metadata: Metadata = {
  title: "Đăng nhập",
  description,
  alternates: { canonical: "/login" },
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: SITE_NAME,
    url: "/login",
    title: `Đăng nhập ${SITE_NAME} · ${SITE_TAGLINE}`,
    description,
  },
}

/** Dữ liệu có cấu trúc (schema.org) mô tả ứng dụng cho máy tìm kiếm. Nội dung tĩnh, vẫn thoát "<" theo khuyến nghị của Next. */
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: SITE_NAME,
  url: `${SITE_URL}/login`,
  description: SITE_DESCRIPTION,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  inLanguage: "vi",
}

/** `?invite=` từ link mời trong email: đăng nhập / đăng ký xong thì vào workspace được mời. */
export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { invite } = await searchParams
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <LoginForm invite={typeof invite === "string" ? invite : undefined} />
    </>
  )
}
