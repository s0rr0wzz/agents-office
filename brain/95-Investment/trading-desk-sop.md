# Quy trình Vận hành Phòng Phân tích & Đầu tư Chứng khoán (Trading Desk SOP)

Thuộc [[MOC-Investment]]. Ban `invest` vận hành theo mô hình **Khối Nghiên cứu & Quản lý Danh mục của một công ty chứng khoán thực thụ** theo khung giờ thị trường Việt Nam (GMT+7):

## 1. Lịch vận hành theo phiên giao dịch (Thứ 2 – Thứ 6)
- **08:15 — Pre-Market Morning Call (`ilead` + TEAM)**:
  - `macro`: điểm tin vĩ mô đêm qua (US market, DXY, tỷ giá USD/VND, lãi suất, dòng tiền).
  - `news`: tin doanh nghiệp, lịch cổ tức, KQKD, sự kiện tác động trong ngày.
  - `tech`: bản đồ hỗ trợ/kháng cự VN-Index và nhóm cổ phiếu Watchlist.
  - `risk`: xác định chế độ rủi ro phiên (`Risk-On` / `Neutral` / `Risk-Off`) và giới hạn giải ngân tối đa trong ngày.
  - `ilead` (Neon): tổng hợp thành **Bản tin Chiến lược Đầu phiên** có danh mục hành động rõ ràng.
- **11:45 — Mid-Session Pulse (`tech`)**:
  - Đánh giá sức mạnh dòng tiền phiên sáng, nhóm ngành dẫn dắt/phân hóa, các mã chạm vùng mua hoặc cảnh báo vi phạm hỗ trợ.
- **15:15 — End-of-Day Wrap (`ilead`)**:
  - Tổng kết phiên sau ATC, so sánh thực tế với kịch bản đầu phiên, cập nhật trạng thái [[watchlist]] và lập kế hoạch cho phiên kế tiếp.
- **16:00 Thứ 6 — Weekly Portfolio & Risk Audit (`risk`)**:
  - Rà soát tỷ trọng từng mã/ngành, tỷ lệ tiền mặt/cổ phiếu, hiệu suất tương đối và kỷ luật cắt lỗ theo [[risk-rules]].

## 2. Thang khuyến nghị & Điểm tin cậy (Conviction Score)
- **Trạng thái khuyến nghị**: `MUA MẠNH` · `TÍCH LŨY` · `NẮM GIỮ` · `HẠ TỶ TRỌNG` · `QUAN SÁT` · `TRÁNH`.
- **Conviction Score (1–5)**:
  - `5/5`: Đồng thuận cả Vĩ mô + Cơ bản (biên an toàn tốt) + Kỹ thuật + Catalyst gần + R/R >= 3:1.
  - `4/5`: Đồng thuận 3–4 trụ cột, R/R >= 2:1.
  - `3/5`: Theo dõi vùng mua, chờ thêm xác nhận dòng tiền hoặc định giá hấp dẫn hơn.
  - `1–2/5`: Không đạt chuẩn giải ngân.

## 3. Kỷ luật dữ liệu
- **Không bao giờ bịa giá khớp lệnh trực tiếp, số liệu VN-Index hôm nay hoặc KQKD chưa xác minh.** Nếu công cụ tra cứu web không trả về giá thời gian thực, phải ghi rõ `(cần xác nhận bảng giá live)` và tập trung vào khung kịch bản, ngưỡng kỹ thuật và tiêu chí hành động.
- Mọi hành động mua/bán thực tế luôn do **chủ công ty quyết định cuối cùng**.
