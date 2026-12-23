# IC & Flow Coding Standards

Thuộc [[MOC-IC-EDA]] và `rtldev` (RTL & Code Expert):

- **SystemVerilog / Verilog**: Dùng `always_ff` / `always_comb`, tránh latch ngoài ý muốn, tách rõ clock domain và kiểm tra CDC/RDC sạch trước khi tổng hợp.
- **Tcl (EDA scripts)**: Tách config khỏi logic, đặt namespace/proc rõ ràng, kiểm tra biến rỗng và log thời gian từng stage.
- **Python (Automation & QoR Parsing)**: Viết script sạch, đọc log lớn theo stream, xuất báo cáo so sánh QoR/PPA dạng bảng/CSV dễ đối chiếu.
