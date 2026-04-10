# Mini Shop Backend API

Backend API dùng `Express` + `Session` theo yêu cầu:

- Đăng nhập bằng session
- Theme bằng cookie (`light`/`dark`, sống 10 phút)
- Trang cá nhân có bộ đếm số lần truy cập `/profile`
- Đăng xuất
- Mini Shop API: xem sản phẩm, thêm giỏ hàng, xem giỏ, trang quản trị

## 1) Cài đặt

```bash
npm install
npm start
```

Server chạy ở: `http://localhost:3000`

> Nếu máy chưa có Node.js/NPM thì cần cài trước.

---

## 2) Danh sách route

### A. Theo yêu cầu chính

- `GET /`
  - Trả về tiêu đề `Mini Profile App`
  - Nếu chưa đăng nhập: `Bạn chưa đăng nhập`
  - Nếu đã đăng nhập: `Xin chào, <username>`
  - Trả về `theme` đọc từ cookie

- `GET /set-theme/:theme`
  - Chỉ nhận `light` hoặc `dark`
  - Lưu cookie `theme` sống 10 phút

- `GET /login`
  - Mô tả cách đăng nhập

- `POST /login`
  - Body: `{ "username": "alice" }`
  - Lưu `username`, `loginTime` vào session

- `GET /profile`
  - Chỉ truy cập khi đã đăng nhập
  - Trả về `username`, `loginTime`, `profileVisitCount`
  - Mỗi lần refresh tăng bộ đếm +1

- `GET /logout`
  - Xóa session
  - Sau logout, `/profile` trả về `401` + gợi ý `/login`

### B. Mini Shop API

- `GET /products` - danh sách sản phẩm
- `POST /cart/add` - thêm vào giỏ (cần login)
- `GET /cart` - xem giỏ hàng (cần login)
- `GET /admin` - trang quản trị (chỉ user `admin`)

---

## 3) Gợi ý test nhanh bằng Postman

1. `POST /login` với `username=alice`
2. `GET /profile` nhiều lần để thấy `profileVisitCount` tăng
3. `GET /set-theme/dark` rồi gọi lại `GET /`
4. `GET /products`
5. `POST /cart/add` với body `{ "productId": 1, "quantity": 2 }`
6. `GET /cart`
7. `GET /logout`, sau đó gọi lại `GET /profile`
