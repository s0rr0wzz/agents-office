# EDA Flow Optimization Playbook

Thuộc [[MOC-IC-EDA]]. Mục tiêu tối ưu toàn diện PPA (Power · Performance · Area) và TAT (Turnaround Time):

1. **RTL & Synthesis**: Sửa bottleneck sớm ở RTL (pipeline, bit-width, clock gating, reset cleanly) trước khi ép tool ở PnR.
2. **Floorplan & Placement**: Tối ưu macro placement, keepout margin, density control và congestion map sớm; tránh fix timing trên floorplan xấu.
3. **CTS & Routing**: Cân bằng clock skew/latency, NDR rules hợp lý, giảm crosstalk và via resistance.
4. **Timing Closure & ECO**: Phân biệt rõ setup vs hold, kiểm tra SDC (false path / multicycle / clock groups) trước khi chạy ECO.
5. **Runtime & License**: Song song hóa đa luồng đúng điểm hòa vốn, tách checkpoint rõ ràng, theo dõi QoR regression ở mọi thay đổi.
