import { ImageResponse } from "next/og"

import { SITE_NAME, SITE_TAGLINE } from "@/lib/site"

/*
 * Ảnh chia sẻ (Open Graph / Twitter) 1200×630 vẽ bằng ImageResponse của next/og,
 * không cần tệp ảnh hay thư viện thêm. Font mặc định của next/og (Geist) có đủ
 * dấu tiếng Việt. Dùng chung cho opengraph-image gốc và của trang /login.
 */

export const ogSize = { width: 1200, height: 630 }
export const ogAlt = `${SITE_NAME} · ${SITE_TAGLINE}`
export const ogContentType = "image/png"

const features = ["Phân tách người nói", "Biên bản tự động", "Task có nguồn", "Hỏi đáp có trích dẫn"]

export function ogImage({ heading }: { heading: string }) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "linear-gradient(135deg, #f3f6fc 0%, #e3ecff 55%, #c9dafd 100%)",
          color: "#141e3a",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              width: 76,
              height: 76,
              borderRadius: 22,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "linear-gradient(135deg, #8FB3FF 0%, #4C7CEB 100%)",
            }}
          >
            <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 17V7l4.5 6L12 7l3.5 6L20 7v10" />
            </svg>
          </div>
          <div style={{ fontSize: 44, letterSpacing: -1 }}>{SITE_NAME}</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 30, color: "#4C7CEB" }}>{SITE_TAGLINE}</div>
          <div style={{ fontSize: 68, lineHeight: 1.1, letterSpacing: -2, maxWidth: 980 }}>{heading}</div>
        </div>

        <div style={{ display: "flex", gap: 14 }}>
          {features.map((f) => (
            <div
              key={f}
              style={{
                display: "flex",
                padding: "12px 22px",
                borderRadius: 999,
                background: "#ffffff",
                border: "1px solid #d5e0f5",
                fontSize: 24,
              }}
            >
              {f}
            </div>
          ))}
        </div>
      </div>
    ),
    ogSize
  )
}
