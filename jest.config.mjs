import nextJest from "next/jest.js"

/**
 * Jest theo hướng dẫn của Next.js (node_modules/next/dist/docs/01-app/02-guides/testing/jest.md):
 * `next/jest` lo transform bằng SWC, mock CSS/ảnh/font, nạp next.config.ts và .env.
 */
// Cố định múi giờ: các hàm chuyển ngày giờ (adapters.ts) đọc giờ địa phương.
process.env.TZ = "Asia/Ho_Chi_Minh"

const createJestConfig = nextJest({ dir: "./" })

/** @type {import('jest').Config} */
const config = {
  testEnvironment: "jsdom",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  moduleNameMapper: {
    // Alias "@/..." trong tsconfig.json.
    "^@/(.*)$": "<rootDir>/src/$1",
  },
  testMatch: ["<rootDir>/src/**/__tests__/**/*.test.{ts,tsx}", "<rootDir>/src/**/*.test.{ts,tsx}"],
  clearMocks: true,
  restoreMocks: true,
  coverageProvider: "v8",
  // Thư mục logic chính: src/lib (nghiệp vụ, phân quyền, gọi API, chuyển đổi dữ liệu).
  collectCoverageFrom: [
    "src/lib/**/*.{ts,tsx}",
    // Hằng số nội dung: lời hướng dẫn cho chatbot (một chuỗi văn bản dài).
    "!src/lib/assistant/guide.ts",
    // Bảng nhãn/màu tĩnh và re-export thư viện, không có logic.
    "!src/lib/data/tasks.ts",
    "!src/lib/utils.ts",
    "!src/**/__tests__/**",
    "!src/**/*.test.{ts,tsx}",
  ],
  coverageReporters: ["text", "text-summary", "lcov"],
  coverageThreshold: {
    "./src/lib/": { statements: 50, lines: 50 },
  },
}

export default createJestConfig(config)
