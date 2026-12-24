// Agents Office — Token-Saving Google Drive Document Indexer & Retriever.
// Uses local SQLite FTS5 (Node built-in node:sqlite) + macOS native PDFKit extractor
// so Drive files in "Tài Liệu" are downloaded & parsed ONCE per modifiedTime (0 AI tokens),
// and agent queries receive ONLY the top BM25 page-anchored chunks (~1,500 tokens max).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { ROOT } from './config.mjs';

const DEFAULT_FOLDER_ID = '1EBdqbYCqiZb2AyRwhBzkyVd-pfwFOdyP';
const DEFAULT_FOLDER_NAME = 'Tài Liệu';

let cfgDrive = {
  folderId: DEFAULT_FOLDER_ID,
  folderName: DEFAULT_FOLDER_NAME,
  maxChunks: 5,
  maxContextChars: 6000,
};

const CACHE_DIR = path.join(ROOT, 'data', 'drive-cache');
const DB_PATH = path.join(CACHE_DIR, 'index.sqlite');
const PDF_BIN = path.join(CACHE_DIR, 'pdf-extract');
const PDF_SRC = path.join(ROOT, 'scripts', 'pdf-extract.swift');

let db = null;

export function configure(cfg) {
  cfgDrive = {
    folderId: DEFAULT_FOLDER_ID,
    folderName: DEFAULT_FOLDER_NAME,
    maxChunks: 5,
    maxContextChars: 6000,
    ...(cfg?.drive || {}),
  };
}

