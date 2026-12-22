# FitMate 5.0 — Shop Thời Trang Thông Minh (Fresh Blue Edition)

> **Slogan:** *Phối đúng gu – Đẹp theo cách bạn.* (`Find your fit. Feel your style.`)  
> **Định hướng:** Kinh tế dẫn dắt – AI tạo lợi thế cạnh tranh (B2C Fashion Store)

## Chạy dự án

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

## Triển khai online

**Hiện tại:** giao diện và API cùng chạy trên **Vercel** (`api/index.mjs` bọc server Express). SQLite nằm trong `/tmp` của Vercel nên dữ liệu có thể bị đặt lại khi Vercel khởi động lại máy chủ. Biến `FITMATE_DEMO_MODE=1` đang bật trên Vercel để giữ tài khoản demo và nút đăng nhập nhanh cho buổi báo cáo; đặt `0` hoặc xóa biến này trước khi bán thật.

**Khi cần dữ liệu bền vững**, chuyển backend sang **Render** (có ổ đĩa lâu dài):

1. Trên Render chọn **New → Blueprint**, trỏ tới repo này. Render đọc `render.yaml` và tạo dịch vụ `fitmate-api` (gói Starter, có ổ đĩa 1 GB gắn ở `/var/data`).
2. Điền các biến môi trường Render hỏi: `FITMATE_SITE_URL` (địa chỉ web trên Vercel), `FITMATE_ADMIN_PASSWORD` và `FITMATE_STAFF_PASSWORD` (tối thiểu 8 ký tự, chỉ áp dụng khi cơ sở dữ liệu được tạo lần đầu), `GEMINI_API_KEY` (không bắt buộc), `FITMATE_DEMO_MODE` (đặt `1` nếu muốn giữ tài khoản demo).
3. Khi Render chạy xong, kiểm tra `https://<tên-dịch-vụ>.onrender.com/api/meta` trả về JSON.
4. Trong `vercel.json`, xóa khối `functions`, đổi đích của `/api/(.*)` và `/sitemap.xml` thành địa chỉ Render (VD `{ "source": "/api/:path*", "destination": "https://<tên-dịch-vụ>.onrender.com/api/:path*" }`), thêm dòng `api/` vào `.vercelignore`, rồi deploy lại Vercel.

Chạy thử bản production trên máy: `NODE_ENV=production FITMATE_DEMO_MODE=1 npm start`.
