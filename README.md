# MeetingMind — Frontend

Giao diện web của MeetingMind: **Next.js 16 (App Router) + React 19 + TypeScript strict + Tailwind CSS 4 + shadcn/ui**,
state toàn cục bằng **Zustand**, kiểm thử bằng **Jest + React Testing Library**. Dữ liệu lấy từ backend NestJS
(repo [Dinhh-Chan/meetingmind](https://github.com/Dinhh-Chan/meetingmind)) qua API gateway.
Bản đang chạy: https://meetingmind.ript.vn

## Cài đặt & chạy

Cần Node.js 22 và backend đang chạy (`docker compose up -d --build` ở repo backend, xem README bên đó).

```bash
npm install
cp .env.example .env.local   # sửa MM_API_URL nếu gateway không ở http://localhost:3000
npm run dev                  # http://localhost:3001 → /login
```

| Lệnh | Việc |
| --- | --- |
| `npm run build` · `npm start` | Build production rồi chạy |
| `npm run lint` | ESLint |
| `npm test` | Jest + React Testing Library (137 ca) |
| `npm run test:coverage` | Kèm độ phủ `src/lib`, ngưỡng tối thiểu 50% (`jest.config.mjs`) |

Biến môi trường: xem [`.env.example`](.env.example) — `MM_API_URL`, `NEXT_PUBLIC_SITE_URL`, `ANTHROPIC_API_KEY`,
`ASSISTANT_MODEL`.

## Tài khoản demo

Chạy script seed ở repo backend (`docker compose exec -e SEED_DEMO=1 core-service npm run seed:demo`) để có workspace
**MeetingMind Demo** với 5 tài khoản, mật khẩu chung `Demo@2026`:

| Vai trò | Email |
| --- | --- |
| Quản trị viên workspace (Owner) | `admin@demo.meetingmind.vn` |
| PM dự án | `pm@demo.meetingmind.vn` |
| Thành viên | `member@demo.meetingmind.vn`, `member2@demo.meetingmind.vn` |
| Người xem / khách hàng | `viewer@demo.meetingmind.vn` |

## Nối backend

FE gọi `/api/...`; Next chuyển tiếp tới API gateway (`next.config.ts`, mặc định `http://localhost:3000`, đổi bằng
`MM_API_URL`). Gateway kiểm JWT, giới hạn tần suất rồi chuyển tới core-service. Phiên đăng nhập lưu ở `localStorage`
(`mm_session`), gặp 401 thì tự gọi `/auth/refresh`. Lời gọi API nằm ở `src/lib/api/client.ts` và `src/lib/api/live.ts`,
chuyển DTO sang kiểu giao diện ở `src/lib/api/adapters.ts` (có type guard kiểm dữ liệu ở biên API).

| Màn hình / thao tác | API |
| --- | --- |
| Đăng nhập · đăng ký (tạo workspace) · đổi mật khẩu | `/auth/login`, `/auth/register`, `POST /workspace`, `PUT /user/me/password` |
| Danh sách cuộc họp, dự án, người, task, đề xuất | `GET /me/meetings · projects · members · tasks · review-items` |
| Tạo cuộc họp (agenda, người tham dự) | `POST /workflow/meetings` |
| Tải tệp ghi âm → phiên âm | `POST /media-file/upload` → `POST /meeting-processing/transcribe` |
| Chi tiết: thông tin, transcript, ghi chú, biên bản | `/workflow/meetings/:id/info · notes`, `/transcript-*`, `/minutes-version` |
| Gửi duyệt / duyệt / trả về / mở nháp mới biên bản | `POST /workflow/meetings/:id/minutes/{submit,approve,reject,new-draft}` |
| Duyệt / loại / sửa đề xuất AI (duyệt sinh task) | `POST /workflow/review-items/:id/{approve,reject}`, `PUT /workflow/review-items/:id` |
| Task: đổi trạng thái, giao người, hạn, bình luận | `PUT /workflow/tasks/:id`, `/workflow/tasks/:id/comments` |
| Gắn tên người nói · ghi chú "Dùng cho biên bản" | `POST /workflow/meetings/:id/speakers`, `POST /workflow/notes/:id/toggle-minutes` |
| Dự án mới · thêm thành viên | `POST /project`, `POST /workflow/members/invite` |
| Mời Bot vào Google Meet | `POST /workflow/meetings/:id/bot` |
| Hỏi đáp tri thức | `POST /workflow/knowledge/ask` |

## Phân quyền trên giao diện

Quyền = vai trò workspace (Owner/Admin/Member/Viewer) × vai trò trong từng dự án (PM/Member/Viewer) × quan hệ với bản
ghi (người tạo, người duyệt, người được giao) — `src/lib/permissions.ts`. Giao diện chỉ là lớp hiển thị; backend kiểm
lại bằng Guard và PermissionService.

Một số quy tắc từ tài liệu đã thể hiện trên giao diện:

- Ghi chú cá nhân chỉ chủ sở hữu thấy và chỉ vào biên bản khi bật "Dùng cho biên bản" (§6.7).
- Đề xuất AI thiếu người/hạn được để trống và đánh dấu; chỉ đề xuất **đã duyệt** mới thành task (§6.9).
- Gắn lại người nói không đổi người được giao, chỉ đánh dấu task trích đoạn đó là "cần rà soát" (§6.5).
- Hỏi đáp lọc quyền **trước** khi trả lời: hỏi về dự án không có quyền → "Chưa đủ thông tin…" (§6.12).
- Được giao task không có nghĩa được xem transcript nguồn (§13.6). Ghi âm cá nhân chỉ người tạo xem được.
- Biên bản đã duyệt không sửa trực tiếp, phải mở bản nháp mới (§13.5).

## Màn hình

Ảnh chụp từ bản build production, giao diện sáng, 1440×900, nằm trong [`docs/screenshots/`](docs/screenshots/).
Dữ liệu demo cố định ngày hôm nay là **08/10/2026** (`DEMO_TODAY`). Cuộc họp nên thử: `m-9` (Sprint review, đủ
transcript/biên bản/đề xuất), `m-30` (họp hôm nay — bấm "Bắt đầu ghi âm"), `m-6` (đang xử lý), `m-8` (lỗi).

### Danh sách màn hình

| # | Nhóm | Màn hình | Route | Vai trò xem được | Nội dung chính | Ảnh |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Xác thực | Đăng nhập | `/login` | — | Form đăng nhập, chọn vai trò demo, SSO Google/Microsoft | [xem](docs/screenshots/01-login.png) |
| 2 | Xác thực | Đăng ký | `/register` | — | Tạo tài khoản và workspace | [xem](docs/screenshots/02-register.png) |
| 3 | Tổng quan | Tổng quan — PM | `/dashboard` | PM | Cuộc họp tiếp theo, KPI, chờ duyệt, cảnh báo, task theo trạng thái | [xem](docs/screenshots/03-dashboard-pm.png) |
| 4 | Tổng quan | Tổng quan — Thành viên | `/dashboard` | Thành viên | Việc của tôi, hạn trong 7 ngày, lịch họp của tôi | [xem](docs/screenshots/04-dashboard-member.png) |
| 5 | Tổng quan | Tổng quan — Admin | `/dashboard` | Admin | Thành viên, dự án, mẫu giọng chờ, tích hợp, nhật ký, dung lượng | [xem](docs/screenshots/05-dashboard-admin.png) |
| 6 | Tổng quan | Cuộc họp được mời | `/invited` | Khách mời | Chỉ tài liệu được chia sẻ riêng | [xem](docs/screenshots/06-invited-guest.png) |
| 7 | Cuộc họp | Tất cả cuộc họp | `/meetings` | Mọi vai trò (trừ khách) | Tìm, lọc dự án/hình thức/thời gian/trạng thái, phân trang | [xem](docs/screenshots/07-meetings-all.png) |
| 8 | Cuộc họp | Lịch họp sắp tới | `/meetings/upcoming` | Mọi vai trò (trừ khách) | Sắp theo giờ họp | [xem](docs/screenshots/08-meetings-upcoming.png) |
| 9 | Cuộc họp | Chờ duyệt biên bản | `/meetings/pending` | PM, Admin | Cuộc họp có biên bản nháp/chờ duyệt | [xem](docs/screenshots/09-meetings-pending.png) |
| 10 | Cuộc họp | Đã hoàn tất · Ghi âm cá nhân | `/meetings/completed`, `/meetings/personal` | Mọi vai trò (trừ khách) | Cùng bố cục danh sách | — |
| 11 | Cuộc họp | Đang xử lý | `/meetings/processing` | Mọi vai trò (trừ khách) | Tiến trình tải lên · STT · phân tích, lỗi và tải lại tệp | [xem](docs/screenshots/10-meetings-processing.png) |
| 12 | Chi tiết cuộc họp | Thông tin | `/meetings/m-1` | Mọi vai trò (trừ khách) | Agenda, task tồn mang sang, người tham dự, tài liệu | [xem](docs/screenshots/11-meeting-overview.png) |
| 13 | Chi tiết cuộc họp | Transcript | `/meetings/m-9` | Mọi vai trò (trừ khách) | Phát lại, tìm trong transcript, gắn tên người nói chưa xác định | [xem](docs/screenshots/12-meeting-transcript.png) |
| 14 | Chi tiết cuộc họp | Ghi chú | `/meetings/m-9?tab=notes` | Mọi vai trò (trừ khách) | Ghi chú chia sẻ/cá nhân, bật “Dùng cho biên bản” | [xem](docs/screenshots/13-meeting-notes.png) |
| 15 | Chi tiết cuộc họp | Biên bản | `/meetings/m-9?tab=minutes` | Duyệt: PM, Admin | Nháp → chờ duyệt → đã duyệt, phiên bản, nguồn theo mốc thời gian | [xem](docs/screenshots/14-meeting-minutes.png) |
| 16 | Chi tiết cuộc họp | Task (đề xuất AI) | `/meetings/m-9?tab=tasks` | Duyệt: PM, Admin | Đề xuất cạnh câu nguồn; duyệt, sửa, yêu cầu làm rõ, loại, gộp | [xem](docs/screenshots/15-meeting-tasks.png) |
| 17 | Chi tiết cuộc họp | Đang xử lý bản ghi | `/meetings/m-6` | Mọi vai trò (trừ khách) | Chưa có transcript khi chưa xử lý xong | [xem](docs/screenshots/16-meeting-processing.png) |
| 18 | Chi tiết cuộc họp | Xử lý lỗi | `/meetings/m-8` | Mọi vai trò (trừ khách) | Báo lỗi, tải lại tệp | [xem](docs/screenshots/17-meeting-failed.png) |
| 19 | Chi tiết cuộc họp | Không có quyền | `/meetings/m-14` | PM (không thuộc Data Platform) | Chặn nội dung, nút yêu cầu quyền đọc | [xem](docs/screenshots/18-meeting-locked.png) |
| 20 | Ghi âm | Màn ghi âm (sẵn sàng) | `/record` | Mọi vai trò (trừ khách) | Nút ghi, đồng hồ, micro, ghi chú nhanh | [xem](docs/screenshots/19-record.png) |
| 21 | Ghi âm | Đang ghi + phiên âm trực tiếp | `/record` | Mọi vai trò (trừ khách) | Tạm dừng, đánh dấu, kết thúc | [xem](docs/screenshots/39-record-live.png) |
| 22 | Dự án | Danh sách dự án | `/projects` | Mọi vai trò (trừ khách) | Dạng thẻ/danh sách, quyền của bạn trong từng dự án | [xem](docs/screenshots/20-projects.png) |
| 23 | Dự án | Chi tiết dự án | `/projects/mob` | Thành viên dự án, Admin | Cuộc họp, công việc, task tồn, thành viên, cấu hình | [xem](docs/screenshots/21-project-detail.png) |
| 24 | Công việc | Task cần duyệt | `/work/review` | PM, Admin | Theo cuộc họp, duyệt hàng loạt task đủ thông tin | [xem](docs/screenshots/22-work-review.png) |
| 25 | Công việc | Task board / Việc của tôi | `/work/board` | Mọi vai trò (trừ khách) | Kéo thả giữa Todo · In Progress · Blocked · Done | [xem](docs/screenshots/23-work-board.png) |
| 26 | Công việc | Task tồn | `/work/backlog` | PM, Admin | Task chưa xong theo dự án, chuyển vào cuộc họp tiếp theo | [xem](docs/screenshots/24-work-backlog.png) |
| 27 | Công việc | Cảnh báo | `/work/alerts` | PM, Admin; Thành viên thấy cảnh báo task của mình | Theo quy tắc, bỏ qua phải ghi lý do | [xem](docs/screenshots/25-work-alerts.png) |
| 28 | Tri thức | Notebook + Hỏi đáp AI | `/knowledge` | Mọi vai trò (trừ khách) | Lọc theo dự án/loại | [xem](docs/screenshots/26-knowledge.png) |
| 29 | Tri thức | Hỏi đáp có trích nguồn | `/knowledge` | Mọi vai trò (trừ khách) | Nguồn ngoài quyền bị loại → “Chưa đủ thông tin” | [xem](docs/screenshots/34-knowledge-chat.png) |
| 30 | Cài đặt | Tài khoản | `/settings/account` | Mọi vai trò | Hồ sơ, múi giờ, ghi mẫu giọng | [xem](docs/screenshots/27-settings-account.png) |
| 31 | Cài đặt | Thành viên & quyền | `/settings/members` | Admin | Quyền workspace và quyền trong từng dự án | [xem](docs/screenshots/28-settings-members.png) |
| 32 | Cài đặt | Mẫu giọng | `/settings/voice` | Admin | Nghe, xác nhận, từ chối, xóa | [xem](docs/screenshots/29-settings-voice.png) |
| 33 | Cài đặt | Tích hợp | `/settings/integrations` | Admin | Kết nối và lịch sử đồng bộ Jira | [xem](docs/screenshots/30-settings-integrations.png) |
| 34 | Cài đặt | Mẫu biên bản | `/settings/templates` | Admin | Các mục của từng mẫu | [xem](docs/screenshots/31-settings-templates.png) |
| 35 | Cài đặt | Lưu trữ dữ liệu | `/settings/storage` | Admin | Thời hạn lưu, bot tự vào họp, đồng bộ tự động | [xem](docs/screenshots/32-settings-storage.png) |
| 36 | Cài đặt | Nhật ký hoạt động | `/settings/audit` | Admin | Lọc theo loại thay đổi | [xem](docs/screenshots/33-settings-audit.png) |

### Hộp thoại, drawer và các trạng thái khác

| # | Màn hình | Mở từ | Ảnh |
| --- | --- | --- | --- |
| 37 | Hộp thoại cuộc họp mới | Nút “Cuộc họp mới” trên sidebar | [xem](docs/screenshots/35-dialog-new-meeting.png) |
| 38 | Hộp thoại tải tệp ghi âm | Nút “Tải tệp” | [xem](docs/screenshots/36-dialog-upload.png) |
| 39 | Hộp thoại mời bot | Nút “Mời bot” | [xem](docs/screenshots/37-dialog-bot.png) |
| 40 | Thiết lập ghi âm | Nút “Ghi âm” hoặc “Bắt đầu ghi âm” ở cuộc họp hôm nay | [xem](docs/screenshots/38-dialog-record-setup.png) |
| 41 | Tiến trình hoàn tất cuộc họp | Sau khi kết thúc ghi âm | [xem](docs/screenshots/40-dialog-finishing.png) |
| 42 | Drawer chi tiết task | Bấm một task ở bất kỳ đâu | [xem](docs/screenshots/41-task-drawer.png) |
| 43 | Hộp thoại mời thành viên | Cài đặt › Thành viên & quyền | [xem](docs/screenshots/42-dialog-invite.png) |
| 44 | Xem tài liệu | Chi tiết cuộc họp › Tài liệu › Xem | [xem](docs/screenshots/43-dialog-document.png) |
| 45 | Menu người dùng · đổi vai trò, giao diện | Góc dưới sidebar | [xem](docs/screenshots/44-user-menu-roles.png) |
| 46 | Điện thoại — Tổng quan | Rộng 390px | [xem](docs/screenshots/45-mobile-dashboard.png) |
| 47 | Điện thoại — Chi tiết cuộc họp | Rộng 390px | [xem](docs/screenshots/46-mobile-meeting.png) |
| 48 | Giao diện tối | Menu người dùng › Giao diện › Tối | [xem](docs/screenshots/47-dark-dashboard.png) |

### Ảnh chụp

#### Xác thực

**Đăng nhập** — `/login`

![Đăng nhập](docs/screenshots/01-login.png)

**Đăng ký** — `/register`

![Đăng ký](docs/screenshots/02-register.png)

#### Tổng quan

**Tổng quan — PM** — `/dashboard`

![Tổng quan — PM](docs/screenshots/03-dashboard-pm.png)

**Tổng quan — Thành viên** — `/dashboard`

![Tổng quan — Thành viên](docs/screenshots/04-dashboard-member.png)

**Tổng quan — Admin** — `/dashboard`

![Tổng quan — Admin](docs/screenshots/05-dashboard-admin.png)

**Cuộc họp được mời** — `/invited`

![Cuộc họp được mời](docs/screenshots/06-invited-guest.png)

#### Cuộc họp

**Tất cả cuộc họp** — `/meetings`

![Tất cả cuộc họp](docs/screenshots/07-meetings-all.png)

**Lịch họp sắp tới** — `/meetings/upcoming`

![Lịch họp sắp tới](docs/screenshots/08-meetings-upcoming.png)

**Chờ duyệt biên bản** — `/meetings/pending`

![Chờ duyệt biên bản](docs/screenshots/09-meetings-pending.png)

**Đang xử lý** — `/meetings/processing`

![Đang xử lý](docs/screenshots/10-meetings-processing.png)

#### Chi tiết cuộc họp

**Thông tin** — `/meetings/m-1`

![Thông tin](docs/screenshots/11-meeting-overview.png)

**Transcript** — `/meetings/m-9`

![Transcript](docs/screenshots/12-meeting-transcript.png)

**Ghi chú** — `/meetings/m-9?tab=notes`

![Ghi chú](docs/screenshots/13-meeting-notes.png)

**Biên bản** — `/meetings/m-9?tab=minutes`

![Biên bản](docs/screenshots/14-meeting-minutes.png)

**Task (đề xuất AI)** — `/meetings/m-9?tab=tasks`

![Task (đề xuất AI)](docs/screenshots/15-meeting-tasks.png)

**Đang xử lý bản ghi** — `/meetings/m-6`

![Đang xử lý bản ghi](docs/screenshots/16-meeting-processing.png)

**Xử lý lỗi** — `/meetings/m-8`

![Xử lý lỗi](docs/screenshots/17-meeting-failed.png)

**Không có quyền** — `/meetings/m-14`

![Không có quyền](docs/screenshots/18-meeting-locked.png)

#### Ghi âm

**Màn ghi âm (sẵn sàng)** — `/record`

![Màn ghi âm (sẵn sàng)](docs/screenshots/19-record.png)

**Đang ghi + phiên âm trực tiếp** — `/record`

![Đang ghi + phiên âm trực tiếp](docs/screenshots/39-record-live.png)

#### Dự án

**Danh sách dự án** — `/projects`

![Danh sách dự án](docs/screenshots/20-projects.png)

**Chi tiết dự án** — `/projects/mob`

![Chi tiết dự án](docs/screenshots/21-project-detail.png)

#### Công việc

**Task cần duyệt** — `/work/review`

![Task cần duyệt](docs/screenshots/22-work-review.png)

**Task board / Việc của tôi** — `/work/board`

![Task board / Việc của tôi](docs/screenshots/23-work-board.png)

**Task tồn** — `/work/backlog`

![Task tồn](docs/screenshots/24-work-backlog.png)

**Cảnh báo** — `/work/alerts`

![Cảnh báo](docs/screenshots/25-work-alerts.png)

#### Tri thức

**Notebook + Hỏi đáp AI** — `/knowledge`

![Notebook + Hỏi đáp AI](docs/screenshots/26-knowledge.png)

**Hỏi đáp có trích nguồn** — `/knowledge`

![Hỏi đáp có trích nguồn](docs/screenshots/34-knowledge-chat.png)

#### Cài đặt

**Tài khoản** — `/settings/account`

![Tài khoản](docs/screenshots/27-settings-account.png)

**Thành viên & quyền** — `/settings/members`

![Thành viên & quyền](docs/screenshots/28-settings-members.png)

**Mẫu giọng** — `/settings/voice`

![Mẫu giọng](docs/screenshots/29-settings-voice.png)

**Tích hợp** — `/settings/integrations`

![Tích hợp](docs/screenshots/30-settings-integrations.png)

**Mẫu biên bản** — `/settings/templates`

![Mẫu biên bản](docs/screenshots/31-settings-templates.png)

**Lưu trữ dữ liệu** — `/settings/storage`

![Lưu trữ dữ liệu](docs/screenshots/32-settings-storage.png)

**Nhật ký hoạt động** — `/settings/audit`

![Nhật ký hoạt động](docs/screenshots/33-settings-audit.png)

#### Hộp thoại, drawer và các trạng thái khác

**Hộp thoại cuộc họp mới**

![Hộp thoại cuộc họp mới](docs/screenshots/35-dialog-new-meeting.png)

**Hộp thoại tải tệp ghi âm**

![Hộp thoại tải tệp ghi âm](docs/screenshots/36-dialog-upload.png)

**Hộp thoại mời bot**

![Hộp thoại mời bot](docs/screenshots/37-dialog-bot.png)

**Thiết lập ghi âm**

![Thiết lập ghi âm](docs/screenshots/38-dialog-record-setup.png)

**Tiến trình hoàn tất cuộc họp**

![Tiến trình hoàn tất cuộc họp](docs/screenshots/40-dialog-finishing.png)

**Drawer chi tiết task**

![Drawer chi tiết task](docs/screenshots/41-task-drawer.png)

**Hộp thoại mời thành viên**

![Hộp thoại mời thành viên](docs/screenshots/42-dialog-invite.png)

**Xem tài liệu**

![Xem tài liệu](docs/screenshots/43-dialog-document.png)

**Menu người dùng · đổi vai trò, giao diện**

![Menu người dùng · đổi vai trò, giao diện](docs/screenshots/44-user-menu-roles.png)

**Điện thoại — Tổng quan**

![Điện thoại — Tổng quan](docs/screenshots/45-mobile-dashboard.png)

**Điện thoại — Chi tiết cuộc họp**

![Điện thoại — Chi tiết cuộc họp](docs/screenshots/46-mobile-meeting.png)

**Giao diện tối**

![Giao diện tối](docs/screenshots/47-dark-dashboard.png)

## Cấu trúc

```text
src/
  app/
    (auth)/              login, register
    (app)/               các trang trong workspace; layout đọc cookie vai trò
  components/
    providers/           workspace-store (dữ liệu + thao tác), recording-store (phiên ghi), ui-store (dialog, drawer)
    overlays/            mọi hộp thoại dùng chung + drawer chi tiết task (gắn ở overlay-host)
    layout/              app-shell, app-sidebar, app-topbar, user-menu
    shared/              panel, labels (badge trạng thái, ô ngày…), person, project-picker, guard…
    dashboard/ meetings/ meeting/ record/ projects/ work/ knowledge/ settings/ guest/ auth/
    ui/                  component shadcn (đã chỉnh theo mockup)
  hooks/use-views.ts     dữ liệu đã lọc theo quyền — màn hình đọc từ đây, không đọc thẳng store
  lib/
    data/                dữ liệu mẫu + kiểu (types.ts bám DATABASE_DESIGN)
    permissions.ts       ma trận quyền §13
    risks.ts             quy tắc cảnh báo §6.11
    navigation.ts        menu sidebar theo quyền
```

## Quy ước giao diện

- Màu chỉ dùng qua token trong `src/app/globals.css` (`bg-primary-soft`, `text-primary-text`, `bg-ai-soft`, `text-ok`, `bg-warn-soft`, `text-bad`…), có giao diện sáng/tối (chọn ở menu người dùng). Ngoại lệ: logo bên thứ ba, màu dự án, màu avatar.
- Font Be Vietnam Pro + JetBrains Mono (mốc thời gian, mã).
- Sidebar đầy đủ từ 1024px, thành menu trượt dưới 1024px.
- Trang chặn theo quyền bằng `<Guard need="workspace | review | admin | guest">`.
- Next.js 16: `params`/`searchParams` của page là Promise — dùng `PageProps<"/route">` và `await`.
