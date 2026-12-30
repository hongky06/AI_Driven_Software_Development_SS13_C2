# Nhật ký giao việc

## 1. Lời giao đã dùng

| Lần | Lời giao (chép nguyên văn) | Agent trả về gì | Bạn kiểm thế nào |
|---|---|---|---|
| 1 | "Soi đường sai của API, tự tái hiện một lỗi sập và giao agent sửa có test. Chạy npm run server, gửi thử ít nhất bốn dữ liệu sai vào các đường đặt và hủy lịch: sai dạng, để trống, null, thiếu trường. Sau mỗi lần, kiểm máy chủ còn chạy không. Giao agent, dán nguyên dòng lỗi: viết test trượt trước, sau đó sửa mọi đường cùng kiểu lỗi. Gửi lại đúng các dữ liệu trong bảng." | 1) Kiểm tra mã `server/index.js` và chạy 26 test gốc (26/26 pass). 2) Chạy `npm run server` và tái hiện 15 trường hợp dữ liệu sai; phát hiện `SyntaxError` tại `POST /api/bookings` (dòng 110) và `PATCH /api/bookings/:id/cancel` (dòng 201), `TypeError` khi gửi `null` tại `POST /api/bookings` (dòng 112), cùng thiếu kiểm tra object thuần trên `/cancel` và `/reschedule`. 3) Thêm 4 test mới vào `tests/safety.api.test.js`, chạy `npm test` thấy trượt đúng lỗi (26 pass / 4 fail, server sập). 4) Thêm helper `readJsonObject` + `try/catch` tổng cho `createServer`, sửa cả 3 route. 5) Chạy lại `npm test` (30/30 pass) và gửi lại đúng 15 payload xác nhận máy chủ luôn còn sống. | Chạy lại `npm test` và xem tệp bằng chứng trong `evidence/` (`before-probe.txt`, `tests-red-before-fix.txt`, `after-probe.txt`, `tests-green-after-fix.txt`). |

## 2. Một chỗ agent làm lệch hoặc làm thiếu

- Lệch gì: Không có lỗi sập còn sót; tuy nhiên với đường hủy lịch (`PATCH /api/bookings/:id/cancel`), khi gửi body rỗng `""` hoặc `{}`, agent giữ nguyên hành vi cũ là mặc định `scope = 'single'` (trả `200`) thay vì trả `400`.
- Phát hiện bằng cách nào: Đối chiếu lại bảng kết quả sau khi sửa (`evidence/after-probe.txt`) với quy tắc nghiệp vụ trong đề bài.
- Đã xử lý và kiểm lại ra sao: Ghi rõ lý do trong `answers.md` (body rỗng / `{}` là tùy chọn hợp lệ cho `scope`, không gây sập máy chủ; trong khi `{bad`, `null`, `[]`, `"hello"` đều trả `400 {"error":"Dữ liệu không hợp lệ"}` và được test xác nhận trong `tests/safety.api.test.js`). Đồng thời ở lần chạy test đầu tiên trong sandbox gặp lỗi `EPERM` khi mở port `127.0.0.1`, đã chạy lại ngoài sandbox để xác thực đầy đủ cả 30/30 test và 15 request probe.
