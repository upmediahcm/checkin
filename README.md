# 👑 CÔNG CHÚA CŨNG PHẢI ĐI LÀM — UP MEDIA (3D Isometric Chibi Office)

Ứng dụng web quản lý nhân sự, phòng ban, giao việc và chấm công GPS gamification 3D Isometric Chibi dành cho công ty **UP MEDIA**.

## ✨ Tính năng nổi bật
- **Không gian văn phòng 3D Isometric 45° (Three.js)**: Cổng chào UP MEDIA nền đen chữ trắng, đường nhựa trước cổng, vỉa hè, cây xanh, bãi đỗ xe mini, văn phòng cắt lớp (Cutaway) chia phòng ban & Phòng Tài Nguyên.
- **10 tạo hình nhân vật 3D Chibi (5 Nữ, 5 Nam)** + bảng tên lơ lửng + hoạt cảnh tự động:
  - Đang đi làm: chạy xe máy Chibi qua lại trước cổng.
  - Chấm công đúng giờ: chạy tung tăng qua cổng vào bàn làm việc.
  - Chấm công đi trễ: chạy vội qua cổng rồi vấp té ngã sấp mặt (icon choáng váng/mồ hôi) rồi lồm cồm bò dậy về bàn.
  - Vắng mặt: hiển thị trạng thái vắng ở ngoài.
- **Chấm công GPS (Haversine 50m)** + chế độ **Giả lập GPS 10m / 200m** cho Giám đốc test từ xa.
- **Build Mode (Mở rộng văn phòng)**: Giám đốc thêm ô sàn, vách ngăn, phòng ban mới và bàn ghế 3D; tọa độ lưu vào database.
- **Tương tác trực tiếp 3D**: Click Bảng thông cáo chung, Bảng chấm công công khai, hoặc Phòng Tài Nguyên (Web Portal + tài liệu).

## 🚀 Hướng dẫn cấu hình Firebase & Deploy GitHub Pages
1. Mở file `firebase-config.js` và dán thông tin `firebaseConfig` từ Firebase Console của bạn (bật **Firestore Database**).
   *(Nếu chưa điền key Firebase, app tự động dùng `localStorage` để chạy demo ngay lập tức).*
2. Push toàn bộ thư mục lên repository GitHub.
3. Vào **Settings → Pages → Deploy from branch (`main` / root)** để chạy trực tiếp trên GitHub Pages!
