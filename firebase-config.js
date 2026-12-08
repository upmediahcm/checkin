/**
 * CẤU HÌNH FIREBASE FIRESTORE CHO UP MEDIA
 * ---------------------------------------------------------
 * Hướng dẫn kích hoạt Firebase Realtime Database (Firestore):
 * 1. Truy cập https://console.firebase.google.com/ và tạo Project mới.
 * 2. Vào Project Settings -> General -> Your apps -> Add Web App (</>).
 * 3. Copy đối tượng `firebaseConfig` dán đè vào bên dưới.
 * 4. Vào Build -> Firestore Database -> Create database (chọn Start in test mode hoặc cấu hình rules).
 * 5. Push code lên GitHub Pages — dữ liệu nhân sự, chấm công, giao việc và mặt bằng 3D sẽ đồng bộ realtime!
 *
 * Lưu ý: Nếu chưa điền API Key (để nguyên giá trị mẫu bên dưới),
 * ứng dụng sẽ tự động chạy chế độ LocalStorage Fallback để bạn trải nghiệm ngay lập tức.
 */

export const firebaseConfig = {
  apiKey: "AIzaSyDRQohVykB95EFz6pTM_sh7kWZOBD15S1s",
  authDomain: "checkin-a4236.firebaseapp.com",
  projectId: "checkin-a4236",
  storageBucket: "checkin-a4236.firebasestorage.app",
  messagingSenderId: "541904692771",
  appId: "1:541904692771:web:9f12a3d60582c2b8d5f396",
  measurementId: "G-NYDS5TBH1N"
};

export function isFirebaseConfigured() {
  return (
    Boolean(firebaseConfig.apiKey) &&
    !firebaseConfig.apiKey.includes("YOUR_") &&
    Boolean(firebaseConfig.projectId) &&
    !firebaseConfig.projectId.includes("YOUR_")
  );
}
