# Vận hành và triển khai

Tài liệu cho người cài đặt và chạy FitMate trên máy chủ. Phần giới thiệu và cách chạy trên máy nằm ở [README](../README.md).

## Bản đang chạy trên Vercel

Giao diện và API cùng chạy trên **Vercel** (`api/index.mjs` bọc server Express). Khi có hai biến `TURSO_DATABASE_URL` và `TURSO_AUTH_TOKEN`, mọi máy chủ dùng chung một cơ sở dữ liệu trên Turso (SQLite trên mạng), nên tài khoản và đơn hàng không mất. Thiếu hai biến này thì mỗi máy chủ giữ SQLite riêng trong `/tmp` và dữ liệu có thể bị đặt lại. Biến `FITMATE_DEMO_MODE=1` đang bật trên Vercel để giữ tài khoản demo và nút đăng nhập nhanh cho buổi báo cáo; đặt `0` hoặc xóa biến này trước khi bán thật. Biến `FITMATE_SESSION_SECRET` (chuỗi ngẫu nhiên từ 32 ký tự) ký phiên đăng nhập, để mọi máy chủ Vercel đều nhận ra người đã đăng nhập; đổi chuỗi này thì mọi người phải đăng nhập lại.

## Chuyển backend sang Render

Khi cần dữ liệu bền vững, chuyển backend sang **Render** (có ổ đĩa lâu dài):

1. Trên Render chọn **New → Blueprint**, trỏ tới repo này. Render đọc `render.yaml` và tạo dịch vụ `fitmate-api` (gói Starter, có ổ đĩa 1 GB gắn ở `/var/data`).
2. Điền các biến môi trường Render hỏi: `FITMATE_SITE_URL` (địa chỉ web trên Vercel), `FITMATE_ADMIN_PASSWORD` và `FITMATE_STAFF_PASSWORD` (tối thiểu 8 ký tự, chỉ áp dụng khi cơ sở dữ liệu được tạo lần đầu), `GEMINI_API_KEY` (không bắt buộc), `FITMATE_DEMO_MODE` (đặt `1` nếu muốn giữ tài khoản demo).
3. Khi Render chạy xong, kiểm tra `https://<tên-dịch-vụ>.onrender.com/api/meta` trả về JSON.
4. Trong `vercel.json`, xóa khối `functions`, đổi đích của `/api/(.*)` và `/sitemap.xml` thành địa chỉ Render (VD `{ "source": "/api/:path*", "destination": "https://<tên-dịch-vụ>.onrender.com/api/:path*" }`), thêm dòng `api/` vào `.vercelignore`, rồi deploy lại Vercel.

## Sao lưu và phục hồi

Khi có biến `FITMATE_BACKUP_DIR` (đã đặt sẵn trong `render.yaml`), máy chủ chép cơ sở dữ liệu vào thư mục đó mỗi lần khởi động và mỗi ngày một lần, giữ 14 bản mới nhất. Nếu API báo lỗi `STORAGE_UNAVAILABLE`, dữ liệu đang hỏng và máy chủ đã ngừng ghi để giữ nguyên file. Dừng máy chủ, đổi tên `fitmate.db` cùng hai file `-wal` và `-shm` để giữ lại, chép bản sao lưu gần nhất vào thành `fitmate.db`, rồi chạy lại.

## Thanh toán

| Cách trả | Khi nào hiện | Tiền thật |
|---|---|---|
| Thanh toán khi nhận hàng (COD) | Luôn có | Có, thu khi giao |
| Chuyển khoản VietQR | Đã đặt tài khoản nhận tiền, hoặc đang ở chế độ demo | Có khi đã đặt tài khoản; chế độ demo dùng mã mẫu |
| VNPAY, ví MoMo | Chỉ ở chế độ demo | Không, chỉ mô phỏng (OTP `123456`) |

**Nhận chuyển khoản thật:** đặt ba biến môi trường trên máy chủ rồi deploy lại. `FITMATE_BANK` là mã ngân hàng (`VCB`, `BIDV`, `CTG`, `AGRIBANK`, `MB`, `TCB`, `ACB`, `VPB`, `TPB`, `STB`) hoặc mã BIN 6 số; `FITMATE_BANK_ACCOUNT_NO` là số tài khoản; `FITMATE_BANK_ACCOUNT_NAME` là tên chủ tài khoản. Đơn chuyển khoản ở trạng thái "Chờ chuyển khoản" cho tới khi nhân viên bấm **Đã nhận được tiền** trong trang làm việc → Đơn hàng.

**Mã QR nhận tiền trên màn demo:** biến `FITMATE_DEMO_QR` chứa mã thật để hiện ở màn chuyển khoản (`VIETQR`) và ví MoMo (`MOMO`), dạng JSON `{"VIETQR":{"bankName":"","accountNo":"","accountName":"","qrText":""},"MOMO":{...}}`, với `qrText` là chuỗi đọc được khi quét mã. Website không kiểm tra tiền về: khách bấm nút là đơn hoàn tất. Không ghi số tài khoản vào mã nguồn vì kho GitHub công khai.

Đặt `FITMATE_DEMO_PAYMENTS=0` để tắt riêng phần mô phỏng khi vẫn giữ chế độ demo.

## Gửi email cho khách qua Gmail

Web gửi email khi khách đặt đơn, khi đơn được cập nhật (đang giao, có mã vận đơn, đã giao, hủy, đổi địa chỉ, đổi trả, đã nhận tiền), khi khách đăng ký tài khoản, quên hoặc đổi mật khẩu. Thành viên còn nhận email khi hàng về lại, được tặng điểm, đổi quà, có hoa hồng hoặc shop phản hồi đánh giá. Khách có tài khoản mà bỏ trống email lúc đặt hàng thì thư về đơn gửi tới email của tài khoản. Cần hai biến môi trường:

- `GMAIL_USER`: địa chỉ Gmail của shop.
- `GMAIL_APP_PASSWORD`: mật khẩu ứng dụng 16 ký tự, tạo tại https://myaccount.google.com/apppasswords (tài khoản phải bật Xác minh 2 bước). Đây không phải mật khẩu Gmail. Đổi mật khẩu Google thì phải tạo lại mật khẩu ứng dụng.

Trên máy, ghi hai dòng này vào `.env.local` rồi chạy lại `npm run dev`; cửa sổ API sẽ báo `Email: sẵn sàng gửi qua Gmail`. Trên Vercel, thêm hai biến trong Settings → Environment Variables rồi deploy lại.

Khi chưa đặt hai biến, email chỉ được lưu trong hệ thống và nút "Quên mật khẩu" báo khách gọi hotline. Địa chỉ `@fitmate.vn` là của tài khoản demo nên không được gửi thật. Web tự dừng ở 400 email mỗi ngày vì Gmail miễn phí giới hạn 500.
