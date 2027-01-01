# Phương án chuyển chỗ chứa web (01/01/2027) — chờ chủ shop duyệt

## Vì sao chuyển
GitHub Pages ghi rõ không cho dùng làm nơi chứa miễn phí cho việc kinh doanh online / web bán hàng
(docs.github.com → GitHub Pages limits). Web có thể bị ngừng phục vụ. Ngoài ra có giới hạn 1 GB (web đang 445 MB).

## Đề xuất: Cloudflare Workers, phần "Static Assets", gói miễn phí
| Cần kiểm | Kết quả |
|---|---|
| Kinh doanh trên gói miễn phí | Không thấy điều khoản cấm; cấm nhận số thẻ ngân hàng (web không thu tiền) |
| Lượt xem | Không giới hạn, không tính phí với file tĩnh |
| Số file | Tối đa 20.000, web có khoảng 10.250 |
| Một file tối đa 25 MB | `nhan-dien.onnx` nặng 54 MB, phải cắt 3 phần, `tim-anh.js` tự ghép |
| Link đang có (`sp/….html`, `?size=`) | Chạy thử trên máy: giữ nguyên, không đổi đuôi |
| Điều khoản cần lưu ý | Cloudflare có quyền hạn chế nếu phần lớn lưu lượng là ảnh / file lớn. Shop nhỏ ít gặp; gặp thì lên gói trả phí |

Không chọn: Cloudflare Pages (tự bỏ đuôi `.html`, lệch link chuẩn đã khai với Google), Vercel miễn phí
(các bài so sánh ghi là cấm kinh doanh), Netlify miễn phí (các bài so sánh ghi khoảng 15 GB lượt tải mỗi tháng, hết thì web dừng).

## Các bước
1. Chủ shop mua tên miền, chưa trỏ đi đâu.
2. Chủ shop tạo tài khoản Cloudflare miễn phí, bật bảo mật hai lớp, cho kết nối đúng kho `B-o`.
3. Trợ lý thêm cấu hình (`wrangler.jsonc` với `html_handling: none`, `_redirects` cho trang chủ, bỏ thư mục không cần đăng), cắt file 54 MB.
4. Kiểm bản chạy thử ở địa chỉ tạm của Cloudflare. Web cũ vẫn chạy song song.
5. Chủ shop đổi nameserver của tên miền sang Cloudflare, gắn tên miền vào web.
6. Trợ lý đổi `siteUrl`, chạy `static_pages.py`, tạo lại mã QR.
7. Địa chỉ `github.io` chỉ còn trang chuyển hướng sang đúng mẫu ở tên miền mới, để link đã gửi khách không hỏng.
8. Gắn Search Console, Analytics, Merchant Center bằng tên miền mới.

Có trục trặc trước bước 7 thì web cũ vẫn còn nguyên. Giỏ hàng đang để dở và biểu tượng app trên điện thoại không chuyển theo.
Việc cập nhật hàng mỗi ngày không đổi: vẫn đẩy lên GitHub, Cloudflare tự lấy bản mới.
