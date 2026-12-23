# External Agents Guide (Muse & Custom Adapters)

Thuộc [[MOC-Executive]]. Chủ công ty có thể gắn thêm bất kỳ agent bên ngoài nào (như **Muse**, script CLI tự viết, n8n, LangGraph hoặc API HTTP) bằng file `office.external-agents.json` ở thư mục gốc của repo (không cần sửa code, tự reload không cần khởi động lại server):

- **CLI Adapter** (`"type": "cli"`): chỉ định `"command"` (vd `"muse"`) và `"args"` (hỗ trợ `{{prompt}}`, `{{system}}`, `{{user}}` hoặc truyền qua `stdin`).
- **HTTP Adapter** (`"type": "http"`): chỉ định `"url"` và `"headers"` — server gửi JSON `{ agent, system, user, prompt }` và nhận phản hồi từ `reply` / `response` / `text` / `result`.
- **Gắn vào ghế có sẵn (như `muse`)** hoặc **tạo agent mới** bằng cách thêm `"external": true` và `"department"` hợp lệ (`exec`, `invest`, `ic`, v.v.).
- Cũng có thể đăng ký nhanh qua API: `POST /api/agents/external`.