function getDb() {
  if (db) return db;
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  db = new DatabaseSync(DB_PATH);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT
    );
    CREATE TABLE IF NOT EXISTS files (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      folder TEXT NOT NULL DEFAULT '',
      mime_type TEXT NOT NULL DEFAULT '',
      modified_time TEXT NOT NULL DEFAULT '',
      size INTEGER DEFAULT 0,
      indexed_mtime TEXT NOT NULL DEFAULT '',
      page_count INTEGER DEFAULT 0,
      chunk_count INTEGER DEFAULT 0,
      summary TEXT NOT NULL DEFAULT '',
      last_error TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS chunks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      file_id TEXT NOT NULL,
      folder TEXT NOT NULL,
      file_name TEXT NOT NULL,
      page_start INTEGER DEFAULT 1,
      page_end INTEGER DEFAULT 1,
      content TEXT NOT NULL
    );
    CREATE VIRTUAL TABLE IF NOT EXISTS chunks_fts USING fts5(
      file_name,
      folder,
      content,
      content='chunks',
      content_rowid='id',
      tokenize='unicode61'
    );
    CREATE TRIGGER IF NOT EXISTS chunks_ai AFTER INSERT ON chunks BEGIN
      INSERT INTO chunks_fts(rowid, file_name, folder, content)
      VALUES (new.id, new.file_name, new.folder, new.content);
    END;
    CREATE TRIGGER IF NOT EXISTS chunks_ad AFTER DELETE ON chunks BEGIN
      INSERT INTO chunks_fts(chunks_fts, rowid, file_name, folder, content)
      VALUES ('delete', old.id, old.file_name, old.folder, old.content);
    END;
  `);
  return db;
}

function runGdrive(args, timeout = 30000) {
  const r = spawnSync('gdrive', args, { encoding: 'utf8', timeout, maxBuffer: 32 * 1024 * 1024 });
  if (r.error) throw new Error(r.error.code === 'ENOENT' ? 'gdrive CLI not found on PATH' : r.error.message);
  if (r.status !== 0) throw new Error((r.stderr || r.stdout || `gdrive exited ${r.status}`).trim().slice(0, 300));
  return r.stdout;
}

async function runGdriveWithRetry(args, timeout = 30000, retries = 1) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return runGdrive(args, timeout);
    } catch (e) {
      const transient = /502|503|504|429|RATE_LIMIT|Quota exceeded|ECONNRESET|timeout/i.test(e.message);
      if (!transient || attempt >= retries) throw e;
      await sleep(/403|429|Quota|RATE_LIMIT/i.test(e.message) ? 3500 : 1500);
    }
  }
}

function ensurePdfBinary() {
  if (fs.existsSync(PDF_BIN)) return PDF_BIN;
  if (!fs.existsSync(PDF_SRC)) throw new Error('scripts/pdf-extract.swift missing');
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const r = spawnSync('swiftc', ['-O', PDF_SRC, '-o', PDF_BIN], { encoding: 'utf8', timeout: 60000 });
  if (r.status !== 0) throw new Error('swiftc failed: ' + (r.stderr || r.stdout).slice(0, 300));
  return PDF_BIN;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

/** Incremental recursive catalog sync (metadata only — 0 downloads, 0 AI tokens). */
export async function syncCatalog({ maxDepth = 4, delayMs = 250 } = {}) {
  const d = getDb();
  const rootId = cfgDrive.folderId;
  if (!rootId) throw new Error('drive.folderId not configured');
  const upsert = d.prepare(`
    INSERT INTO files (id, name, folder, mime_type, modified_time, size)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      folder = excluded.folder,
      mime_type = excluded.mime_type,
      modified_time = excluded.modified_time,
      size = excluded.size
  `);

  const queue = [{ id: rootId, prefix: cfgDrive.folderName || 'Tài Liệu', depth: 0 }];
  const seen = new Set();
  let folderCount = 0, fileCount = 0;

  while (queue.length) {
    const cur = queue.shift();
    if (seen.has(cur.id)) continue;
    seen.add(cur.id);
    folderCount++;
    if (folderCount > 1 && delayMs > 0) await sleep(delayMs);

    let items = [];
    try {
      const out = runGdrive(['readonly', 'ls', cur.id, '--max', '200', '--json'], 30000);
      items = JSON.parse(out || '[]');
    } catch (e) {
      if (/RATE_LIMIT|403/i.test(e.message)) {
        await sleep(2500);
        try {
          const out = runGdrive(['readonly', 'ls', cur.id, '--max', '200', '--json'], 30000);
          items = JSON.parse(out || '[]');
        } catch (e2) {
          console.warn('drive sync skipped folder', cur.prefix, ':', e2.message.slice(0, 120));
          continue;
        }
      } else {
        console.warn('drive sync error', cur.prefix, ':', e.message.slice(0, 120));
        continue;
      }
    }

    for (const it of items) {
      if (it.mimeType === 'application/vnd.google-apps.folder') {
        if (cur.depth < maxDepth) {
          queue.push({ id: it.id, prefix: `${cur.prefix}/${it.name}`, depth: cur.depth + 1 });
        }
      } else {
        upsert.run(it.id, it.name || '', cur.prefix, it.mimeType || '', it.modifiedTime || '', Number(it.size) || 0);
        fileCount++;
      }
    }
  }

  d.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)').run('last_sync', new Date().toISOString());
  return status();
}

function chunkPages(pages, targetChars = 1250, overlapChars = 150) {
  const out = [];
  for (const p of pages) {
    const clean = String(p.text || '').replace(/\r/g, '').replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    if (!clean) continue;
    if (clean.length <= targetChars) {
      out.push({ pageStart: p.page, pageEnd: p.page, content: clean });
      continue;
    }
    let pos = 0;
    while (pos < clean.length) {
      let end = Math.min(clean.length, pos + targetChars);
      if (end < clean.length) {
        const nl = clean.lastIndexOf('\n', end);
        const sp = clean.lastIndexOf(' ', end);
        if (nl > pos + targetChars * 0.6) end = nl;
        else if (sp > pos + targetChars * 0.6) end = sp;
      }
      const slice = clean.slice(pos, end).trim();
      if (slice) out.push({ pageStart: p.page, pageEnd: p.page, content: slice });
      if (end >= clean.length) break;
      pos = Math.max(pos + 200, end - overlapChars);
    }
  }
  return out;
}

function extractLocalFile(localPath, mimeType, fileName) {
  const ext = path.extname(fileName || '').toLowerCase();
  if (mimeType === 'application/pdf' || ext === '.pdf') {
    const bin = ensurePdfBinary();
    const r = spawnSync(bin, [localPath], { encoding: 'utf8', timeout: 120000, maxBuffer: 64 * 1024 * 1024 });
    if (r.status !== 0) throw new Error('PDF extract failed: ' + (r.stderr || r.stdout).slice(0, 200));
    return JSON.parse(r.stdout || '[]');
  }
  if (['.docx', '.doc', '.rtf', '.html', '.htm'].includes(ext)) {
    const txtPath = localPath + '.txt';
    const r = spawnSync('textutil', ['-convert', 'txt', '-output', txtPath, localPath], { encoding: 'utf8', timeout: 30000 });
    if (r.status === 0 && fs.existsSync(txtPath)) {
      const text = fs.readFileSync(txtPath, 'utf8');
      try { fs.unlinkSync(txtPath); } catch {}
      return [{ page: 1, text }];
    }
  }
  const raw = fs.readFileSync(localPath, 'utf8');
  return [{ page: 1, text: raw }];
}

/** Lazily download, extract, and FTS5-index ONE file only if new or modified (0 AI tokens). */
export async function indexFile(fileId) {
  const d = getDb();
  const f = d.prepare('SELECT * FROM files WHERE id = ?').get(fileId);
  if (!f) throw new Error(`File ${fileId} not in Drive catalog`);
  if (f.indexed_mtime && f.indexed_mtime === f.modified_time && f.chunk_count > 0) {
    return { cached: true, file: f };
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ao-gdrive-'));
  const ext = path.extname(f.name || '') || (f.mime_type === 'application/pdf' ? '.pdf' : '.txt');
  const tmpFile = path.join(tmpDir, 'doc' + ext);

  try {
    if (f.mime_type === 'application/vnd.google-apps.document') {
      await runGdriveWithRetry(['readonly', 'export', f.id, tmpFile, '--format', 'md'], 60000, 1);
    } else if (f.mime_type === 'application/vnd.google-apps.spreadsheet') {
      await runGdriveWithRetry(['readonly', 'export', f.id, tmpFile, '--format', 'csv'], 60000, 1);
    } else if (f.mime_type === 'application/vnd.google-apps.presentation') {
      await runGdriveWithRetry(['readonly', 'export', f.id, tmpFile, '--format', 'txt'], 60000, 1);
    } else {
      await runGdriveWithRetry(['readonly', 'download', f.id, '--out', tmpFile], 120000, 1);
    }

    const pages = extractLocalFile(tmpFile, f.mime_type, f.name);
    const chunks = chunkPages(pages);
    const summary = chunks.slice(0, 2).map(c => c.content).join(' ').replace(/\s+/g, ' ').slice(0, 360);

    d.exec('BEGIN');
    try {
      d.prepare('DELETE FROM chunks WHERE file_id = ?').run(f.id);
      const ins = d.prepare('INSERT INTO chunks (file_id, folder, file_name, page_start, page_end, content) VALUES (?, ?, ?, ?, ?, ?)');
      for (const c of chunks) ins.run(f.id, f.folder, f.name, c.pageStart, c.pageEnd, c.content);
      d.prepare("UPDATE files SET indexed_mtime = ?, page_count = ?, chunk_count = ?, summary = ?, last_error = '' WHERE id = ?")
        .run(f.modified_time || 'indexed', pages.length, chunks.length, summary, f.id);
      d.exec('COMMIT');
    } catch (e) {
      d.exec('ROLLBACK');
      throw e;
    }
    return { cached: false, pages: pages.length, chunks: chunks.length, file: d.prepare('SELECT * FROM files WHERE id = ?').get(f.id) };
  } catch (e) {
    d.prepare('UPDATE files SET last_error = ? WHERE id = ?').run(e.message.slice(0, 240), f.id);
    throw e;
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

const STOPWORDS = new Set([
  'cua', 'cho', 'voi', 'trong', 'nhu', 'the', 'nao', 'la', 'va', 'cac', 'mot', 'nhung', 'tai', 'lieu',
  'file', 'drive', 'doc', 'tom', 'tat', 'giup', 'toi', 'ban', 've', 'hay', 'xem', 'tim', 'kiem', 'hoi',
  'what', 'how', 'does', 'the', 'and', 'for', 'with', 'from', 'that', 'this', 'about', 'into', 'your', 'can', 'use',
]);

function stripDiacritics(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
}

function extractTerms(query) {
  const raw = String(query || '').match(/[\p{L}\p{N}_.-]{2,}/gu) || [];
  const out = [];
  for (const t of raw) {
    const low = t.toLowerCase();
    const ascii = stripDiacritics(low);
    if (STOPWORDS.has(low) || STOPWORDS.has(ascii)) continue;
    if (!out.includes(low)) out.push(low);
    if (ascii !== low && !out.includes(ascii)) out.push(ascii);
  }
  return out.slice(0, 12);
}

/** Score catalog files by filename/folder match (0 tokens) to find unindexed files worth lazy-fetching. */
export function matchCatalogFiles(query, limit = 6) {
  const d = getDb();
  const terms = extractTerms(query);
  const all = d.prepare('SELECT id, name, folder, mime_type, modified_time, size, indexed_mtime, page_count, chunk_count, summary FROM files').all();
  if (!terms.length) return all.slice(0, limit);
  const scored = [];
  for (const f of all) {
    const hay = stripDiacritics(`${f.folder} ${f.name}`).toLowerCase();
    let score = 0;
    for (const t of terms) {
      if (hay.includes(t)) score += f.name.toLowerCase().includes(t) ? 4 : 2;
    }
    if (score > 0) scored.push({ ...f, score });
  }
  scored.sort((a, b) => b.score - a.score || (a.size || 0) - (b.size || 0));
  return scored.slice(0, limit);
}

/** Instant local SQLite FTS5 BM25 search across indexed chunks (0 AI tokens, <10ms). */
export function searchLocal(query, limit = cfgDrive.maxChunks) {
  const d = getDb();
  const terms = extractTerms(query);
  if (!terms.length) return [];
  const ftsQuery = terms.map(t => `"${t.replace(/"/g, '')}"`).join(' OR ');
  try {
    return d.prepare(`
      SELECT c.id, c.file_id, c.folder, c.file_name, c.page_start, c.page_end, c.content, bm25(chunks_fts) AS rank
      FROM chunks_fts
      JOIN chunks c ON chunks_fts.rowid = c.id
      WHERE chunks_fts MATCH ?
      ORDER BY rank
      LIMIT ?
    `).all(ftsQuery, limit);
  } catch {
    return [];
  }
}

