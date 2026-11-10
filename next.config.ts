import type { NextConfig } from "next";

/**
 * API gateway (cổng vào duy nhất: kiểm tra token, giới hạn tần suất, chuyển tới
 * core-service). Đặt MM_API_URL=http://localhost:3010 để gọi thẳng core khi cần.
 */
const API_URL = process.env.MM_API_URL ?? "http://localhost:3000";

const nextConfig: NextConfig = {
  experimental: {
    // Hỏi đáp tri thức: Core chờ AI tới 60 s, proxy mặc định cắt ở 30 s.
    proxyTimeout: 65_000,
    // Tệp ghi âm cả buổi họp và tài liệu vượt mức mặc định 10 MB của proxy.
    proxyClientMaxBodySize: "200mb",
  },
  // Trình duyệt chỉ gọi /api/... cùng origin, Next chuyển tiếp tới gateway: khỏi cấu hình CORS.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_URL}/:path*` }];
  },
};

export default nextConfig;
