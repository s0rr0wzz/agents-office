# External Agents Guide (Codex & Custom Adapters)

Thuộc [[MOC-Executive]]. Chủ công ty có thể gắn thêm bất kỳ agent bên ngoài nào (như **OpenAI Codex CLI**, Ollama, script CLI tự viết, n8n, LangGraph hoặc API HTTP) bằng file `office.external-agents.json` ở thư mục gốc của repo (không cần sửa code, tự reload không cần khởi động lại server):

- **CLI Adapter** (`"type": "cli"`): chỉ định `"command"` (vd `"codex"`) và `"args"` (hỗ trợ `{{prompt}}`, `{{system}}`, `{{user}}` hoặc truyền qua `stdin`). Ghế `codex` đã được nối sẵn trực tiếp tới `codex exec --skip-git-repo-check --sandbox read-only`.
- **HTTP Adapter** (`"type": "http"`): chỉ định `"url"` và `"headers"` — server gửi JSON `{ agent, system, user, prompt }` và nhận phản hồi từ `reply` / `response` / `text` / `result`.
- **Gắn vào ghế có sẵn (như `codex`)** hoặc **tạo agent mới** bằng cách thêm `"external": true` và `"department"` hợp lệ (`exec`, `invest`, `ic`, v.v.).
- Cũng có thể đăng ký nhanh qua API: `POST /api/agents/external`.
