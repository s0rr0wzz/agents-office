// Agents Office — the roster (Beta). Who sits where is fixed (six pods, 35 seats); what each
// agent is called, does and uses is yours to change in office.agents.json.
//   built-in defaults  ← office.agents.json  ← <brain>/Agents Office/agents.json  ← office.agents.local.json (gitignored)
// Departments, leads and seats cannot be changed from these files; the office ignores such
// edits and says so. `brief` is the owner's standing instructions to that agent (multi-line),
// read before every task. Skills — how a kind of work is done — live beside the agents in
// skills.mjs. See CLAUDE.md for how to change agents with Claude Code.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadConfig } from './config.mjs';
import { AGENTS, DEPTS } from './src/data.js';
import { V1 } from './src/v1data.js';
import { MODEL_KEYS } from './src/models.js';

export const FILE = path.join(ROOT, 'office.agents.json');
export const EXTERNAL = path.join(ROOT, 'office.external-agents.json');
export const LOCAL = path.join(ROOT, 'office.agents.local.json');
export const brainFile = brainPath => path.join(brainPath, 'Agents Office', 'agents.json');
const EDITABLE = ['name', 'role', 'does', 'tools', 'brief', 'model', 'effort', 'adapter', 'external'];
const BRIEF_MAX = 2000;
const MODELS = MODEL_KEYS; // an agent's model, by name; empty = the office default
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max']; // V3.6.1: an agent's effort; empty = the office's, then the model's own

function validateAdapter(ad) {
  if (!ad || typeof ad !== 'object') return null;
  const type = String(ad.type || '').toLowerCase().trim();
  if (type === 'cli' && typeof ad.command === 'string' && ad.command.trim()) {
    return { type: 'cli', command: ad.command.trim(), args: Array.isArray(ad.args) ? ad.args.map(String) : [], timeoutSec: Number(ad.timeoutSec) || 180 };
  }
  if (type === 'http' && typeof ad.url === 'string' && /^https?:\/\//i.test(ad.url.trim())) {
    const headers = ad.headers && typeof ad.headers === 'object' ? Object.fromEntries(Object.entries(ad.headers).map(([k, v]) => [String(k), String(v)])) : {};
    return { type: 'http', url: ad.url.trim(), headers, timeoutSec: Number(ad.timeoutSec) || 120 };
  }
  return null;
}

