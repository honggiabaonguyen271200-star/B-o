# Soát trải nghiệm toàn bộ website bằng skill impeccable — 02/12/2026

Cách làm: một phiên duy nhất vừa xem ảnh chụp từng trang (điện thoại 390px + máy tính 1280px) vừa chạy bộ soát tự động của impeccable. Bài bản gốc yêu cầu hai trợ lý chấm độc lập; ở đây chỉ có một, nên điểm số là đánh giá của một người chấm, không phải kết quả đối chiếu.

Phạm vi: trang chủ, danh mục, trang hãng, trang mẫu, giỏ, gửi yêu cầu, hướng dẫn size, chính sách, bảo mật, giới thiệu, liên hệ; các trạng thái: menu, bộ lọc, thêm nhanh, giỏ nhỏ, tìm không ra.

## Điểm theo 10 tiêu chí Nielsen (0–4)

| # | Tiêu chí | Trước | Sau | Ghi chú |
|---|---|---|---|---|
| 1 | Cho khách biết web đang làm gì | 3 | 3 | Thêm giỏ có xác nhận, size đang chọn ghi rõ |
| 2 | Nói ngôn ngữ của khách | 3 | 3 | "Code nữ", "GS", "40Y" có giải thích ở trang chọn size |
| 3 | Khách kiểm soát được, lùi được | 3 | 3 | Sửa giỏ, xoá lọc, không tự xoá giỏ |
| 4 | Nhất quán | 3 | 3 | Dải cam kết lặp lại 2 lần ở trang chủ (giữa trang và cuối trang) |
| 5 | Ngăn lỗi | 3 | 3 | Bắt chọn size trước khi thêm giỏ; ô điền đều không bắt buộc |
| 6 | Nhận ra thay vì phải nhớ | 2 | 3 | Đã sửa: tường 25 ô hãng, bộ lọc xếp hãng 1 mẫu lên đầu |
| 7 | Nhanh cho khách quen | 3 | 3 | Tìm theo mã / biệt danh, thêm nhanh, link lọc chia sẻ được |
| 8 | Gọn, không thừa | 2 | 2 | Trang chủ còn dài (12 khối); hộp tin nhắn ở trang gửi yêu cầu lộ link rất dài |
| 9 | Giúp khách gỡ lỗi | 3 | 3 | Tìm không ra có gợi ý; link mẫu hết hàng vẫn mở được |
| 10 | Trợ giúp | 4 | 4 | Câu hỏi thường gặp, hướng dẫn size, lưu ý form theo dòng |
| | **Tổng** | **29/40** | **30/40** | Mức tốt (đa số web thật ở khoảng 20–32) |

## Đã sửa trong lần này

| Mã | Mức | Ở đâu | Lỗi | Đã làm |
|---|---|---|---|---|
| F1 | P1 | Trang chủ, "Theo thương hiệu" | 25 ô hãng xếp dài gần 3 màn hình điện thoại, hơn nửa là hãng "có sẵn vài mẫu" | Hiện 12 hãng chính (có logo hoặc từ 10 mẫu) + ô "Tất cả"; 9 hãng còn lại sau nút "Xem thêm hãng khác" |
| F2 | P1 | Ô hãng tên dài | Chữ "MAISON MIHARA YASUHIRO" tràn khỏi ô, đè lên tên bên dưới | Tên dài dùng cỡ chữ nhỏ hơn, tự xuống dòng |
| F3 | P2 | Bộ lọc, mục Thương hiệu | Hãng 1 mẫu (Reebok, Champion…) xếp trên New Balance, Nike | Xếp theo thứ tự hãng chính, hãng khác theo số mẫu |
| F4 | P2 | Danh mục trên điện thoại | Dòng "1379 mẫu có …" bị cắt chữ | Điện thoại ghi gọn "1379 mẫu" |
| F5 | P3 | Hộp thêm nhanh | "Từ1.500.000₫" dính liền | Thêm khoảng cách |

Kèm các sửa của lượt soát tự động cùng ngày (tương phản chữ phụ, cột chữ trang chính sách, vùng bấm, tiêu đề ẩn): xem `AGENTS.md`, mục skill impeccable.

## Chủ shop đã quyết 02/12: làm F6 và F7 (đã xong), F8 giữ nguyên

- F6: bỏ khối "Mẫu theo hãng" và dải cam kết giữa trang chủ (dải cam kết vẫn có ở cuối mọi trang).
- F7: hộp "Tin nhắn soạn sẵn" thu gọn, bấm "Xem đầy đủ tin nhắn" để mở; tin nhắn chép đi vẫn đầy đủ.

## Danh sách khi soát

| Mã | Mức | Ở đâu | Vấn đề | Đề xuất |
|---|---|---|---|---|
| F6 | P2 | Trang chủ | 12 khối nối nhau; "Mẫu theo hãng" lặp ý với "Hàng sẵn, mua ngay" và "Theo thương hiệu"; dải cam kết xuất hiện 2 lần | Bỏ bớt 1–2 khối (ứng viên: "Mẫu theo hãng", dải cam kết giữa trang) |
| F7 | P2 | Trang gửi yêu cầu | Hộp "Tin nhắn soạn sẵn" hiện nguyên link tóm tắt rất dài, trông rối | Thu gọn hộp, bấm mới xem đầy đủ; nội dung chép đi vẫn giữ nguyên |
| F8 | P3 | Trang mẫu | Mẫu còn 1 size vẫn hiện 5–6 ô size đã hết | Giữ (đang dùng để mời khách nhắn shop) hoặc chỉ hiện 2 size kề bên |

## Theo từng kiểu khách

- **Khách lướt điện thoại, hay bị ngắt quãng:** thanh đáy trang mẫu luôn có "Nhắn shop" và "Thêm giỏ"; giỏ không tự xoá. Điểm vướng còn lại: trang chủ dài (F6).
- **Khách lần đầu:** bước chép tin nhắn rồi dán vào Messenger là bước lạ nhất; trang đã giải thích ngay cạnh nút. Hộp tin nhắn rối (F7) làm bước này trông khó hơn thực tế.
- **Khách dùng bàn phím / trình đọc màn hình:** có viền focus, banner có nút tạm dừng, tiêu đề đã đúng cấp. Thanh chữ chạy đầu trang không dừng được (lựa chọn của chủ shop, tự tắt khi máy bật "giảm chuyển động").

## Bộ soát tự động

Sau khi sửa, 10 trang × 2 cỡ màn hình còn: cảnh báo dấu gạch ngang dài (giọng văn của shop, giữ), 1 dòng dài ở ô lưu ý trang liên hệ, và 1 báo nhầm về tương phản nút "Khám phá giày sẵn size" (nút thật là chữ đậm trên nền trắng).
