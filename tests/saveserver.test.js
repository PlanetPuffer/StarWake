// serve.mjs's save slots: started for real on a test port, with a temp saves folder and a stand-in page.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { request } from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, readdirSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildSave } from '../src/platform/savefmt.js';

const PORT = 5290 + (process.pid % 50);
const base = `http://127.0.0.1:${PORT}`;
const dir = mkdtempSync(join(tmpdir(), 'sw-save-'));
const saves = join(dir, 'saves');
const page = join(dir, 'page.html');
let server;

const save = (name, credits, savedAt = 1000) => JSON.stringify(buildSave(name, { progress: { credits, best: credits * 2, side: 'terran', fleet: { wayfarer: {} } } }, savedAt));
const put = (id, body, headers = {}, query = '') => fetch(`${base}/saves/${id}${query}`, { method: 'PUT', body, headers: { 'content-type': 'text/plain', ...headers } });
/** A request with the path exactly as written (fetch would fold `..` away before it left). */
const raw = (method, path, body = save('X', 1)) => new Promise((resolve, reject) => {
  const r = request({ host: '127.0.0.1', port: PORT, method, path }, (res) => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
  r.on('error', reject);
  r.end(method === 'GET' ? undefined : body);
});
const list = async () => (await (await fetch(`${base}/saves`)).json()).saves;

before(async () => {
  writeFileSync(page, '<main id="game">stand-in</main>');
  server = spawn(process.execPath, ['serve.mjs'], {
    env: { ...process.env, PORT: String(PORT), STARWAKE_SAVE_DIR: saves, STARWAKE_PAGE: page },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.stdout.on('data', (d) => { if (String(d).includes('Starwake on')) resolve(); });
  });
});
after(() => { server.kill(); rmSync(dir, { recursive: true, force: true }); });

test('the page served here is marked so the game shows its Saves panel', async () => {
  const html = await (await fetch(base + '/')).text();
  assert.match(html, /window\.__starwakeSaves\s*=\s*true/);
  assert.ok(html.indexOf('__starwakeSaves') < html.indexOf('stand-in'));
});

test('with no saves yet the list is empty (and the folder need not exist)', async () => {
  assert.deepEqual(await list(), []);
});

test('a written save is listed and read back as written', async () => {
  const r = await put('first', save('First', 10, 1000));
  assert.equal(r.status, 204);
  assert.equal(readFileSync(join(saves, 'first.json'), 'utf8'), save('First', 10, 1000));
  assert.equal(await (await fetch(`${base}/saves/first`)).text(), save('First', 10, 1000));
  assert.deepEqual(await list(), [{ id: 'first', name: 'First', savedAt: 1000, credits: 10, best: 20, side: 'terran', ships: 1 }]);
});

test('writes are atomic: no temp files are left, and a rewrite replaces the file whole', async () => {
  await put('first', save('First', 11, 2000));
  await put('second', save('Second', 5, 3000));
  assert.deepEqual(readdirSync(saves).sort(), ['first.json', 'second.json']);
  assert.equal(readFileSync(join(saves, 'first.json'), 'utf8'), save('First', 11, 2000));
  assert.deepEqual((await list()).map((s) => s.id), ['second', 'first']); // newest first
});

test('new=1 refuses a slot that is already there, and leaves it alone', async () => {
  const r = await put('first', save('Clash', 99, 9000), {}, '?new=1');
  assert.equal(r.status, 409);
  assert.equal(readFileSync(join(saves, 'first.json'), 'utf8'), save('First', 11, 2000));
  assert.equal((await put('third', save('Third', 1, 4000), {}, '?new=1')).status, 204);
});

test('a POST (what sendBeacon sends) writes the autosave', async () => {
  const r = await fetch(`${base}/saves/autosave`, { method: 'POST', body: save('Autosave', 77, 5000), headers: { 'content-type': 'text/plain' } });
  assert.equal(r.status, 204);
  assert.equal((await list()).find((s) => s.id === 'autosave').credits, 77);
});

test('corrupt and foreign files are listed as unreadable, and never served as saves', async () => {
  writeFileSync(join(saves, 'broken.json'), '{nope');
  writeFileSync(join(saves, 'foreign.json'), JSON.stringify({ name: 'package', version: '1' }));
  writeFileSync(join(saves, 'newer.json'), JSON.stringify({ format: 'starwake-save', version: 99, name: 'n', savedAt: 1, keys: { progress: {} } }));
  writeFileSync(join(saves, 'notes.txt'), 'hi');
  writeFileSync(join(saves, 'Bad Name.json'), '{}');
  const all = await list();
  for (const id of ['broken', 'foreign', 'newer']) {
    const s = all.find((x) => x.id === id);
    assert.equal(s.unreadable, true, id);
    assert.match(s.message, /\S{5}/);
    assert.equal((await fetch(`${base}/saves/${id}`)).status, 422);
  }
  assert.equal(all.find((x) => x.id === 'notes'), undefined);
  assert.equal(all.some((x) => /bad/i.test(x.id)), false);
});

test('bad ids and bodies are refused and write nothing', async () => {
  const before = readdirSync(saves).sort();
  for (const id of ['..%2Fescape', '%2e%2e%2fescape', '..%5Cescape', 'a%2Fb', 'a%5Cb', 'a%00b', '%zz', 'UPPER', '.hidden', 'x'.repeat(41)]) {
    for (const method of ['PUT', 'POST', 'GET']) {
      const status = await raw(method, `/saves/${id}`);
      assert.ok([400, 404].includes(status), `${method} ${id} -> ${status}`);
    }
  }
  assert.equal(await raw('PUT', '/saves/../escape', save('X', 1)), 404);
  assert.equal((await put('ok', '{nope')).status, 400);
  assert.equal((await put('ok', JSON.stringify({ format: 'other' }))).status, 400);
  assert.equal((await put('ok', 'x'.repeat(2_000_000))).status, 413);
  assert.deepEqual(readdirSync(saves).sort(), before);
  assert.equal(existsSync(join(dir, 'escape.json')), false);
});

test('a save too large, still being sent when it passes the limit, is told so', async () => {
  const part = Buffer.alloc(1_100_000, 'x');
  const status = await new Promise((resolve, reject) => {
    const r = request({ host: '127.0.0.1', port: PORT, method: 'PUT', path: '/saves/slow' }, (res) => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
    r.on('error', reject);
    r.write(part, () => setTimeout(() => r.write(part, () => setTimeout(() => r.end(part), 50)), 50));
  });
  assert.equal(status, 413);
  assert.equal(existsSync(join(saves, 'slow.json')), false);
});

test('a request from another origin is refused', async () => {
  const r = await put('evil', save('Evil', 9), { origin: 'http://evil.example' });
  assert.equal(r.status, 403);
  assert.equal(existsSync(join(saves, 'evil.json')), false);
  assert.equal((await fetch(`${base}/saves`, { headers: { origin: 'http://evil.example' } })).status, 403);
});

test('a request under a foreign Host (DNS rebinding) is refused, and its page carries no Saves mark', async () => {
  const hit = (method, path, host, origin) => new Promise((resolve, reject) => {
    const headers = { host };
    if (origin) headers.origin = origin;
    const r = request({ host: '127.0.0.1', port: PORT, method, path, headers }, (res) => {
      let t = '';
      res.on('data', (c) => { t += c; });
      res.on('end', () => resolve({ status: res.statusCode, text: t }));
    });
    r.on('error', reject);
    r.end(method === 'PUT' ? save('Pwned', 1) : undefined);
  });
  const evil = `evil.test:${PORT}`;
  assert.equal((await hit('PUT', '/saves/pwned', evil, `http://${evil}`)).status, 403);
  assert.equal((await hit('GET', '/saves', evil)).status, 403);
  assert.equal(existsSync(join(saves, 'pwned.json')), false);
  assert.doesNotMatch((await hit('GET', '/', evil)).text, /__starwakeSaves/);
  assert.equal((await hit('GET', '/saves', `localhost:${PORT}`)).status, 200);
});

test('a directory or unreadable entry in the folder cannot crash the server', async () => {
  mkdirSync(join(saves, 'dir.json'), { recursive: true });
  assert.equal((await fetch(`${base}/saves/dir`)).status, 422);
  assert.ok((await list()).some((s) => s.id === 'dir' && s.unreadable));
  assert.equal((await fetch(`${base}/saves`)).status, 200); // still up
});

test('other paths are still 404', async () => {
  assert.equal((await fetch(`${base}/anything`)).status, 404);
  assert.equal((await fetch(`${base}/saves/first.json`)).status, 400);
  assert.equal((await fetch(`${base}/saves/first/extra`)).status, 404);
});
