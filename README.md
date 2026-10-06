# MeetingMind — Frontend (mockup)

Giao diện web của MeetingMind dựng bằng **Next.js 16 (App Router) + shadcn/ui (Radix, preset Nova) + Tailwind CSS v4**.
Hiện là bản **mockup**: toàn bộ dữ liệu là dữ liệu giả trong `src/lib/data/`, chưa gọi API.

Tài liệu nghiệp vụ: `../PROJECT_OVERVIEW.md`, `../ARCHITECTURE.md`, `../DESIGN_SYSTEM.md`.

## Chạy dự án

```bash
npm install
npm run dev      # http://localhost:3000 → tự chuyển tới /login
npm run build    # build production (các trang đều được prerender tĩnh)
npm run lint
```

Bấm **Đăng nhập** (form đã điền sẵn) để vào workspace.

## Màn hình

| Route | Màn hình | Ghi chú |
| --- | --- | --- |
| `/login`, `/register` | Đăng nhập / Đăng ký | Kiểm tra form, ẩn/hiện mật khẩu, nút Google/Microsoft giả lập |
| `/dashboard` | Dashboard | Duyệt nhanh đề xuất AI, xác nhận/bỏ qua cảnh báo |
| `/meetings` | Danh sách cuộc họp | Tìm kiếm không dấu, chọn nhiều dòng |
| `/meetings/[id]` | Chi tiết cuộc họp | Đồng hồ REC chạy thật, tạm dừng, gán tên người nói, ghi chú gắn mốc, kết thúc → 4 bước xử lý AI |
| `/members` | Thành viên & Phân quyền | Lọc theo quyền/phòng ban/trạng thái, mời thành viên, sửa quyền |
| `/projects` | Quản lý dự án | Lọc theo nhóm, tìm kiếm, đổi lưới/danh sách |
| `/review`, `/tasks`, `/risks` | Hàng đợi duyệt AI & Task Board | 3 tab dùng chung state: duyệt đề xuất ở `/review` thì task xuất hiện ngay trong Task Board |
| `/notebook`, `/chat`, `/settings` | Trang giữ chỗ | Chưa có trong bộ design |

Cuộc họp đang ghi âm trong design: `/meetings/kien-truc-sprint-23` (nút **Ghi âm** trên sidebar).
Cuộc họp đã xử lý xong, ví dụ: `/meetings/dieu-hanh-q3`.

## Cấu trúc

```text
src/
  app/
    (auth)/            login, register + layout 2 cột
    (app)/             các trang trong workspace (sidebar + topbar)
      (review)/        review, tasks, risks + layout giữ state chung
  components/
    ui/                component shadcn (đã tùy biến: button, badge, card, progress, sidebar…)
    layout/            app-shell, app-sidebar, app-topbar
    shared/            stat-card, page-header, user-avatar, icon-tile, rag-banner…
    dashboard/ meetings/ members/ projects/ review/ risks/ meeting-detail/ auth/
  hooks/               use-media-query, use-mobile
  lib/
    data/              dữ liệu mock theo từng màn
    navigation.ts      cấu hình menu sidebar
    tones.ts           màu avatar (một nơi duy nhất)
    text.ts            tìm kiếm tiếng Việt không dấu
```

## Quy ước giao diện

- **Màu chỉ dùng qua token** khai báo trong `src/app/globals.css` (`bg-surface-low`, `text-on-surface-variant`, `bg-danger-container`…). Không viết mã màu trong component, trừ logo của bên thứ ba.
- Bảng màu lấy theo **ảnh design** (xanh dương, kiểu Material 3: primary `#006194`, nền `#F8F9FF`).
  `DESIGN_SYSTEM.md` mô tả nền ngả xanh lá — hai nguồn đang khác nhau, cần chốt một.
- Font: Plus Jakarta Sans (tiêu đề), Inter (nội dung), JetBrains Mono (mốc thời gian, mã task) — đều có subset tiếng Việt.
- Responsive: sidebar đầy đủ từ 1280px, thu thành thanh icon ở 1024–1279px, thành menu trượt dưới 1024px (theo `DESIGN_SYSTEM.md` mục 3).
- Thao tác chưa có màn hình gọi `notInMockup()` (`src/lib/mockup.ts`) để hiện thông báo thay vì im lặng.
- Next.js 16: `params` của page là Promise — dùng `PageProps<"/route/[id]">` và `await params`.
