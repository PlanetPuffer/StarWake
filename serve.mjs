// Local play server. Serves dist/starwake.html wrapped in the same minimal
// skeleton the Artifact host adds at publish time.
//
// It also keeps the player's save slots, one JSON file per save in `saves/` (gitignored), shared by every port:
//   GET  /saves        the list: { saves: [{ id, name, savedAt, credits, best, side, ships } | { id, unreadable, message }] }
//   GET  /saves/<id>   one save file (422 when it is not a readable Starwake save)
//   PUT  /saves/<id>   write a save (POST does the same, for sendBeacon); `?new=1` refuses a slot already there
// and gives the recorded music lying beside the page:
//   GET  /music/<name>.pack   one pack; its name carries a hash of its bytes, so a browser may keep it for good
// Ids are lower-case letters, digits and hyphens, so nothing leaves the folder. Only this machine and this page's own
// origin are served, and the page carries `window.__starwakeSaves = true` only for them (see src/platform/saveclient.js).
// Environment: PORT (0: any free one, see scripts/serve-child.mjs), STARWAKE_SAVE_DIR (the saves folder), STARWAKE_PAGE (the page to serve; tests use a stand-in).
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, renameSync, mkdirSync, readdirSync, statSync, existsSync, unlinkSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { MAX_SAVE_BYTES, describeSave, isSaveId, parseSave } from './src/platform/savefmt.js';

const root = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 5173); // 0: whichever the system gives, said once listening
const savesDir = process.env.STARWAKE_SAVE_DIR || join(root, 'saves');
const pagePath = process.env.STARWAKE_PAGE || join(root, 'dist', 'starwake.html');

const skeleton = (body, local) => `<!doctype html><html lang="en"><head><meta charset="utf-8">` +
  `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">` +
  `<style>body{margin:0}[hidden]{display:none!important}</style></head><body>` +
  `${local ? '<script>window.__starwakeSaves = true;</script>' : ''}${body}</body></html>`;

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const LOCAL_NAMES = new Set(['localhost', '127.0.0.1', '[::1]']);
/** A host header or origin naming this machine by a loopback name: a page on another name that merely resolves here (DNS rebinding) is not. */
const localHost = (host) => LOCAL_NAMES.has(String(host).replace(/:\d+$/, '').toLowerCase());
const isLocal = (req) => LOOPBACK.has(req.socket.remoteAddress) && localHost(req.headers.host ?? '');
/** A browser request must come from this server's own page (no Origin header: not a cross-site request). */
const sameOrigin = (req) => {
  const o = req.headers.origin;
  if (o === undefined) return true;
  try {
    const u = new URL(o);
    return u.host === req.headers.host && localHost(u.host);
  } catch {
    return false;
  }
};

const send = (res, status, body = '', type = 'text/plain; charset=utf-8') => {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(body);
};
const json = (res, status, obj) => send(res, status, JSON.stringify(obj), 'application/json; charset=utf-8');

const fileOf = (id) => join(savesDir, `${id}.json`);

