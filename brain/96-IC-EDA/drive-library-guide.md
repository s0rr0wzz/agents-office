# Google Drive Document Library ("Tài Liệu")

Thuộc [[MOC-IC-EDA]] và ghế `doclib` (**DRIVE DOCS**).

## Cơ chế đọc nhanh & tiết kiệm 95–99% token
1. **Chỉ mục cục bộ SQLite FTS5 (`data/drive-cache/index.sqlite`)**: Lưu metadata (`id`, `modifiedTime`) của toàn bộ cây thư mục Google Drive `"Tài Liệu"` (`CBRS`, `CCopt`, `Design Compiler User Guide`, `Document_ICC2`, `Fusion Compiler`, `ICC2`, `Implementation`, `Innovus`, `Innovus_26`, `IR drop`, `Sign-off Tool`, `Tweaker`, `User`).
2. **Parse 1 lần duy nhất (0 AI token)**: Khi cần đọc file mới hoặc file vừa sửa (`modifiedTime` đổi), server tự tải về tạm, tách chữ theo từng trang bằng Apple `PDFKit` bản địa (hoặc `gdrive export` / `textutil`), đánh chỉ mục FTS5 BM25 rồi xóa file tạm. File không đổi **không bao giờ tải hay parse lại**.
3. **Ngân sách ngữ cảnh cứng (Hard Token Budget)**: Mỗi câu hỏi chỉ tìm cục bộ bằng BM25 (<10ms, 0 token) và đưa **tối đa 5 đoạn khớp nhất (<= 6.000 ký tự ≈ ~1.500 token)** vào Gemini **Helium** kèm đúng số trang `[Tên file · trang X]` — tránh hoàn toàn việc nạp cả file PDF hàng trăm trang lặp đi lặp lại.

## Lệnh nhanh & API
- Xem trạng thái chỉ mục: `GET /api/drive/status`
- Đồng bộ thêm file mới từ Drive (0 AI token): `POST /api/drive/sync`
- Tìm nhanh cục bộ không tốn AI token: `GET /api/drive/search?q=<từ-khóa>`
