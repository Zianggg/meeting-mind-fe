import type { NextConfig } from "next";

/** core-service; đổi sang api-gateway bằng biến môi trường khi cần. */
const API_URL = process.env.MM_API_URL ?? "http://localhost:3010";

const nextConfig: NextConfig = {
  // Trình duyệt chỉ gọi /api/... cùng origin, Next chuyển tiếp tới backend: khỏi cấu hình CORS.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_URL}/:path*` }];
  },
};

export default nextConfig;
