# Gói bài tập Session 13: Review và Refactor

Cần Node.js 22.13 trở lên, Git (kèm Git Bash trên Windows) và Antigravity IDE. Không bắt buộc công cụ trả phí.

| Thư mục | Dùng cho |
|---|---|
| ex01/app ... ex06/app | Bài 01 đến Bài 06 |
| ex07/app, ex08/app | Bài 07, Bài 08 |
| ex10/docs | Yêu cầu đầu vào của Bài 10 |
| ex11/app, ex12/app | Bài 11, Bài 12 |
| starter-booking-app | Bài 09, 10 (và 13, 14, 15 nếu chưa có dự án riêng) |
| templates/ | Mẫu nhật ký giao việc và biên bản review |

## Bắt đầu một bài

Chép thư mục dự án (ví dụ ex01/app) ra chỗ làm bài của bạn, mở đúng thư mục đó trong Antigravity, rồi:

```text
git init
git add .
git commit -m "chore: starting point"
npm install
npm test
```

Commit đầu tiên là mốc để bạn xem agent đã đổi gì.

## Chạy web

Mở hai cửa sổ terminal, chạy `npm run server` ở một cửa sổ và `npm run dev` ở cửa sổ kia. Web ở http://localhost:5190, API ở http://localhost:5191. Chỉ chạy một dự án tại một thời điểm.

- Muốn dữ liệu về ban đầu: tắt server, xóa tệp server/data.db, chạy lại.
- Dữ liệu mẫu nằm ở tuần 15/03/2027. Khi tự đặt thử, chọn ngày trong tương lai.

## Gửi một yêu cầu thử (Git Bash, khi server đang chạy)

```bash
curl -i -X POST http://localhost:5191/api/bookings -H "content-type: application/json" -d '{"roomId":1,"owner":"Nam","title":"Thu","date":"2027-04-05","startTime":"09:00","endTime":"10:00"}'
```

Nếu chữ tiếng Việt bị lỗi khi gõ trong lệnh, dùng chữ không dấu hoặc nhờ agent viết một tệp script gửi yêu cầu.

Không đưa khóa API, mật khẩu hay tệp cấu hình MCP lên GitHub.
