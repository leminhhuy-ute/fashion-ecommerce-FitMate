# FitMate 5.0 — Shop Thời Trang Thông Minh (Fresh Blue Edition)

> **Slogan:** *Phối đúng gu – Đẹp theo cách bạn.* (`Find your fit. Feel your style.`)  
> **Định hướng:** Kinh tế dẫn dắt – AI tạo lợi thế cạnh tranh (B2C Fashion Store)

## Chạy dự án

Cần Node.js 24 (xem `engines` trong `package.json`; GitHub Actions và Render dùng cùng phiên bản).

```bash
npm install
npm run dev
```

- **Giao diện Web:** http://localhost:5173
- **API Backend:** http://localhost:3001

## Checklist Nghiệm Thu FitMate 5.0 Đã Hoàn Thiện

- **Nhận diện Fresh Blue chuẩn token:** Logo SVG `FitMate` (dải lụa chữ F + sao cam đào `#FFAA94`, **không có chữ AI**), bảng màu `--primary #4658CF`, `--pastel #C5D5FF`, `--accent #FFAA94`, `--bg #FAFAFC`, `--text #222637`; font `Plus Jakarta Sans` + `Be Vietnam Pro`.
- **Responsive Mobile-First:** Lưới 2 cột (Mobile 320–767px + Bottom Navigation + Sticky CTA + Filter Drawer), 3 cột (Tablet 768–1023px), 4 cột & Left Filter Sidebar (Desktop ≥1024px, max-width 1440px).
- **Shoppable Lookbook:** Chạm trực tiếp vào từng món đồ trên ảnh outfit để xem giá, thử 3D và mua lẻ (không ép mua cả bộ).
- **Stylist, My Closet, Outfit Value, Capsule & Look Finder:** Xếp hạng cân bằng `S = 0,4P + 0,3V + 0,2M + 0,1I`, đếm outfit hợp lệ không trùng, xin đồng ý trước khi tải ảnh cá nhân, giữ bộ lọc trong phiên.
- **Phòng thử đồ 3D (Lazy-loaded):** Three.js 360° có nút *Reset góc nhìn* & fallback ảnh tĩnh.
- **Hybrid AI 4 tầng, Cache, FitMate Credit & Trần ngân sách 1.000.000đ/tháng:** Tách biệt điểm Loyalty và Credit AI; khi hết Credit (`0`) hoặc chạm trần ngân sách `100%`, luồng FAQ/SQL/Mua hàng/Phối quy tắc/3D vẫn hoạt động bình thường.
- **Trang làm việc `/admin`:** nhân viên xử lý đơn, kho, đổi trả và đánh giá; quản trị viên có thêm sản phẩm (thêm, sửa, ngừng bán), khuyến mãi, khách hàng, báo cáo từ đơn thật, tài khoản nhân viên và nhật ký.

## Phương thức thanh toán

| Cách trả | Khi nào hiện | Tiền thật |
|---|---|---|
| Thanh toán khi nhận hàng (COD) | Luôn có | Có, thu khi giao |
| Chuyển khoản VietQR | Đã đặt tài khoản nhận tiền, hoặc đang ở chế độ demo | Có khi đã đặt tài khoản; chế độ demo dùng mã mẫu |
| VNPAY, ví MoMo | Chỉ ở chế độ demo | Không, chỉ mô phỏng (OTP `123456`) |

**Nhận chuyển khoản thật:** đặt ba biến môi trường trên máy chủ rồi deploy lại. `FITMATE_BANK` là mã ngân hàng (`VCB`, `BIDV`, `CTG`, `AGRIBANK`, `MB`, `TCB`, `ACB`, `VPB`, `TPB`, `STB`) hoặc mã BIN 6 số; `FITMATE_BANK_ACCOUNT_NO` là số tài khoản; `FITMATE_BANK_ACCOUNT_NAME` là tên chủ tài khoản. Đơn chuyển khoản ở trạng thái "Chờ chuyển khoản" cho tới khi nhân viên bấm **Đã nhận được tiền** trong trang làm việc → Đơn hàng.

Đặt `FITMATE_DEMO_PAYMENTS=0` để tắt riêng phần mô phỏng khi vẫn giữ chế độ demo.

## Gửi email cho khách qua Gmail

Web gửi email khi khách đặt đơn, khi đơn được cập nhật (đang giao, có mã vận đơn, đã giao, hủy, đổi trả, đã nhận tiền) và khi khách quên mật khẩu. Cần hai biến môi trường:

- `GMAIL_USER`: địa chỉ Gmail của shop.
- `GMAIL_APP_PASSWORD`: mật khẩu ứng dụng 16 ký tự, tạo tại https://myaccount.google.com/apppasswords (tài khoản phải bật Xác minh 2 bước). Đây không phải mật khẩu Gmail. Đổi mật khẩu Google thì phải tạo lại mật khẩu ứng dụng.

