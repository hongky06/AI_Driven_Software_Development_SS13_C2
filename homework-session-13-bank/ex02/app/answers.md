# Kết quả kiểm tra và sửa lỗi — Bài 02 (`ex02/app`)

## 1. Nguyên nhân gốc rễ

Tại sao cả 26 test ban đầu đều qua nhưng máy chủ vẫn tắt? Vì bộ test cũ chưa từng gửi JSON hỏng (`{bad`), thân rỗng (`""`) hoặc `null` vào các đường API có đọc body.

Trong `server/index.js`, trước khi sửa có hai kiểu lỗi:

1. `POST /api/bookings` (dòng 110–112):
   - Gọi `const body = JSON.parse(raw);` không có `try/catch` → gửi `{bad` hoặc thân rỗng `""` ném `SyntaxError` làm tắt tiến trình Node.js.
   - Destructure `const { ... } = body;` không kiểm tra object thuần → gửi `null` ném `TypeError: Cannot destructure property 'roomId' of 'body' as it is null.` làm tắt tiến trình Node.js.
2. `PATCH`/`POST /api/bookings/:id/cancel` (dòng 201):
   - Gọi `const parsed = JSON.parse(raw);` bên trong `if (raw.trim())` không có `try/catch` → gửi `{bad` ném `SyntaxError` làm tắt tiến trình Node.js.
   - Không kiểm tra object thuần → gửi `null` hoặc `[]` vẫn đi tiếp thay vì trả `400`.
3. `PATCH /api/bookings/:id/reschedule`:
   - Đã có `try/catch` quanh `JSON.parse`, nhưng chưa kiểm tra `isPlainObject` nên gửi `null`/thân rỗng đi xuống bước kiểm tra giờ (trả `Giờ kết thúc phải sau giờ bắt đầu` thay vì `Dữ liệu không hợp lệ`).
4. Handler `createServer(async (request, response) => { ... })`:
   - Không có `try/catch` tổng và không bọc `new URL(...)`, nên bất kỳ lỗi bất đồng bộ nào chưa bắt đều có thể làm sập máy chủ.

## 2. Bảng kiểm thử TRƯỚC khi sửa

Chạy `npm run server` (port 5191), gửi từng dữ liệu rồi kiểm tra `GET /api/health` (đã ghi đầy đủ tại `evidence/before-probe.txt`):

| STT | Đường gọi | Dữ liệu gửi | Máy chủ trả | Còn chạy? |
|---:|---|---|---|---|
| 1 | Đặt lịch (`POST /api/bookings`) | `{bad` | Không trả lời (`UND_ERR_SOCKET` — `SyntaxError` tại `server/index.js:110`) | Không |
| 2 | Đặt lịch (`POST /api/bookings`) | `""` (để trống) | Không trả lời (`UND_ERR_SOCKET` — `SyntaxError` tại `server/index.js:110`) | Không |
| 3 | Đặt lịch (`POST /api/bookings`) | `null` | Không trả lời (`UND_ERR_SOCKET` — `TypeError` tại `server/index.js:112`) | Không |
| 4 | Đặt lịch (`POST /api/bookings`) | `{}` (thiếu trường) | `400 {"error":"Thông tin chưa hợp lệ"}` | Có |
| 5 | Đặt lịch (`POST /api/bookings`) | `[]` | `400 {"error":"Thông tin chưa hợp lệ"}` | Có |
| 6 | Đặt lịch (`POST /api/bookings`) | `"hello"` | `400 {"error":"Thông tin chưa hợp lệ"}` | Có |
| 7 | Hủy lịch (`PATCH /api/bookings/1/cancel`) | `{bad` | Không trả lời (`UND_ERR_SOCKET` — `SyntaxError` tại `server/index.js:201`) | Không |
| 8 | Hủy lịch (`PATCH /api/bookings/1/cancel`) | `""` (để trống) | `200 {"ok":true,"id":1,"status":"cancelled","cancelledIds":[1]}` | Có |
| 9 | Hủy lịch (`PATCH /api/bookings/1/cancel`) | `null` | `200 {"ok":true,"id":1,"status":"cancelled","cancelledIds":[]}` | Có |
| 10 | Hủy lịch (`PATCH /api/bookings/1/cancel`) | `{}` (thiếu trường) | `200 {"ok":true,"id":1,"status":"cancelled","cancelledIds":[]}` | Có |
| 11 | Hủy lịch (`PATCH /api/bookings/1/cancel`) | `[]` | `200 {"ok":true,"id":1,"status":"cancelled","cancelledIds":[]}` | Có |
| 12 | Đổi giờ (`PATCH /api/bookings/1/reschedule`) | `{bad` | `400 {"error":"Dữ liệu không hợp lệ"}` | Có |
| 13 | Đổi giờ (`PATCH /api/bookings/1/reschedule`) | `""` (để trống) | `400 {"error":"Giờ kết thúc phải sau giờ bắt đầu"}` | Có |
| 14 | Đổi giờ (`PATCH /api/bookings/1/reschedule`) | `null` | `400 {"error":"Giờ kết thúc phải sau giờ bắt đầu"}` | Có |
| 15 | Đổi giờ (`PATCH /api/bookings/1/reschedule`) | `{}` (thiếu trường) | `400 {"error":"Giờ kết thúc phải sau giờ bắt đầu"}` | Có |

