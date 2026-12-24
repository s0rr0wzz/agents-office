// Agents Office — configuration (Beta).
// office.config.json is the shipped default; office.config.local.json (gitignored) overrides it;
// environment variables override both: AO_NAME, AO_BRAIN, PORT, AO_MODEL.
// V3.1 keys: mcp { allow, deny, departments } · tools { web } · timeout (seconds per agent run) — see mcp.mjs.
// V3.2 (16 Sep) keys: tools { browser } (Claude in Chrome for the agents, default on) · teams { enabled, max } (Agent Teams, default on, up to 4 desks) — see teams.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.dirname(fileURLToPath(import.meta.url));

function readJSON(p) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return {}; }
}

export function loadConfig() {
  const base = readJSON(path.join(ROOT, 'office.config.json'));
  const local = readJSON(path.join(ROOT, 'office.config.local.json'));
  const c = { name: 'Agents Office', brain: './brain', port: 4520, provider: 'agy', model: 'helium', planModel: 'neon', ...base, ...local }; // provider = agy · gemini · claude; default model = helium, plan/lead = neon
  if (process.env.AO_PROVIDER) c.provider = process.env.AO_PROVIDER;
  const prov = String(c.provider || 'agy').toLowerCase().trim();
  c.provider = ['agy', 'gemini', 'claude'].includes(prov) ? prov : 'agy';
  c.mcp = { allow: [], deny: [], departments: {}, ...(base.mcp || {}), ...(local.mcp || {}) };
  c.tools = { web: true, browser: c.provider === 'claude', ...(base.tools || {}), ...(local.tools || {}) }; // browser = Claude in Chrome (Claude provider only)
  c.teams = { enabled: true, max: 4, ...(base.teams || {}), ...(local.teams || {}) }; // V3.2 (16 Sep): Agent Teams
  c.drive = { folderId: '1EBdqbYCqiZb2AyRwhBzkyVd-pfwFOdyP', folderName: 'Tài Liệu', maxChunks: 5, maxContextChars: 6000, ...(base.drive || {}), ...(local.drive || {}) };
  if (process.env.AO_NAME) c.name = process.env.AO_NAME;
  if (process.env.AO_BRAIN) c.brain = process.env.AO_BRAIN;
  if (process.env.PORT) c.port = +process.env.PORT;
  if (process.env.AO_MODEL) c.model = process.env.AO_MODEL;
  if (process.env.AO_PLAN_MODEL) c.planModel = process.env.AO_PLAN_MODEL;
  c.port = +c.port || 4520;
  c.brainPath = path.resolve(ROOT, c.brain);
  return c;
}