export function defaults() {
  return AGENTS.map(a => { const p = V1.find(x => x.id === a.id) || {}; return { id: a.id, department: a.dept, lead: !!a.lead, name: a.name, role: p.role || '', does: p.tagline || '', tools: [], brief: '', model: '', effort: '', external: false, adapter: null }; });
}
// returns { agents, problems } — problems are human sentences, never thrown
export function validate(doc, base = defaults()) {
  const problems = [];
  const list = Array.isArray(doc) ? doc : Array.isArray(doc?.agents) ? doc.agents : null;
  if (!list) return { agents: base, problems: ['the file must be {"agents": [...]}'] };
  const out = base.map(a => ({ ...a, tools: [...a.tools] }));
  const seen = new Set();
  for (const e of list) {
    if (!e || typeof e !== 'object' || !e.id) { problems.push('an entry has no "id" — skipped'); continue; }
    let a = out.find(x => x.id === e.id);
    if (!a) {
      if ((e.external === true || e.adapter) && e.department && DEPTS[e.department] && e.department !== 'brain') {
        const id = String(e.id).toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 24);
        if (!id) { problems.push(`"${e.id}": invalid external agent id — skipped`); continue; }
        a = { id, department: e.department, lead: false, name: id.toUpperCase(), role: 'External Agent', does: '', tools: [], brief: '', model: '', effort: '', external: true, adapter: null };
        out.push(a);
      } else {
        problems.push(`"${e.id}" is not one of the ${AGENTS.length} seats — skipped (rename a seat, or set "external": true with a valid "department")`); continue;
      }
    }
    if (seen.has(e.id)) problems.push(`"${e.id}" appears twice — the later entry wins`);
    seen.add(e.id);
    if (e.department !== undefined && e.department !== a.department) problems.push(`"${e.id}": department cannot change (${a.department} → ${e.department}) — ignored`);
    if (e.lead !== undefined && !!e.lead !== a.lead) problems.push(`"${e.id}": lead cannot change — ignored`);
    for (const k of Object.keys(e)) if (!['id', 'department', 'lead', ...EDITABLE].includes(k)) problems.push(`"${e.id}": unknown field "${k}" — ignored`);
    if (e.name !== undefined) { const n = String(e.name).trim(); if (!n) problems.push(`"${e.id}": empty name — kept "${a.name}"`); else a.name = n.slice(0, 32).toUpperCase(); }
    if (e.role !== undefined) a.role = String(e.role).trim().slice(0, 80);
    if (e.does !== undefined) a.does = String(e.does).trim().slice(0, 400);
    if (e.tools !== undefined) { if (!Array.isArray(e.tools)) problems.push(`"${e.id}": tools must be a list — ignored`); else a.tools = e.tools.map(String).map(s => s.trim()).filter(Boolean).slice(0, 12); }
    if (e.external !== undefined) a.external = !!e.external;
    if (e.adapter !== undefined) {
      if (e.adapter === null) a.adapter = null;
      else {
        const ad = validateAdapter(e.adapter);
        if (ad) { a.adapter = ad; a.external = true; }
        else problems.push(`"${e.id}": adapter must be {type:"cli", command} or {type:"http", url} — ignored`);
      }
    }
    if (e.model !== undefined) {
      const m = String(e.model || '').toLowerCase().trim();
      if (!m) a.model = ''; else if (MODELS.includes(m)) a.model = m; else problems.push(`"${e.id}": model must be ${MODELS.join(', ')} (got "${e.model}") — kept ${a.model || 'the office default'}`);
    }
    if (e.effort !== undefined) { // V3.6.1: low · medium · high · xhigh · max, or empty
      const v = String(e.effort || '').toLowerCase().trim();
      if (!v) a.effort = ''; else if (EFFORTS.includes(v)) a.effort = v; else problems.push(`"${e.id}": effort must be low, medium, high, xhigh or max (got "${e.effort}") — kept ${a.effort || 'the default'}`);
    }
    if (e.brief !== undefined) { // a string, or a list of lines
      const b = (Array.isArray(e.brief) ? e.brief.map(String).join('\n') : String(e.brief)).trim();
      if (b.length > BRIEF_MAX) problems.push(`"${e.id}": brief is over ${BRIEF_MAX} characters — trimmed (put the long version in a skill)`);
      a.brief = b.slice(0, BRIEF_MAX);
    }
  }
  return { agents: out, problems };
}
function read(p) { if (!fs.existsSync(p)) return null; try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return { __error: e.message }; } }
export function loadRoster(brainPath = loadConfig().brainPath) {
  let agents = defaults(); const problems = [];
  const sources = [FILE, EXTERNAL, brainFile(brainPath), LOCAL];
  const label = p => p === FILE || p === LOCAL || p === EXTERNAL ? path.basename(p) : 'brain/Agents Office/agents.json';
  for (const p of sources) {
    const doc = read(p); if (!doc) continue;
    const rel = label(p);
    if (doc.__error) { problems.push(`${rel}: not valid JSON (${doc.__error.split('\n')[0]}) — ignored`); continue; }
    const r = validate(doc, agents); agents = r.agents; problems.push(...r.problems.map(x => `${rel}: ${x}`));
  }
  const baseDefs = defaults();
  const customised = agents.filter(a => { const d = baseDefs.find(x => x.id === a.id); return !d || a.name !== d.name || a.role !== d.role || a.does !== d.does || a.brief || a.external || a.adapter; }).length;
  return { agents, problems, customised, briefed: agents.filter(a => a.brief).length, external: agents.filter(a => a.external || a.adapter).length, files: sources.filter(p => fs.existsSync(p)).map(label) };
}
export const deptName = k => DEPTS[k]?.name || k;