Trên máy, ghi hai dòng này vào `.env.local` rồi chạy lại `npm run dev`; cửa sổ API sẽ báo `Email: sẵn sàng gửi qua Gmail`. Trên Vercel, thêm hai biến trong Settings → Environment Variables rồi deploy lại.

Khi chưa đặt hai biến, email chỉ được lưu trong hệ thống và nút "Quên mật khẩu" báo khách gọi hotline. Địa chỉ `@fitmate.vn` là của tài khoản demo nên không được gửi thật. Web tự dừng ở 400 email mỗi ngày vì Gmail miễn phí giới hạn 500.

## Triển khai online

**Tài khoản khách mẫu** (chỉ có khi `FITMATE_DEMO_MODE` bật, có nút điền nhanh ở khung đăng nhập; đặt lại dữ liệu trong trang quản trị sẽ đưa chúng về ban đầu):

| Tài khoản | Email | Mật khẩu | Dữ liệu |
| --- | --- | --- | --- |
| Khách VIP | `khachvip@fitmate.vn` | `Linh-ao-hoa-7406` | 698 điểm, 6 đơn từ chờ xác nhận tới đã giao, có mã đổi điểm |
| Khách quen | `khachquen@fitmate.vn` | `Bao-giay-kem-3852` | 306 điểm, 6 đơn, có một yêu cầu đổi size đang chờ duyệt |
| Cộng tác viên | `congtacvien@fitmate.vn` | `Han-tui-gam-9164` | Link tiếp thị có lượt bấm, hoa hồng đã nhận, rút được và đang chờ |
| Khách mới | `khachmoi@fitmate.vn` | `MinhAnh-non-vai-5273` | Chưa có đơn, dùng để thử mã giới thiệu `REF-THUYLINH` |

**Hiện tại:** giao diện và API cùng chạy trên **Vercel** (`api/index.mjs` bọc server Express). SQLite nằm trong `/tmp` của Vercel nên dữ liệu có thể bị đặt lại khi Vercel khởi động lại máy chủ. Biến `FITMATE_DEMO_MODE=1` đang bật trên Vercel để giữ tài khoản demo và nút đăng nhập nhanh cho buổi báo cáo; đặt `0` hoặc xóa biến này trước khi bán thật. Biến `FITMATE_SESSION_SECRET` (chuỗi ngẫu nhiên từ 32 ký tự) ký phiên đăng nhập, để mọi máy chủ Vercel đều nhận ra người đã đăng nhập; đổi chuỗi này thì mọi người phải đăng nhập lại.

**Khi cần dữ liệu bền vững**, chuyển backend sang **Render** (có ổ đĩa lâu dài):

1. Trên Render chọn **New → Blueprint**, trỏ tới repo này. Render đọc `render.yaml` và tạo dịch vụ `fitmate-api` (gói Starter, có ổ đĩa 1 GB gắn ở `/var/data`).
2. Điền các biến môi trường Render hỏi: `FITMATE_SITE_URL` (địa chỉ web trên Vercel), `FITMATE_ADMIN_PASSWORD` và `FITMATE_STAFF_PASSWORD` (tối thiểu 8 ký tự, chỉ áp dụng khi cơ sở dữ liệu được tạo lần đầu), `GEMINI_API_KEY` (không bắt buộc), `FITMATE_DEMO_MODE` (đặt `1` nếu muốn giữ tài khoản demo).
3. Khi Render chạy xong, kiểm tra `https://<tên-dịch-vụ>.onrender.com/api/meta` trả về JSON.
4. Trong `vercel.json`, xóa khối `functions`, đổi đích của `/api/(.*)` và `/sitemap.xml` thành địa chỉ Render (VD `{ "source": "/api/:path*", "destination": "https://<tên-dịch-vụ>.onrender.com/api/:path*" }`), thêm dòng `api/` vào `.vercelignore`, rồi deploy lại Vercel.

**Sao lưu và phục hồi:** khi có biến `FITMATE_BACKUP_DIR` (đã đặt sẵn trong `render.yaml`), máy chủ chép cơ sở dữ liệu vào thư mục đó mỗi lần khởi động và mỗi ngày một lần, giữ 14 bản mới nhất. Nếu API báo lỗi `STORAGE_UNAVAILABLE`, dữ liệu đang hỏng và máy chủ đã ngừng ghi để giữ nguyên file. Dừng máy chủ, đổi tên `fitmate.db` cùng hai file `-wal` và `-shm` để giữ lại, chép bản sao lưu gần nhất vào thành `fitmate.db`, rồi chạy lại.

Chạy thử bản production trên máy: `NODE_ENV=production FITMATE_DEMO_MODE=1 npm start`.
