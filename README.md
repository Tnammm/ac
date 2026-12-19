# Evrima Overlay 0.1.1

Bản dựng lại từ nội dung dự án trong cuộc trò chuyện. Gói nguồn 0.1.0 và tài nguyên hình ảnh cũ không còn trong workspace. Bản này dùng icon móng vuốt, không chứa video cá nhân hay bộ cài cũ.

## Chạy thử

Dùng Node 24 và npm. Chạy lần lượt trong thư mục gốc.

```sh
npm ci
npm test
npm run build
npm run dev
```

Trình duyệt chạy Demo. Để thử giao diện tự động, chạy `npx vite preview --port 4173` và `node smoke.mjs` ở terminal khác. Đặt biến CHROME tới Chromium nếu khác /usr/bin/chromium.

## Windows

Cài Rust stable, Visual Studio Build Tools với C++, Windows SDK và Edge WebView2. Sau khi cài gói npm, chạy `npm run tauri dev` hoặc `npm run tauri build` để tạo bộ cài NSIS. Chưa kiểm thử trên Windows hoặc với tài khoản IslePilot thật.

- F11 chuyển HUD và menu. F9 đổi tương tác chuột, F8 ẩn hoặc hiện. F6 mở xương, F7 mở chiến đấu, F10 mở bản đồ.
- Cài đặt cho phép chọn Demo, đăng nhập Steam qua IslePilot, chỉnh độ đục HUD. Token lưu tại Windows Credential Manager. Lệnh gara thật có thể thay đổi hoặc xóa nhân vật. Kiểm tra kỹ server trước khi xác nhận.
- Bản đồ cần ảnh Gateway của bạn và tọa độ hai góc theo cm. Nhấp bản đồ để đánh dấu.
- Chế độ live ghi biến động HP. Dữ liệu từng đòn và tình trạng xương chưa xác nhận trên server. Máy tính xương dùng số nhập tay. Gợi ý mutation chỉ mang tính tham khảo.
- Mô hình 3D là bản minh họa. Có thể lưu bộ màu, xuất và nhập JSON. Áp dụng skin chỉ trong Demo.
- Bản khôi phục có bố cục HUD cố định, chưa khôi phục kéo widget, đổi phím, đồng bộ điểm bản đồ và một số tùy chọn lọc, chỉnh màu của bản trước.
