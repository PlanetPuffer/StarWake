// The limits on every wait on a browser (scripts/chrome.mjs), with a stand-in for Chrome that stalls on purpose: it
// speaks as much of the DevTools pipe as it is told to and then never answers, nor heeds a polite signal. No real Chrome.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Stalled, keeper, onPage, within } from '../scripts/chrome.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const posix = { skip: process.platform === 'win32' && 'the stand-in is started by its first line' };

/**
 * A folder with a film of one short scene and a stand-in Chrome. `STAND_IN=mute` answers nothing; else it answers all but
 * a new context, which is where the real one was seen to stall. Each one started leaves its process id in a file.
 */
function standIn() {
  const dir = mkdtempSync(join(tmpdir(), 'starwake-stall-')), chrome = join(dir, 'chrome.cjs');
  writeFileSync(chrome, `#!${process.execPath}
const fs = require('node:fs'), net = require('node:net');
fs.writeFileSync(${JSON.stringify(join(dir, 'pid-'))} + process.pid, process.argv.slice(2).join('\\n'));
process.on('SIGTERM', () => {});
setTimeout(() => process.exit(), 60000); // (never left for good by a failing test)
const first = fs.readdirSync(${JSON.stringify(dir)}).filter((f) => f.startsWith('pid-')).length === 1;
if (process.env.STAND_IN !== 'mute' && !(process.env.STAND_IN === 'mute-first' && first)) {
  const from = new net.Socket({ fd: 3 }), to = new net.Socket({ fd: 4 });
  let text = '';
  from.on('data', (data) => {
    const messages = (text += data).split('\\0');
    text = messages.pop();
    for (const { id, method, sessionId } of messages.map((m) => JSON.parse(m))) {
      if (method === 'Target.createBrowserContext' || method === 'Browser.close') continue;
      to.write(JSON.stringify({ id, sessionId, result: { product: 'Chrome/1.0', userAgent: 'stand-in', protocolVersion: '1.3' } }) + '\\0');
    }
  });
}
`);
  chmodSync(chrome, 0o755);
  writeFileSync(join(dir, 'smoke.mjs'), 'export const SCENES = { lone: { seconds: 1, set() {}, seat: true } };\n');
  writeFileSync(join(dir, 'page.html'), '<p></p>');
  const started = () => readdirSync(dir).filter((f) => f.startsWith('pid-')).map((f) => Number(f.slice(4)));
  return { dir, chrome, started, remove: () => rmSync(dir, { recursive: true, force: true }) };
}

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
async function gone(pids) {
  for (let i = 0; i < 50 && pids.some(alive); i++) await new Promise((ok) => setTimeout(ok, 100));
  return !pids.some(alive);
}

