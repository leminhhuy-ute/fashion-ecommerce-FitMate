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
- **Phòng thử đồ 3D & Camera (Lazy-loaded):** Three.js 360° có nút *Reset góc nhìn* & fallback ảnh tĩnh; Camera MediaPipe Pose xử lý cục bộ trên thiết bị, tự tắt khi đổi tab hoặc rời phòng thử.
- **Hybrid AI 4 tầng, Cache, FitMate Credit & Trần ngân sách 1.000.000đ/tháng:** Tách biệt điểm Loyalty và Credit AI; khi hết Credit (`0`) hoặc chạm trần ngân sách `100%`, luồng FAQ/SQL/Mua hàng/Phối quy tắc/3D vẫn hoạt động bình thường.
- **Dashboard Kinh tế & Quản trị:** Unit Economics (AOV 400K, lãi đóng góp 80K / 20%, điểm hòa vốn 35 đơn/tháng), mô phỏng dòng tiền 22 triệu đồng, thử nghiệm A/B và quản lý tồn kho Ready-stock.