> Ghi chú: Với dữ liệu mẫu có sẵn (`2027-03-15`), ở lần gửi số 8 (trước/sau khi sửa), lịch id `1` bị hủy nên ở các lần 9–11 trên cùng DB tạm, `cancelledIds` trả `[]`.

## 3. Cách sửa đã áp dụng

- Thêm helper `isPlainObject(value)` và `readJsonObject(request, {allowEmpty = false})` trong `server/index.js`:
  - Bọc `JSON.parse(raw)` trong `try/catch`.
  - Từ chối body rỗng khi `allowEmpty` là `false`.
  - Từ chối giá trị không phải object thuần (`null`, mảng `[]`, chuỗi, số, boolean).
  - Trả `{ok: false, error: 'Dữ liệu không hợp lệ'}` → máy chủ phản hồi `400` kèm thông báo tiếng Việt.
- Áp dụng `readJsonObject` thống nhất cho cả 3 route:
  - `POST /api/bookings` (`allowEmpty: false`)
  - `PATCH` / `POST /api/bookings/:id/cancel` (`allowEmpty: true` để giữ hành vi mặc định `scope = 'single'` khi không gửi body hoặc gửi `{}`)
  - `PATCH /api/bookings/:id/reschedule` (`allowEmpty: false`)
- Bọc `new URL(request.url, 'http://localhost')` (trả `400` nếu URL sai) và bọc toàn bộ handler `createServer` trong `try/catch` (trả `500 {"error":"Lỗi máy chủ"}` nếu phát sinh lỗi ngoài ý muốn, tránh làm sập tiến trình).
- Thêm 4 test mới trong `tests/safety.api.test.js` kiểm tra dữ liệu hỏng/rỗng/`null`/không phải object/thiếu trường trên cả 3 route (gồm cả `PATCH` và `POST` cho cancel) và kiểm tra `GET /api/health` luôn còn sống sau mỗi lần gửi.

## 4. Bảng kiểm thử SAU khi sửa

Chạy `npm test` đạt **30/30 test pass** (xem `evidence/tests-green-after-fix.txt`). Gửi lại đúng 15 dữ liệu trên vào `npm run server` (xem `evidence/after-probe.txt`):

| STT | Đường gọi | Dữ liệu gửi | Máy chủ trả | Còn chạy? |
|---:|---|---|---|---|
| 1 | Đặt lịch (`POST /api/bookings`) | `{bad` | `400 {"error":"Dữ liệu không hợp lệ"}` | Có |
| 2 | Đặt lịch (`POST /api/bookings`) | `""` (để trống) | `400 {"error":"Dữ liệu không hợp lệ"}` | Có |
| 3 | Đặt lịch (`POST /api/bookings`) | `null` | `400 {"error":"Dữ liệu không hợp lệ"}` | Có |
| 4 | Đặt lịch (`POST /api/bookings`) | `{}` (thiếu trường) | `400 {"error":"Thông tin chưa hợp lệ"}` | Có |
| 5 | Đặt lịch (`POST /api/bookings`) | `[]` | `400 {"error":"Dữ liệu không hợp lệ"}` | Có |
| 6 | Đặt lịch (`POST /api/bookings`) | `"hello"` | `400 {"error":"Dữ liệu không hợp lệ"}` | Có |
| 7 | Hủy lịch (`PATCH /api/bookings/1/cancel`) | `{bad` | `400 {"error":"Dữ liệu không hợp lệ"}` | Có |
| 8 | Hủy lịch (`PATCH /api/bookings/1/cancel`) | `""` (để trống) | `200 {"ok":true,"id":1,"status":"cancelled","cancelledIds":[1]}` (giữ mặc định `scope='single'`) | Có |
| 9 | Hủy lịch (`PATCH /api/bookings/1/cancel`) | `null` | `400 {"error":"Dữ liệu không hợp lệ"}` | Có |
| 10 | Hủy lịch (`PATCH /api/bookings/1/cancel`) | `{}` (thiếu trường) | `200 {"ok":true,"id":1,"status":"cancelled","cancelledIds":[]}` (giữ mặc định `scope='single'`) | Có |
| 11 | Hủy lịch (`PATCH /api/bookings/1/cancel`) | `[]` | `400 {"error":"Dữ liệu không hợp lệ"}` | Có |
| 12 | Đổi giờ (`PATCH /api/bookings/1/reschedule`) | `{bad` | `400 {"error":"Dữ liệu không hợp lệ"}` | Có |
| 13 | Đổi giờ (`PATCH /api/bookings/1/reschedule`) | `""` (để trống) | `400 {"error":"Dữ liệu không hợp lệ"}` | Có |
| 14 | Đổi giờ (`PATCH /api/bookings/1/reschedule`) | `null` | `400 {"error":"Dữ liệu không hợp lệ"}` | Có |
| 15 | Đổi giờ (`PATCH /api/bookings/1/reschedule`) | `{}` (thiếu trường) | `400 {"error":"Giờ kết thúc phải sau giờ bắt đầu"}` | Có |
