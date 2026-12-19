# Bàn giao storefront FitMate

Nhánh làm việc **fitmate/storefront-p0-p2** bắt đầu từ **production @ a92ea20**. Workflow [deploy.yml](.github/workflows/deploy.yml) chỉ kích hoạt khi push vào production. Bản phát hành tự động mới nhất của repo trỏ tới đúng commit a92ea20. Trang chủ đang chạy trả HTTP 200 khi kiểm tra đọc. Mã sửa nằm trên nhánh cục bộ.

## P0 · Checkout và sản phẩm

- Checkout khách vãng lai mặc định để trống thông tin. Backend kiểm tra tên, SĐT, địa chỉ nếu giao tận nơi và email nếu khách nhập. Đơn COD dùng cùng quy tắc tính giá với giỏ và báo giá checkout.
- Giao tiêu chuẩn dùng mức 25.000đ và ngưỡng miễn phí 399.000đ theo quy tắc backend của nhánh production. Phạm vi và giờ giao hỏa tốc, ETA tiêu chuẩn, địa chỉ và giờ nhận tại cửa hàng cần xác nhận thực tế. Địa chỉ nhận đã xác minh có thể cấu hình qua FITMATE_PICKUP_ADDRESS.
- Storefront chỉ hiển thị COD theo cấu hình mặc định. FITMATE_DEMO_PAYMENTS=1 cho phép VNPAY/MoMo thử nghiệm khi NODE_ENV khác production. Cần tích hợp cổng thanh toán thật trước khi mở trả trước trên storefront.
- Hàng mới dùng ngày mở bán hoặc ngày tạo hợp lệ. Catalog nhập hiện có thiếu ngày mở bán nên các mẫu thiếu ngày xếp sau các mẫu đã có ngày. Bán chạy vẫn là lựa chọn riêng.
- Đã bỏ số người xem và số đã bán theo tuần từng suy ra từ soldCount. Đánh giá chỉ có nhãn đã mua khi tài khoản tác giả có đơn giao thành công chứa đúng sản phẩm. Đơn mẫu và giao dịch sandbox được loại khỏi xác minh.
- Bảng số đo, phom và dữ liệu người mẫu hiện có được đặt cạnh lựa chọn size trong trang sản phẩm, xem nhanh và mua set. Phom Oversize vai rơi của FM-TOP-035 và mẫu cùng dòng FM-TOP-026 dựa trên mô tả chi tiết trong catalog.
- Rà thêm 10 SKU nổi bật FM-TOP-001, 002, 003, FM-ACC-004, FM-TOP-006, 008, 009, 013, 015 và 022. Không còn SKU cần ẩn nhãn do xung đột phom trong nhóm đã rà.

## P1 · Mua kèm và ưu đãi

- Trang sản phẩm và giỏ dùng chung bước chọn món, màu và size. Đề xuất xét nhóm hàng bổ sung, phong cách, dịp sử dụng và tồn biến thể. Set hiển thị tiền từng món, tổng và ưu đãi từ báo giá backend.
- Checkout hiển thị ưu đãi đủ điều kiện trước và thu gọn nhập mã. Điểm FitPoint và voucher hiện có đi qua báo giá. Camera, Tủ đồ và So sánh giữ vai trò phụ.

## P2 · Khám phá, đo lường và báo hàng

- Hai URL /do-di-hoc-duoi-500k và /phoi-do-di-lam dùng catalog và bộ lọc hiện có kèm điều kiện biến thể còn hàng. FITMATE_SITE_URL đổi tên miền chính tắc nếu cần. Sitemap bỏ tham số lọc và theo dõi. Product/Offer dùng giá và tồn theo đúng màu, size trong catalog.
- Telemetry hiện có lưu các bước xem sản phẩm, thêm giỏ, bắt đầu checkout, tạo đơn và giao thành công trong SQLite. Quản trị hiển thị số phiên và số đơn. API analytics nội bộ có nhóm theo UTM source, medium và campaign, không nhận thông tin người mua. Sự kiện đơn hàng được khử trùng lặp theo mã đơn.
- Báo hàng cho thành viên dùng thông báo trong FitMate. Nhân viên nhập tồn thực tế cho đúng màu và size rồi gửi cho tài khoản đã đăng ký. Báo hàng cho khách vãng lai cần kênh gửi được phê duyệt. Auto-review chặn phương án chuyển email đăng ký của khách sang Resend vì payload và đích đến này chưa được phê duyệt cụ thể.

## Kiểm tra

- Build TypeScript và Vite. Bộ kiểm thử API có 18 ca, gồm thanh toán thử nghiệm, báo giá, xác minh đánh giá, tồn màu/size, báo hàng và khử trùng lặp sự kiện đơn.
- Chromium cục bộ với SQLite tạm kiểm tra checkout khách COD trên mobile, trường trống và bắt buộc, giữ hoặc bỏ size khi đổi màu, xem nhanh, mua set, đề xuất trong giỏ, voucher đủ và thiếu điều kiện, trang đích, canonical, sitemap và Offer.
- Repo chưa có lệnh lint. Kiểm tra cú pháp Node, type-check trong build và git diff --check được chạy riêng.
