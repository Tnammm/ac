# Evrima Overlay 0.1.1

Overlay Tauri cho The Isle: Evrima, gồm HUD, bản đồ Gateway, thông tin nhân vật, tiện ích tính toán, Skin Editor và garage IslePilot. Ứng dụng không đọc bộ nhớ game, inject hay bypass EAC.

## Chạy và build

Cần Node.js 24, npm, Rust stable MSVC, Visual Studio Build Tools với C++, Windows SDK và WebView2.

```sh
npm ci
npm test
npm run build
npm run tauri dev
npm run tauri build
```

Đã kiểm tra trên Windows với Rust MSVC và Visual Studio Build Tools: `cargo check`, `npm test` (6/6), `npm run test:model`, `npm run build`, `cargo fmt --check` và Tauri NSIS release build đều thành công. Installer nằm tại `src-tauri/target/release/bundle/nsis/Evrima-Setup-x64.exe`. WebGL smoke test dùng Chromium headless và SwiftShader; chưa đo hiệu năng trên RTX 3050.

## Đăng nhập IslePilot

Trong ứng dụng Tauri, chọn Cài đặt → Đăng nhập Steam. Ứng dụng mở `https://islepilot.eu/api/overlay/auth/steam`, xác thực token bằng API `me` và chỉ lưu token sau khi IslePilot xác nhận. Nếu WebView bỏ lỡ redirect, có thể dán token hoặc toàn bộ callback URL vào trường dự phòng; URL chỉ được chấp nhận với scheme `isle-overlay://` hoặc `theisle-overlay://`. Log auth được ghi vào thư mục log của ứng dụng; giá trị query, token và mật khẩu không được ghi.

Endpoint hiện chuyển hướng tới `/api/player/steam/login?client=overlay`, rồi tới Steam OpenID. API `GET /api/overlay/me` hiện trả HTTP 403 với `not_official_overlay` cho client này; vì vậy token callback không được lưu và đăng nhập chưa thể hoàn tất nếu IslePilot chưa cho phép ứng dụng. Callback `isle-overlay://` và `theisle-overlay://` được nhận trong cửa sổ đăng nhập và trường dán dự phòng. Tự mở lại ứng dụng từ trình duyệt ngoài chưa được cấu hình; đăng ký giao thức toàn hệ thống có thể xung đột với overlay chính thức.

## Tính năng và giới hạn hiện tại

- Các màn hình HUD, bản đồ, Prime, kiểm tra xương, chiến đấu, mutation, Skin Editor và garage vẫn có trong ứng dụng. Chế độ Demo và dữ liệu người chơi/garage giả đã được gỡ.
- Garage gọi API IslePilot; các lệnh thay đổi nhân vật cần được xác nhận trước khi gửi.
- Skin Editor và Garage dùng model GLB theo loài Carnotaurus, Pachycephalosaurus và Tyrannosaurus; preset màu lưu cục bộ và nhập/xuất JSON, chưa áp dụng skin trực tiếp trong game. Nguồn và giấy phép CC0 nằm trong `THIRD-PARTY-NOTICES.md`.
- Bản đồ Gateway cần ảnh nền và tọa độ hiệu chuẩn do người dùng cung cấp.
- Phím tắt mặc định: F11 HUD, F9 tương tác chuột, F8 ẩn/hiện, F6 xương, F7 chiến đấu, F10 bản đồ.

Build frontend cảnh báo chunk xem model lớn hơn 500 kB (647.49 kB, 163.11 kB gzip). Đăng nhập thành công bị chặn bởi HTTP 403 của IslePilot; trình duyệt ngoài chưa được kiểm thử.
