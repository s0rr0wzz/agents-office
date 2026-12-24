# Agents Office — Gemini (Antigravity) & Custom Departments Guide

> Personal/internal customization built on top of Sahni.ai's **Agents Office v3 (Beta)**. Original branding, notices, and [LICENSE](LICENSE) are preserved unchanged.

## 1. AI Backend & Model Policy
- **Provider**: `agy` (Antigravity CLI — Gemini models), with fallback support for `gemini` CLI and `claude` CLI via `provider` in `office.config.json` or `AO_PROVIDER`.
- **Model Tiering (Shared Account Quota Optimization)**:
  - **Office Default & Routing**: **Helium** (`gemini-helium-medium`) — fast, balanced, quota-efficient for all specialist desks.
  - **Department Leads & Team Planning**: **Neon** (`gemini-4-neon-high`) — assigned to all 9 department leads (`elead`, `lexi`, `mlead`, `olead`, `alead`, `dlead`, `ilead`, `iclead`, `xlead`), team planning (`planModel: "neon"`), and department onboarding interviews.
  - **Other available models**: **Hydrogen** (`gemini-4-hydrogen-medium`) and **Carbon** (`gemini-4-carbon-medium`, listed last and not used by default).
- **Shared Usage Tracking**: All agents share your signed-in Antigravity account quota. `/api/usage` tracks total runs, tokens, and per-model breakdown (`byModel`) across the rolling 5-hour window in `data/usage.json`.

## 2. Departments (9 Pods · 52 Agents)
In addition to the 6 original pods (`emails`, `sales`, `marketing`, `ops`, `fin`, `delivery`), this fork adds 3 dedicated pods with their own 3D desks, Brain knowledge folders, Routines support, and Skills:

1. **INVESTMENT (`invest` — 6 agents)**: Stock analysis & investment committee (`ilead` on Neon, plus `macro`, `fund`, `tech`, `news`, `risk` on Helium).
   - Brain: `brain/95-Investment/` (`MOC-Investment.md`, `watchlist.md`, `investment-framework.md`, `risk-rules.md`)
   - Skill: `skills/stock-analysis/SKILL.md`
2. **IC & EDA FLOW (`ic` — 6 agents)**: Semiconductor architecture, RTL/Tcl/Python coding, EDA flow & tool optimization (`iclead` on Neon, plus `rtldev`, `flowopt`, `toolguru`, `verif`, `icdata` on Helium).
   - Brain: `brain/96-IC-EDA/` (`MOC-IC-EDA.md`, `eda-flow-playbook.md`, `toolchain-reference.md`, `coding-standards.md`)
   - Skill: `skills/eda-flow-optimization/SKILL.md`
3. **EXECUTIVE SECRETARY (`exec` — 5 agents)**: Time optimization, Deep Work protection, daily briefs & live OpenAI Codex agent (`xlead` on Neon, `sched`/`brief`/`focus` on Helium, `codex` wired directly to OpenAI Codex CLI).
   - Brain: `brain/97-Executive/` (`MOC-Executive.md`, `time-rules.md`, `daily-rhythm.md`, `external-agents-guide.md`)
   - Skill: `skills/executive-time-optimization/SKILL.md`

## 3. Plugging In External Agents (Codex CLI or HTTP Webhooks)
Edit [`office.external-agents.json`](office.external-agents.json) (reloaded live without restart) or `POST /api/agents/external`:
- **CLI Adapter** (`"type": "cli"`): specify `"command"` and `"args"` (`{{prompt}}`, `{{system}}`, `{{user}}`, or stdin). `codex` is pre-wired to `codex exec --skip-git-repo-check --sandbox read-only`.
- **HTTP Adapter** (`"type": "http"`): specify `"url"` and optional `"headers"`.
- Bind to an existing seat (like `codex`) or add a brand-new agent with `"external": true` and a valid `"department"`.

## 4. Viewing on Mobile / Phone
- On startup, `npm start` prints both `http://localhost:4520` and your LAN URL (`http://<MAC-IP>:4520`).
- Open the LAN URL on your phone (same Wi-Fi). On narrow screens (`<= 820px`), the task panel collapses behind the **☰ TASKS** button so you can explore the full 3D office cleanly.
- For remote access outside home Wi-Fi, use a private VPN like **Tailscale** rather than exposing port `4520` publicly.