/** Write `text` to the save file whole or not at all: a temp file in the same folder, then a rename over it. */
function writeAtomic(file, text) {
  mkdirSync(savesDir, { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  try {
    writeFileSync(tmp, text);
    renameSync(tmp, file);
  } catch (e) {
    try { unlinkSync(tmp); } catch { /* nothing to clean */ }
    throw e;
  }
}

/** The list of saves: every `<id>.json` with a valid id; a file that is not a readable save is listed as unreadable. */
function listSaves() {
  if (!existsSync(savesDir)) return [];
  const out = [];
  for (const f of readdirSync(savesDir)) {
    if (!f.endsWith('.json')) continue;
    const id = f.slice(0, -5);
    if (!isSaveId(id)) continue;
    try {
      const file = fileOf(id);
      if (statSync(file).size > MAX_SAVE_BYTES) throw new Error('large');
      const r = parseSave(readFileSync(file, 'utf8'));
      out.push(r.ok ? { id, ...describeSave(r.save) } : { id, unreadable: true, message: r.message });
    } catch {
      out.push({ id, unreadable: true, message: 'This file could not be read.' });
    }
  }
  const stamp = (s) => (s.unreadable ? -1 : s.savedAt);
  return out.sort((a, b) => stamp(b) - stamp(a) || (a.id < b.id ? -1 : 1));
}

/** The body as text, to `then`; one too large is read to its end and dropped, for a client still sending may miss a reply. */
function readBody(req, res, then) {
  const chunks = [];
  let size = 0;
  req.on('data', (c) => {
    size += c.length;
    if (size <= MAX_SAVE_BYTES) chunks.push(c);
    else chunks.length = 0;
  });
  req.on('end', () => {
    if (size > MAX_SAVE_BYTES) send(res, 413, 'Too large');
    else then(Buffer.concat(chunks).toString('utf8'));
  });
}

function saves(req, res, url) {
  if (!isLocal(req) || !sameOrigin(req)) return send(res, 403, 'Forbidden');
  const parts = url.pathname.split('/').filter(Boolean); // ['saves'] or ['saves', id]
  if (parts.length === 1) return req.method === 'GET' ? json(res, 200, { saves: listSaves() }) : send(res, 405, 'Method not allowed');
  if (parts.length !== 2) return send(res, 404, 'Not found');
  let id;
  try {
    id = decodeURIComponent(parts[1]);
  } catch {
    return send(res, 400, 'Bad save name');
  }
  if (!isSaveId(id)) return send(res, 400, 'Bad save name');
  const file = fileOf(id);
  if (req.method === 'GET') {
    if (!existsSync(file)) return send(res, 404, 'No such save');
    try {
      if (statSync(file).size > MAX_SAVE_BYTES) return send(res, 422, 'Not a readable Starwake save');
      const text = readFileSync(file, 'utf8');
      return parseSave(text).ok ? send(res, 200, text, 'application/json; charset=utf-8') : send(res, 422, 'Not a readable Starwake save');
    } catch {
      return send(res, 422, 'Not a readable Starwake save'); // a directory, no permission, or gone since the check
    }
  }
  if (req.method !== 'PUT' && req.method !== 'POST') return send(res, 405, 'Method not allowed');
  const exclusive = url.searchParams.get('new') === '1';
  readBody(req, res, (text) => {
    const r = parseSave(text);
    if (!r.ok) return send(res, 400, r.message);
    if (exclusive && existsSync(file)) return send(res, 409, 'Already exists');
    try {
      writeAtomic(file, text);
    } catch {
      return send(res, 500, 'Could not write the save');
    }
    send(res, 204);
  });
}

const PACK = /^\/music\/([a-z0-9-]+\.[0-9a-f]{8}\.pack)$/;
function music(req, res, name) {
  if (req.method !== 'GET') return send(res, 405, 'Method not allowed');
  let bytes;
  try {
    bytes = readFileSync(join(dirname(pagePath), 'music', name));
  } catch {
    return send(res, 404, 'Not found');
  }
  res.writeHead(200, { 'content-type': 'application/octet-stream', 'cache-control': 'public, max-age=31536000, immutable' });
  res.end(bytes);
}

createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const pack = PACK.exec(url.pathname);
  if (pack) return music(req, res, pack[1]);
  if (url.pathname === '/saves' || url.pathname.startsWith('/saves/')) return saves(req, res, url);
  if (url.pathname !== '/' && url.pathname !== '/index.html') {
    res.writeHead(404).end('Not found');
    return;
  }
  try {
    const body = readFileSync(pagePath, 'utf8');
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    res.end(skeleton(body, isLocal(req)));
  } catch {
    res.writeHead(500).end('Run `npm run build` first.');
  }
}).listen(port, function () { console.log(`Starwake on http://localhost:${this.address().port}`); });
