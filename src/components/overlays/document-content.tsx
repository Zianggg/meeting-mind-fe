/** Nội dung mẫu của các tài liệu đính kèm cuộc họp. */

const meta = "text-[12.5px] text-[#64708A]"
const h4 = "mt-4.5 mb-1.5 text-sm font-bold"
const th = "border border-[#E2E8F4] bg-[#F1F4FA] px-2.5 py-1.5 text-left text-[#5B6680]"
const td = "border border-[#E2E8F4] px-2.5 py-1.5"

function Shot({ label }: { label: string }) {
  return (
    <div className="my-2 grid h-30 place-items-center rounded-lg border border-dashed border-[#CADBFF] bg-linear-to-br from-[#E7EEFF] to-[#F7F9FF] font-semibold text-[#2E5DCC]">
      {label}
    </div>
  )
}

const documents: Record<string, React.ReactNode> = {
  "Đặc tả API đăng nhập.pdf": (
    <>
      <h3 className="text-lg font-bold">Đặc tả API đăng nhập</h3>
      <div className={meta}>Mobile App · v1.2 · Nam</div>
      <h4 className={h4}>1. Mục tiêu</h4>
      <p>Cho phép người dùng đăng nhập bằng OAuth, thay cho đăng nhập bằng mật khẩu riêng.</p>
      <h4 className={h4}>2. Luồng đăng nhập</h4>
      <ol className="list-decimal pl-5">
        <li>Ứng dụng chuyển người dùng tới trang xác thực OAuth.</li>
        <li>Người dùng đồng ý cấp quyền.</li>
        <li>Máy chủ đổi mã xác thực lấy access token.</li>
        <li>Ứng dụng lưu token và mở màn hình chính.</li>
      </ol>
      <h4 className={h4}>3. Endpoint</h4>
      <table className="mt-1.5 w-full border-collapse text-[12.5px]">
        <thead>
          <tr>
            <th className={th}>Phương thức</th>
            <th className={th}>Đường dẫn</th>
            <th className={th}>Mô tả</th>
          </tr>
        </thead>
        <tbody>
          {[
            ["GET", "/auth/oauth/start", "Bắt đầu đăng nhập"],
            ["GET", "/auth/oauth/callback", "Nhận mã xác thực"],
            ["POST", "/auth/token/refresh", "Làm mới token"],
          ].map((row) => (
            <tr key={row[1]}>
              {row.map((c) => (
                <td key={c} className={td}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <h4 className={h4}>4. Việc còn chờ</h4>
      <p>Client ID và Client Secret do khách hàng cung cấp.</p>
    </>
  ),
  "Agenda họp khách hàng": (
    <>
      <h3 className="text-lg font-bold">Agenda · Họp khách hàng 14/10</h3>
      <div className={meta}>Mobile App · 14:00 – 15:00</div>
      <h4 className={h4}>Nội dung</h4>
      <ol className="list-decimal pl-5">
        <li>Demo luồng đăng nhập OAuth (15 phút)</li>
        <li>Phản hồi về đăng nhập bằng Google (15 phút)</li>
        <li>Kế hoạch bàn giao bản thử nghiệm (20 phút)</li>
        <li>Câu hỏi khác (10 phút)</li>
      </ol>
      <h4 className={h4}>Chuẩn bị</h4>
      <p>Khách hàng gửi thông tin OAuth trước buổi họp.</p>
    </>
  ),
  "Bản demo luồng đăng nhập": (
    <>
      <h3 className="text-lg font-bold">Bản demo luồng đăng nhập</h3>
      <div className={meta}>Mobile App · bản thử nghiệm</div>
      <h4 className={h4}>Bước 1 · Màn hình chào</h4>
      <Shot label="Ảnh màn hình chào" />
      <h4 className={h4}>Bước 2 · Chọn đăng nhập OAuth</h4>
      <Shot label="Ảnh màn hình đăng nhập" />
      <h4 className={h4}>Bước 3 · Vào màn hình chính</h4>
      <Shot label="Ảnh màn hình chính" />
    </>
  ),
  "Kế hoạch kiểm thử.xlsx": (
    <>
      <h3 className="text-lg font-bold">Kế hoạch kiểm thử API đăng nhập</h3>
      <div className={meta}>Mobile App · Lan</div>
      <table className="mt-1.5 w-full border-collapse text-[12.5px]">
        <thead>
          <tr>
            <th className={th}>#</th>
            <th className={th}>Kịch bản</th>
            <th className={th}>Kết quả mong đợi</th>
          </tr>
        </thead>
        <tbody>
          {[
            ["1", "Đăng nhập OAuth thành công", "Vào màn hình chính"],
            ["2", "Người dùng từ chối cấp quyền", "Quay lại màn hình chào, báo lỗi"],
            ["3", "Token hết hạn", "Tự làm mới token"],
          ].map((row) => (
            <tr key={row[0]}>
              {row.map((c) => (
                <td key={c} className={td}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  ),
}

export function DocumentContent({ name }: { name: string }) {
  return (
    documents[name] ?? (
      <>
        <h3 className="text-lg font-bold">{name}</h3>
        <p>Nội dung tài liệu cuộc họp.</p>
      </>
    )
  )
}
