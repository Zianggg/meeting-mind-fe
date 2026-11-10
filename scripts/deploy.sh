#!/usr/bin/env bash
# Build và khởi động lại giao diện web trên máy chủ (pm2), từ commit đang checkout.
#
#   bash scripts/deploy.sh
#
# GitHub Actions (.github/workflows/deploy.yml) gọi script này trên self-hosted
# runner. Cổng chạy giữ theo tiến trình pm2 đang có; lần đầu thì dùng PORT
# (mặc định 3002). /api được Next chuyển tiếp tới core-service (next.config.ts).
set -euo pipefail
cd "$(dirname "$0")/.."

APP=${PM2_APP:-meetingmind-fe}
PORT=${PORT:-3002}

# Runner chạy không qua shell đăng nhập nên chưa có node của nvm trong PATH.
export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
# shellcheck disable=SC1091
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"

npm ci --no-audit --no-fund
npm run build

if pm2 describe "$APP" >/dev/null 2>&1; then
    pm2 reload "$APP" --update-env
    # Lấy cổng thật của tiến trình đang chạy để kiểm tra.
    args=$(pm2 jlist | node -e 'const a=JSON.parse(require("fs").readFileSync(0));const p=a.find(x=>x.name===process.argv[1]);console.log((p&&p.pm2_env.args||[]).join(" "))' "$APP")
    PORT=$(echo "$args" | grep -oE -- '-p [0-9]+' | awk '{print $2}' | tail -1)
    PORT=${PORT:-3002}
else
    pm2 start npm --name "$APP" -- start -- -p "$PORT"
fi
pm2 save >/dev/null

for _ in $(seq 1 30); do
    code=$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:$PORT/login" || true)
    [ "$code" = 200 ] && break
    sleep 2
done
if [ "$code" != 200 ]; then
    echo "Giao diện chưa phản hồi ở cổng $PORT (HTTP $code)" >&2
    pm2 logs "$APP" --lines 60 --nostream >&2
    exit 1
fi
echo "Giao diện chạy ở cổng $PORT"
