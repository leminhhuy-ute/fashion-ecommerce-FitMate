# FitMate

**Phối đúng gu, đẹp theo cách bạn.**

FitMate là website bán thời trang nam nữ có trợ lý AI. Người mua được gợi ý bộ đồ theo dịp mặc và ngân sách, thử đồ lên ảnh, xoay mẫu 3D và nhận gợi ý size trước khi đặt hàng. Cửa hàng có trang quản trị riêng để xử lý đơn, kho, đổi trả và xem báo cáo.

[Xem website](https://fitmate-fashion.vercel.app) · [Chạy trên máy](#chạy-trên-máy) · [Tài khoản dùng thử](#tài-khoản-dùng-thử) · [Vận hành và triển khai](docs/VAN-HANH.md)

![Trang chủ FitMate](docs/images/trang-chu.jpg)

> FitMate là đồ án môn học. Website đang chạy ở chế độ demo: VNPAY, MoMo và các tài khoản mẫu chỉ để dùng thử.

## Tính năng

### Người mua

- **Phối đồ AI:** chọn dịp, phong cách, ngân sách và màu muốn tránh, hoặc gõ yêu cầu bằng tiếng Việt. Hệ thống chỉ ghép những món còn hàng và mua được cả bộ trong một lần.
- **Thử đồ ảo:** ghép áo, quần, giày lên ảnh người mẫu hoặc ảnh của bạn.
- **Xem đồ 3D:** cả 122 sản phẩm đều có mô hình xoay 360°.
- **Chatbot tư vấn:** tìm sản phẩm, gợi ý size, giải đáp chính sách và tra cứu đơn. Chatbot nhớ điều kiện khách đã nói ở câu trước.
- **Bình chọn outfit:** chia sẻ hai bộ đồ bằng link hoặc mã QR để bạn bè chọn giúp, kết quả cập nhật trực tiếp.
- **Mua hàng:** tìm kiếm tiếng Việt có dấu và không dấu, chọn địa chỉ trên bản đồ, dùng voucher, theo dõi đơn và đổi trả trong 15 ngày.
- **Thành viên:** tích điểm, đổi voucher, giới thiệu bạn bè và tiếp thị liên kết có hoa hồng.

### Cửa hàng

- **Nhân viên** đóng gói và giao đơn, nhập kho, duyệt đổi trả, trả lời đánh giá.
- **Quản trị viên** có thêm quyền quản lý sản phẩm (kể cả tải model 3D `.glb` lên), khuyến mãi, khách hàng, bài đăng, tiếp thị liên kết, chiến dịch KOL, nhân viên, báo cáo doanh thu và nhật ký hoạt động.
- **Trợ lý AI** cho cả hai vai trò: gợi ý việc nên làm trước, trả lời câu hỏi về đơn, kho và đổi trả, soạn câu trả lời đánh giá. Quản trị viên hỏi được cả doanh thu, dự báo nhập hàng, soạn mã giảm giá và bài đăng. Trợ lý chỉ gợi ý, người dùng quyết định.
- **Cộng tác viên** được AI viết bài giới thiệu kèm link tiếp thị.

## Hình ảnh

| Phối đồ AI | Thử đồ ảo |
| --- | --- |
| ![Phối đồ AI](docs/images/phoi-do-ai.jpg) | ![Thử đồ ảo](docs/images/thu-do-ao.jpg) |
| **Xem đồ 3D** | **Bình chọn outfit** |
| ![Xem đồ 3D](docs/images/xem-do-3d.jpg) | ![Bình chọn outfit](docs/images/binh-chon-outfit.jpg) |

![Trang quản trị](docs/images/quan-tri.jpg)

## Công nghệ

| Phần | Công nghệ |
| --- | --- |
| Giao diện | React 19, TypeScript, Vite 6, Tailwind CSS 4, React Router 7 |
| 3D và bản đồ | Three.js, MapLibre GL, dữ liệu OpenStreetMap |
| Máy chủ | Node.js 24, Express 4 |
| Dữ liệu | SQLite, dùng module `node:sqlite` có sẵn trong Node.js |
| AI | Google Gemini cho tư vấn, phối đồ và ghép ảnh |
| Email | Gmail qua Nodemailer |
| Triển khai | Vercel, có sẵn cấu hình cho Render |

```mermaid
flowchart LR
    U[Trình duyệt<br/>React] -->|"/api"| S[Express API]
    S --> D[(SQLite)]
    S --> G[Google Gemini]
    S --> N[Nominatim<br/>tìm địa chỉ]
    S --> M[Gmail]
```

**Khi không có khóa Gemini**, phần phối đồ và chatbot vẫn trả lời theo quy tắc và dữ liệu của shop. Riêng ghép ảnh thử đồ thì cần khóa; nếu chạy trên máy, có thể dùng bộ xử lý Python trong [`server/ai/vton_worker.py`](server/ai/vton_worker.py) thay thế.

**Cách xếp hạng bộ phối:** mỗi sản phẩm được chấm điểm theo công thức `S = 0,4P + 0,3V + 0,2M + 0,1I`, cài đặt trong [`server/ai/engines.mjs`](server/ai/engines.mjs).

## Chạy trên máy

Cần [Node.js 24](https://nodejs.org) và Git.

```bash
git clone https://github.com/leminhhuy-ute/fashion-ecommerce-fitmate.git
cd fashion-ecommerce-fitmate
npm install
npm run dev
```

Mở http://localhost:5173. API chạy ở http://localhost:3001. Cơ sở dữ liệu và dữ liệu mẫu được tạo tự động ở lần chạy đầu tiên.

| Lệnh | Tác dụng |
| --- | --- |
| `npm run dev` | Chạy giao diện và API để phát triển |
| `npm test` | Chạy bộ test của máy chủ |
| `npm run build` | Kiểm tra TypeScript và đóng gói giao diện vào `dist/` |
| `npm start` | Chạy bản đã đóng gói tại http://localhost:3001, cần chạy `npm run build` trước |

## Cấu hình

Web chạy được ngay mà không cần cấu hình. Để bật thêm tính năng, tạo file `.env.local` ở thư mục gốc rồi chạy lại. File này đã nằm trong `.gitignore`, đừng đưa khóa thật lên GitHub.

| Biến | Dùng để |
| --- | --- |
| `GEMINI_API_KEY` | Bật Gemini cho tư vấn, phối đồ và ghép ảnh |
| `YOUTUBE_API_KEY` | Lấy lượt xem, thích, bình luận của video YouTube trong mục Chiến dịch KOL (không có khóa thì nhập tay) |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | Gửi email đơn hàng và đặt lại mật khẩu |

Các biến dành cho máy chủ:

| Biến | Dùng để |
| --- | --- |
| `FITMATE_DEMO_MODE` | `1` bật, `0` tắt tài khoản mẫu và thanh toán mô phỏng. Mặc định bật trên máy, tắt ở production |
| `FITMATE_SESSION_SECRET` | Ký phiên đăng nhập, từ 32 ký tự |
| `FITMATE_ADMIN_PASSWORD`, `FITMATE_STAFF_PASSWORD` | Mật khẩu quản trị và nhân viên khi tạo cơ sở dữ liệu lần đầu |
| `FITMATE_SITE_URL` | Địa chỉ website, dùng cho link trong email |
| `FITMATE_DB_PATH`, `FITMATE_BACKUP_DIR` | Nơi lưu cơ sở dữ liệu và bản sao lưu |
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | Cơ sở dữ liệu dùng chung trên Turso. Để trống thì dùng tệp SQLite trên máy |
| `FITMATE_DEMO_QR` | Mã QR nhận tiền hiện trên màn thanh toán demo, xem `docs/VAN-HANH.md` |
| `FITMATE_BANK`, `FITMATE_BANK_ACCOUNT_NO`, `FITMATE_BANK_ACCOUNT_NAME` | Tài khoản nhận chuyển khoản VietQR |

Hướng dẫn chi tiết về Vercel, Render, thanh toán, email và sao lưu nằm trong [docs/VAN-HANH.md](docs/VAN-HANH.md).

## Tài khoản dùng thử

Các tài khoản này chỉ có ở chế độ demo. Khung đăng nhập có nút điền nhanh.

| Tài khoản | Email | Mật khẩu | Có sẵn |
| --- | --- | --- | --- |
| Khách VIP | `khachvip@fitmate.vn` | `Linh-ao-hoa-7406` | 698 điểm, 6 đơn từ chờ xác nhận tới đã giao, mã đổi điểm |
| Khách quen | `khachquen@fitmate.vn` | `Bao-giay-kem-3852` | 306 điểm, 6 đơn, một yêu cầu đổi size đang chờ duyệt |
| Cộng tác viên | `congtacvien@fitmate.vn` | `Han-tui-gam-9164` | Link tiếp thị có lượt bấm và hoa hồng |
| Khách mới | `khachmoi@fitmate.vn` | `MinhAnh-non-vai-5273` | Chưa có đơn, dùng để thử mã giới thiệu `REF-THUYLINH` |

Khi thử VNPAY hoặc MoMo mô phỏng, nhập OTP `123456`.

## Cấu trúc thư mục

```text
├── src/                 Giao diện React
│   ├── pages/           Các trang: cửa hàng, thanh toán, studio, quản trị...
│   ├── components/      Thành phần giao diện theo từng khu vực
│   ├── context/         Giỏ hàng, đăng nhập và trạng thái chung
│   └── lib/             Gọi API, 3D và các hàm dùng chung
├── server/
│   ├── index.mjs        Các API
│   ├── ai/              Phối đồ, chatbot, ghép ảnh
│   ├── services/        Email, thanh toán, địa chỉ, tiếp thị liên kết, sao lưu
│   ├── data/            Cơ sở dữ liệu và dữ liệu mẫu
│   └── tests/           Test tự động
├── api/                 Điểm vào của API trên Vercel
├── public/              Ảnh, video và mô hình 3D
└── docs/                Tài liệu vận hành và ảnh minh họa
```

## Giới hạn hiện tại

- Trên Vercel, SQLite nằm trong thư mục tạm nên dữ liệu có thể trở về ban đầu. Muốn lưu lâu dài, chuyển máy chủ sang Render theo [hướng dẫn](docs/VAN-HANH.md#chuyển-backend-sang-render).
- VNPAY và MoMo mới là mô phỏng. Thu tiền thật được qua COD và VietQR.
- Mô hình 3D dựng theo ảnh sản phẩm, màu thật có thể chênh nhẹ.

## Đội ngũ

FitMate do **Huy**, **Vy** và **Đô** cùng xây dựng, từ website tới các tính năng AI.
