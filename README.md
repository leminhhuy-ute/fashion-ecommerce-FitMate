<div align="center">

![FitMate, cửa hàng thời trang có AI phối đồ, thử đồ trên ảnh và xem sản phẩm 3D](docs/images/bia.jpg)

# FitMate

**Website thời trang giúp bạn biết món đồ có hợp mình không, trước khi đặt mua.**

![React 19](https://img.shields.io/badge/React-19-4658CF)
![TypeScript 5](https://img.shields.io/badge/TypeScript-5-4658CF)
![Node.js 24](https://img.shields.io/badge/Node.js-24-4658CF)
![SQLite](https://img.shields.io/badge/SQLite-Turso-4658CF)
![Google Gemini](https://img.shields.io/badge/AI-Google%20Gemini-4658CF)

[**Dùng thử FitMate**](https://fitmate-fashion.vercel.app) · [Tính năng](#tính-năng) · [Kiến trúc](#kiến-trúc) · [Cài đặt](#cài-đặt) · [Tài liệu vận hành](docs/VAN-HANH.md)

</div>

## Vì sao có FitMate

Mua quần áo qua mạng thường vướng ba câu hỏi: mặc có vừa không, lên người trông thế nào, và phối với món gì. Ảnh sản phẩm và bảng size khó trả lời đủ cả ba.

FitMate đưa câu trả lời vào ngay lúc mua sắm. Bạn nói dịp mặc và ngân sách, FitMate ghép sẵn cả bộ từ hàng đang còn. Bạn thử bộ đó lên ảnh của mình, xoay từng món ở dạng 3D, nhận gợi ý size rồi mua cả bộ trong một lần.

## Tính năng

### Phối đồ theo dịp và ngân sách

Chọn dịp, phong cách, ngân sách và màu muốn tránh, hoặc gõ bằng lời thường như "đi làm, tránh màu đen, dưới 900k". FitMate chỉ ghép những món còn hàng và cho biết tổng tiền của từng bộ.

![Kết quả phối đồ đi làm với ngân sách 900.000đ](docs/images/phoi-do-ai.jpg)

### Thử đồ trên ảnh và xem 3D

| Thử đồ ảo | Xem đồ 3D |
| --- | --- |
| ![Phòng thử đồ trực tuyến](docs/images/thu-do-ao.jpg) | ![Xem áo ở dạng 3D](docs/images/xem-do-3d.jpg) |
| Ghép áo, quần, giày lên ảnh người mẫu hoặc ảnh của bạn. Gemini kiểm tra ảnh có đúng một người trước khi ghép. | Cả 122 sản phẩm trong danh mục đều có mô hình xoay 360° và phóng to được. |

### Hỏi ý bạn bè và chatbot

![Trang bình chọn giữa hai bộ đồ](docs/images/binh-chon-outfit.jpg)

- **Bình chọn outfit:** gửi hai bộ đồ bằng link hoặc mã QR, kết quả cập nhật trực tiếp khi bạn bè chọn.
- **Chatbot tư vấn:** tìm sản phẩm, tính size theo bảng size của từng món, giải đáp chính sách và tra cứu đơn. Chatbot nhớ những điều kiện bạn đã nói ở câu trước.

### Mua hàng trọn vẹn

![Trang chủ FitMate](docs/images/trang-chu.jpg)

- Tìm kiếm tiếng Việt có dấu hoặc không dấu, chọn địa chỉ giao hàng trên bản đồ.
- Voucher, khuyến mãi theo giờ, điểm thưởng, mã giới thiệu và chương trình tiếp thị liên kết.
- Theo dõi đơn, mua lại đơn cũ, đổi size hoặc trả từng món trong 15 ngày.
- Email tự động khi đặt đơn, đơn được cập nhật, đổi trả hoặc quên mật khẩu.

### Trang quản trị cho cửa hàng

| Việc hôm nay | Chiến dịch KOL |
| --- | --- |
| ![Trang việc hôm nay của quản trị viên](docs/images/quan-tri.jpg) | ![Danh sách chiến dịch KOL với dữ liệu mẫu](docs/images/chien-dich-kol.jpg) |

- **Vận hành:** đóng gói và giao đơn, nhập kho, duyệt đổi trả, trả lời đánh giá.
- **Bán hàng:** quản lý sản phẩm, tải mô hình 3D `.glb`, khuyến mãi, khách hàng, bài đăng và tiếp thị liên kết.
- **Chiến dịch KOL:** theo dõi bài đăng, chi phí, lượt xem. Đơn và doanh thu của từng bài được tính từ link tiếp thị.
- **Trợ lý AI:** chỉ ra việc nên làm trước, trả lời câu hỏi về đơn và kho, soạn nháp trả lời đánh giá. Trợ lý chỉ gợi ý, người dùng quyết định.
- **Phân quyền:** nhân viên chỉ thấy phần vận hành. Doanh thu, tài khoản nhân viên và nhật ký dành cho quản trị viên.

## Kiến trúc

```mermaid
flowchart LR
    U["Trình duyệt<br/>React, Three.js, MapLibre"] -->|"/api"| S["Express API<br/>Node.js 24"]
    S --> D[("SQLite hoặc Turso")]
    S --> G["Google Gemini"]
    S --> N["Nominatim<br/>tìm địa chỉ"]
    S --> M["Gmail"]
    S --> Y["YouTube Data API<br/>số liệu KOL"]
```

| Phần | Công nghệ |
| --- | --- |
| Giao diện | React 19, TypeScript, Vite 6, Tailwind CSS 4, React Router 7 |
| 3D và bản đồ | Three.js, MapLibre GL, dữ liệu OpenStreetMap |
| Máy chủ | Node.js 24, Express 4 |
| Dữ liệu | SQLite trên máy, Turso khi nhiều máy chủ dùng chung dữ liệu |
| AI | Google Gemini |
| Triển khai | Vercel, có sẵn cấu hình cho Render |

### Những lựa chọn đáng chú ý

- **Quy tắc trước, AI sau.** Máy chủ lọc hàng theo tồn kho, giá và giới tính rồi mới nhờ Gemini chọn và viết lời tư vấn. Khi không có khóa Gemini, phối đồ và chatbot vẫn chạy bằng quy tắc.
- **AI không được tự đặt giá.** Câu trả lời của chatbot bị loại nếu nhắc tới mức giá không có trong dữ liệu của shop.
- **Tiền do máy chủ tính.** Giá, phí giao, voucher và tiền hoàn đều tính ở máy chủ. Giá vốn không bao giờ gửi tới khách.
- **Có test tự động.** 138 bài test bao gồm đơn hàng, kho, hoàn tiền, phân quyền, chatbot, email và an toàn dữ liệu.

## Cài đặt

Cần [Node.js 24](https://nodejs.org) và Git.

```bash
git clone https://github.com/leminhhuy-ute/fashion-ecommerce-FitMate.git
cd fashion-ecommerce-FitMate
npm install
npm run dev
```

Mở http://localhost:5173. Cơ sở dữ liệu và dữ liệu mẫu được tạo tự động ở lần chạy đầu tiên, không cần cấu hình gì thêm.

| Lệnh | Tác dụng |
| --- | --- |
| `npm run dev` | Chạy giao diện và API để phát triển |
| `npm test` | Chạy toàn bộ test |
| `npm run build` | Kiểm tra TypeScript và đóng gói vào `dist/` |
| `npm start` | Chạy bản đã đóng gói tại http://localhost:3001 |

<details>
<summary><b>Biến môi trường</b></summary>

<br>

Trên máy, ghi vào file `.env.local` ở thư mục gốc. File này đã nằm trong `.gitignore`, đừng đưa khóa thật lên GitHub.

| Biến | Dùng để |
| --- | --- |
| `GEMINI_API_KEY` | Bật Gemini cho tư vấn, phối đồ, ghép ảnh và trợ lý quản trị |
| `YOUTUBE_API_KEY` | Lấy số liệu video YouTube cho Chiến dịch KOL, không có thì nhập tay |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | Gửi email cho khách |
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | Dùng chung cơ sở dữ liệu trên Turso, để trống thì dùng tệp SQLite |
| `FITMATE_DEMO_MODE` | `1` bật, `0` tắt tài khoản mẫu và thanh toán mô phỏng. Mặc định bật trên máy, tắt ở production |
| `FITMATE_DEMO_QR` | Mã QR hiện trên màn thanh toán demo |
| `FITMATE_SESSION_SECRET` | Ký phiên đăng nhập, từ 32 ký tự |
| `FITMATE_ADMIN_PASSWORD`, `FITMATE_STAFF_PASSWORD` | Mật khẩu quản trị và nhân viên khi tạo cơ sở dữ liệu lần đầu |
| `FITMATE_SITE_URL` | Địa chỉ website, dùng cho link trong email |
| `FITMATE_DB_PATH`, `FITMATE_BACKUP_DIR` | Nơi lưu cơ sở dữ liệu và bản sao lưu |
| `FITMATE_BANK`, `FITMATE_BANK_ACCOUNT_NO`, `FITMATE_BANK_ACCOUNT_NAME` | Tài khoản nhận chuyển khoản VietQR |

Cách triển khai, nhận thanh toán, gửi email và sao lưu nằm trong [tài liệu vận hành](docs/VAN-HANH.md).

</details>

<details>
<summary><b>Cấu trúc thư mục</b></summary>

<br>

```text
├── src/                 Giao diện React
│   ├── pages/           Các trang
│   ├── components/      Thành phần giao diện theo từng khu vực
│   ├── context/         Giỏ hàng, đăng nhập và trạng thái chung
│   └── lib/             Gọi API, 3D và các hàm dùng chung
├── server/
│   ├── index.mjs        Các API
│   ├── ai/              Phối đồ, chatbot, ghép ảnh, trợ lý quản trị
│   ├── services/        Email, thanh toán, đổi trả, tiếp thị liên kết, KOL
│   ├── data/            Cơ sở dữ liệu và dữ liệu mẫu
│   └── tests/           Test tự động
├── api/                 Điểm vào của API trên Vercel
├── public/              Ảnh, video và mô hình 3D
└── docs/                Tài liệu vận hành và ảnh minh họa
```

</details>

## Dùng thử

Mở [fitmate-fashion.vercel.app](https://fitmate-fashion.vercel.app) và đăng nhập bằng một tài khoản mẫu. Khung đăng nhập có nút điền nhanh.

| Vai trò | Email | Mật khẩu | Nên thử |
| --- | --- | --- | --- |
| Khách VIP | `khachvip@fitmate.vn` | `Linh-ao-hoa-7406` | Điểm thưởng, đơn hàng ở nhiều trạng thái |
| Khách quen | `khachquen@fitmate.vn` | `Bao-giay-kem-3852` | Yêu cầu đổi size đang chờ duyệt |
| Cộng tác viên | `congtacvien@fitmate.vn` | `Han-tui-gam-9164` | Link tiếp thị và hoa hồng |
| Khách mới | `khachmoi@fitmate.vn` | `MinhAnh-non-vai-5273` | Mã giới thiệu `REF-THUYLINH` |

## Trạng thái dự án

FitMate là đồ án môn học và đang chạy ở chế độ demo. Đơn hàng, khách hàng và phần lớn số liệu trên web là dữ liệu mẫu. VNPAY và MoMo là mô phỏng, khi thử hãy nhập OTP `123456` và đừng chuyển tiền thật.

Để bán thật, việc tiếp theo là kết nối cổng VNPAY và MoMo chính thức, tự động đối soát chuyển khoản và tắt chế độ demo.

## Đội ngũ

FitMate do [**Huy**](https://github.com/leminhhuy-ute), [**Đô**](https://github.com/mittododo) và **Vy** cùng xây dựng, từ website tới các tính năng AI.