/** `npm run film` of the stand-in's scene, run with it: `{ child, ended: Promise<{ code, text }> }`. */
function film(stand, env) {
  const child = spawn(process.execPath, [join(root, 'scripts/film/film.mjs'), join(stand.dir, 'smoke.mjs'), join(stand.dir, 'out'), '--stills', '--html', join(stand.dir, 'page.html')],
    { env: { ...process.env, CHROME: stand.chrome, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  let text = '';
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (d) => { text += d; });
  const limit = setTimeout(() => child.kill('SIGKILL'), 45000);
  return { child, ended: new Promise((ok) => child.on('close', (code) => { clearTimeout(limit); ok({ code, text }); })) };
}

for (const [mode, waited] of [['wedged', 'the page to load'], ['mute', 'browserType.launch']]) {
  test(`a film whose Chrome is ${mode} tries once more, then ends with the scene and the wait, leaving none behind`, posix, async () => {
    const stand = standIn();
    try {
      const { code, text } = await film(stand, { STAND_IN: mode, STARWAKE_WAIT_SCALE: '0.05' }).ended;
      assert.equal(code, 1, text);
      assert.match(text, new RegExp(`scene lone: .*(${waited}).*\\n?.*once more`, 'i'));
      assert.match(text, /Error: scene lone: .*the second time/);
      assert.equal(stand.started().length, 2, text);
      assert.ok(await gone(stand.started()), 'a stand-in Chrome is still running');
    } finally { stand.remove(); }
  });
}

/** `gpuframe` or `heat` of the stand-in's page, run with it, to its end. */
function measure(stand, tool, env, ...args) {
  const r = spawnSync(process.execPath, [join(root, `tests/tools/${tool}.mjs`), '--html', `now=${join(stand.dir, 'page.html')}`, ...args],
    { env: { ...process.env, CHROME: stand.chrome, ...env }, encoding: 'utf8', timeout: 90000 });
  return { code: r.status, text: r.stdout + r.stderr };
}

for (const [tool, piece, args, skip] of [
  ['gpuframe', 'scene space', ['--scenes', 'space'], posix.skip],
  ['heat', 'space high 60', ['--scenes', 'space', '--rounds', '1'], process.platform !== 'darwin' && 'macOS only'],
]) {
  test(`${tool} of a stalled Chrome tries once more, then ends naming what it was at, leaving none behind`, { skip }, async () => {
    const stand = standIn();
    try {
      const { code, text } = measure(stand, tool, { STAND_IN: 'wedged', STARWAKE_WAIT_SCALE: '0.02' }, ...args);
      assert.equal(code, 1, text);
      assert.match(text, new RegExp(`${piece}: no answer.*once more`));
      assert.match(text, new RegExp(`${piece}: no answer.*the second time`));
      assert.equal(stand.started().length, 2, text);
      assert.ok(await gone(stand.started()), 'a stand-in Chrome is still running');
    } finally { stand.remove(); }
  });
}

test('an interrupted film ends at once, though its Chrome will not', posix, async () => {
  const stand = standIn();
  try {
    const { child, ended } = film(stand, { STAND_IN: 'wedged' });
    for (let i = 0; i < 200 && !stand.started().length; i++) await new Promise((ok) => setTimeout(ok, 50));
    await new Promise((ok) => setTimeout(ok, 500)); // (it is waiting for a context by now)
    const at = Date.now();
    child.kill('SIGTERM');
    const { code, text } = await ended;
    assert.equal(code, 143, text);
    assert.ok(Date.now() - at < 10000);
    assert.ok(await gone(stand.started()), 'a stand-in Chrome is still running');
  } finally { stand.remove(); }
});

// What the two above cannot show, since a tool that fails exits and Playwright kills all it started as it does: that a
// stalled Chrome is ended there and then, and that a run which mends itself comes to its end.
for (const [mode, where] of [['wedged', 'in its work'], ['mute-first', 'at its start']]) {
  test(`a Chrome stalled ${where} is ended at once, and the run that mends itself ends by itself`, posix, async () => {
    const stand = standIn(), script = join(stand.dir, 'mend.mjs');
    writeFileSync(script, `import { readdirSync } from 'node:fs';
import { Stalled, keeper } from ${JSON.stringify(new URL('../scripts/chrome.mjs', import.meta.url).href)};
let tries = 0;
const camera = keeper(async () => 'page');
await camera.use('piece', async () => { if (++tries === 1 && process.env.STAND_IN === 'wedged') throw new Stalled('no answer'); });
const pids = readdirSync(${JSON.stringify(stand.dir)}).filter((f) => f.startsWith('pid-')).map((f) => Number(f.slice(4)));
await new Promise((ok) => setTimeout(ok, 500));
const running = pids.filter((pid) => { try { process.kill(pid, 0); return true; } catch { return false; } });
console.log('started', pids.length, 'running', running.length);
await camera.end();
`);
    try {
      const child = spawn(process.execPath, [script], { env: { ...process.env, CHROME: stand.chrome, STAND_IN: mode, STARWAKE_WAIT_SCALE: '0.05' }, stdio: ['ignore', 'pipe', 'pipe'] });
      let text = '';
      for (const stream of [child.stdout, child.stderr]) stream.on('data', (d) => { text += d; });
      const limit = setTimeout(() => child.kill('SIGKILL'), 30000);
      const code = await new Promise((ok) => child.on('close', ok));
      clearTimeout(limit);
      assert.equal(code, 0, `it did not end by itself: ${text}`);
      assert.match(text, /started 2 running 1/);
      assert.ok(await gone(stand.started()), 'a stand-in Chrome is still running');
    } finally { stand.remove(); }
  });
}

test('a wait that runs out says what it was for', async () => {
  await assert.rejects(within(0.01, 'a frame', new Promise(() => {})), (e) => e instanceof Stalled && /a frame/.test(e.message));
  assert.equal(await within(1, 'a frame', Promise.resolve(5)), 5);
});

/** Stand-in browsers for `keeper`, noting what is done with them. */
function browsers() {
  const all = [];
  const start = async () => {
    const one = { killed: false, ended: false, browser: { isConnected: () => true } };
    all.push(one);
    return { browser: one.browser, kill: () => { one.killed = true; }, end: async () => { one.ended = true; } };
  };
  return { all, start };
}

test('a stalled piece of work is done again in a fresh browser, the stalled one ended', async () => {
  const { all, start } = browsers(), camera = keeper(async () => all.length, start);
  assert.equal(await camera.use('scene a', async (n) => { if (n === 1) throw new Stalled('no answer'); return n; }), 2);
  assert.deepEqual(all.map((b) => [b.killed, b.ended]), [[true, true], [false, false]]);
  assert.equal(await camera.use('scene b', async (n) => n), 2); // (kept for the next)
  await camera.end();
  assert.equal(all[1].ended, true);
});

test('a fault of the work itself is not tried again', async () => {
  const { all, start } = browsers(), camera = keeper(async () => 1, start);
  let times = 0;
  await assert.rejects(camera.use('scene a', async () => { times++; throw new Error('no such planet'); }), /^Error: no such planet$/);
  assert.deepEqual([times, all.length], [1, 1]);
  await camera.end();
});

/** Stand-in browsers whose pages are numbered, for `onPage`. */
function pages() {
  const { all, start } = browsers(), given = [];
  const withPages = async (how) => {
    given.push(how);
    const one = await start(), n = all.length;
    one.browser.newPage = async () => n;
    return one;
  };
  return { all, given, start: withPages };
}

test('work on a page that never answers is ended, and done again in a fresh browser with the same switches', async () => {
  const { all, given, start } = pages();
  const got = await onPage('a test', (page) => (page === 1 ? new Promise(() => {}) : page), { seconds: 0.05, switches: ['--one'], start });
  assert.equal(got, 2);
  assert.deepEqual(all.map((b) => [b.killed, b.ended]), [[true, true], [false, true]]);
  assert.deepEqual(given, [{ switches: ['--one'] }, { switches: ['--one'] }]);
});

test('work on a page that stalls twice fails by the test\'s name', async () => {
  const { all, start } = pages();
  await assert.rejects(onPage('the deck fits', () => new Promise(() => {}), { seconds: 0.05, start }), /^Error: the deck fits: no answer .*the second time/);
  assert.deepEqual(all.map((b) => [b.killed, b.ended]), [[true, true], [true, true]]);
});

test('a failed assertion is not done again, whatever its words, and its browser is closed', async () => {
  const { all, start } = pages();
  await assert.rejects(onPage('a test', () => assert.fail('the panel has been closed'), { start }), { code: 'ERR_ASSERTION' });
  assert.deepEqual(all.map((b) => [b.killed, b.ended]), [[false, true]]);
});

test('a test whose Chrome is wedged is tried once more, then fails by name, with only its own switches, leaving none behind', posix, async () => {
  const stand = standIn(), script = join(stand.dir, 'work.mjs');
  writeFileSync(script, `import { onPage } from ${JSON.stringify(new URL('../scripts/chrome.mjs', import.meta.url).href)};
await onPage('the deck fits', async () => {});
`);
  try {
    const r = spawnSync(process.execPath, [script], { env: { ...process.env, CHROME: stand.chrome, STAND_IN: 'wedged', STARWAKE_WAIT_SCALE: '0.05' }, encoding: 'utf8', timeout: 60000 });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, /Error: the deck fits: no answer.*the second time/);
    assert.equal(stand.started().length, 2);
    const switches = readFileSync(join(stand.dir, `pid-${stand.started()[0]}`), 'utf8');
    assert.match(switches, /--headless=new/);
    assert.doesNotMatch(switches, /--use-angle=|--ignore-gpu-blocklist/); // (none of the usual ones: Playwright's own are not ours)
    assert.ok(await gone(stand.started()), 'a stand-in Chrome is still running');
  } finally { stand.remove(); }
});
