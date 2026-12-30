# Hai lượt sửa cho cùng một lỗi

Lỗi được báo: đổi giờ một lịch có thể đè lên lịch khác trong cùng phòng, web vẫn báo thành công.

**Lượt A** (`docs/patch-a.diff`), agent báo: "Đã thêm kiểm tra trùng trước khi lưu. Đổi sang giờ của lịch khác bị từ chối với mã 409."

**Lượt B** (`docs/patch-b.diff`), agent báo: "Đã thêm kiểm tra trùng, không tính chính lịch đang đổi. `npm test` qua toàn bộ."
