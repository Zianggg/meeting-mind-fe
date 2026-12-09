# Giao diện MeetingMind chạy bằng container (máy chủ không có Node đủ mới, hoặc
# muốn FE chung mạng Docker với API gateway). Địa chỉ gateway được ghi vào bản
# build (next.config.ts đọc MM_API_URL lúc build), nên truyền bằng build arg.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG MM_API_URL=http://api-gateway:3000
# Mã xác minh Google Search Console, ghi vào thẻ meta của trang tĩnh lúc build (để trống thì không có thẻ).
ARG GOOGLE_SITE_VERIFICATION=
ENV MM_API_URL=$MM_API_URL GOOGLE_SITE_VERIFICATION=$GOOGLE_SITE_VERIFICATION NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-alpine
WORKDIR /app
# Route /assistant/chat kiểm tra token qua gateway lúc chạy, nên cần cả ở image chạy.
# Key của trợ lý (ANTHROPIC_API_KEY) truyền bằng biến môi trường của container, không ghi vào image.
ARG MM_API_URL=http://api-gateway:3000
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 MM_API_URL=$MM_API_URL
COPY --from=build --chown=node:node /app ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --retries=5 CMD wget -q -O /dev/null http://127.0.0.1:3000/login || exit 1
CMD ["npx", "next", "start", "-H", "0.0.0.0", "-p", "3000"]