/**
 * Token-budgeted retrieval for agent prompts:
 * 1) Ensures catalog exists (metadata sync once if empty).
 * 2) Lazily indexes up to `lazyMax` matching unindexed files (0 AI tokens, cached permanently by modifiedTime).
 * 3) Runs local SQLite FTS5 BM25 and caps returned excerpts strictly to `maxContextChars` (~1,500 tokens).
 */
export async function retrieveForQuery(query, { maxChunks = cfgDrive.maxChunks, maxContextChars = cfgDrive.maxContextChars, lazyMax = 2 } = {}) {
  const d = getDb();
  const count = d.prepare('SELECT COUNT(*) AS n FROM files').get().n;
  if (count === 0) {
    try { await syncCatalog(); } catch (e) { console.warn('drive initial sync failed:', e.message); }
  }

  const matchedFiles = matchCatalogFiles(query, 8);
  const lazyIndexed = [];
  const seenSig = new Set();
  let lazyCount = 0;
  for (const f of matchedFiles) {
    if (lazyCount >= lazyMax) break;
    const sig = `${f.name.toLowerCase()}::${f.size || 0}`;
    if (seenSig.has(sig)) continue;
    seenSig.add(sig);
    const stale = !f.indexed_mtime || f.indexed_mtime !== f.modified_time || !f.chunk_count;
    const readable = f.mime_type === 'application/pdf'
      || f.mime_type.startsWith('application/vnd.google-apps.')
      || /^text\//.test(f.mime_type)
      || /\.(pdf|md|txt|csv|tcl|py|sv|v|docx|rtf|html)$/i.test(f.name);
    if (stale && readable && (f.size || 0) < 40 * 1024 * 1024) {
      if (lazyCount > 0) await sleep(600);
      try {
        await indexFile(f.id);
        lazyIndexed.push(f.name);
        lazyCount++;
      } catch (e) {
        console.warn('drive lazy index failed:', f.name, e.message.slice(0, 120));
        if (/403|429|Quota|RATE_LIMIT/i.test(e.message)) break;
      }
    }
  }

  const hits = searchLocal(query, maxChunks);
  const st = status();

  let header = `GOOGLE DRIVE LIBRARY ("${cfgDrive.folderName}" — Local FTS5 Cache: ${st.indexedFiles}/${st.totalFiles} files indexed, ${st.totalChunks} chunks; 0-token local search)`;
  if (matchedFiles.length) {
    header += '\nMATCHING FILES IN DRIVE CATALOG:\n' + matchedFiles.map(f =>
      `- [${f.folder}/${f.name}]${f.chunk_count ? ` (indexed, ${f.page_count}p)` : ' (in catalog)'}`
    ).join('\n');
  } else {
    const folders = d.prepare('SELECT folder, COUNT(*) AS n FROM files GROUP BY folder ORDER BY folder').all();
    if (folders.length) {
      header += '\nFOLDERS IN DRIVE:\n' + folders.map(x => `- ${x.folder} (${x.n} files)`).join('\n');
    }
  }

  let body = '';
  if (hits.length) {
    const parts = [];
    let budget = maxContextChars;
    for (const h of hits) {
      const label = `--- [${h.folder}/${h.file_name} · trang ${h.page_start}${h.page_end !== h.page_start ? '-' + h.page_end : ''}] ---\n`;
      const take = Math.max(0, budget - label.length);
      if (take < 180) break;
      const txt = h.content.slice(0, take);
      parts.push(label + txt);
      budget -= (label.length + txt.length + 2);
    }
    body = '\n\nRETRIEVED EXCERPTS (TOP BM25 MATCHES — DO NOT RE-READ FULL FILE):\n' + parts.join('\n\n');
  } else {
    body = '\n\nNo exact indexed text excerpt matched yet. Use the catalog above to tell the owner which file/folder looks relevant or ask for a specific keyword/filename.';
  }

  return {
    promptBlock: header + body,
    hits: hits.map(h => ({ folder: h.folder, file: h.file_name, page: h.page_start })),
    matchedFiles: matchedFiles.map(f => `${f.folder}/${f.name}`),
    lazyIndexed,
    status: st,
  };
}

export function status() {
  const d = getDb();
  const totalFiles = d.prepare('SELECT COUNT(*) AS n FROM files').get().n;
  const indexedFiles = d.prepare('SELECT COUNT(*) AS n FROM files WHERE chunk_count > 0').get().n;
  const totalChunks = d.prepare('SELECT COUNT(*) AS n FROM chunks').get().n;
  const lastSync = d.prepare('SELECT value FROM meta WHERE key = ?').get('last_sync')?.value || null;
  const folders = d.prepare('SELECT folder, COUNT(*) AS files, SUM(CASE WHEN chunk_count > 0 THEN 1 ELSE 0 END) AS indexed FROM files GROUP BY folder ORDER BY folder').all();
  return { folderId: cfgDrive.folderId, folderName: cfgDrive.folderName, totalFiles, indexedFiles, totalChunks, lastSync, folders };
}
