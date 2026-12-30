// The test queue's pure parts and its ticket files (scripts/test-queue-lib.mjs), and one small real run of
// scripts/test-queue.mjs on throwaway test files. Every queue here is a temporary folder, never the repository's.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { HEAP, MAX_LINES, enqueue, finish, isLive, isPerf, parseEvents, partition, quickFiles, setChild, startedOf, summaryLines, ticketsAhead } from '../scripts/test-queue-lib.mjs';

const root = resolve(import.meta.dirname, '..');
const temp = (t) => {
  const d = mkdtempSync(join(tmpdir(), 'starwake-q-'));
  t.after(() => rmSync(d, { recursive: true, force: true }));
  return d;
};
const alive = (...pids) => ({ pidAlive: (p) => pids.includes(p), bootedAt: 0 });

test('the files split as package.json\'s test script splits them', () => {
  const script = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).scripts.test;
  assert.equal(script, `node ${HEAP} --test "tests/!(*?perf).test.js" && node ${HEAP} --test --test-concurrency=1 "tests/*?perf.test.js"`,
    'package.json\'s test script changed: change partition() in scripts/test-queue-lib.mjs with it');
  assert.deepEqual(partition(['tests/a.test.js', 'tests/perf.test.js', 'tests/fleetperf.test.js', 'tests/kit.js']),
    { main: ['tests/a.test.js', 'tests/perf.test.js'], perf: ['tests/fleetperf.test.js'] });
  assert.ok(isPerf('tests/perf.test.js') && isPerf('tests/arenaperf.test.js') && !isPerf('tests/aim.test.js'));
});

test('tickets are served first come, first served', (t) => {
  const dir = temp(t);
  const a = enqueue(dir, { pid: 1 });
  const b = enqueue(dir, { pid: 2 });
  const c = enqueue(dir, { pid: 3 });
  const env = alive(1, 2, 3);
  assert.deepEqual(ticketsAhead(dir, a, env), []);
  assert.deepEqual(ticketsAhead(dir, c, env).map((x) => x.pid), [1, 2]);
  finish(dir, a);
  assert.deepEqual(ticketsAhead(dir, b, env), []);
  assert.deepEqual(ticketsAhead(dir, c, env).map((x) => x.pid), [2]);
});

test('a ticket left by a dead process, or from before the machine restarted, is taken over', (t) => {
  const dir = temp(t);
  enqueue(dir, { pid: 1, at: 1000 });
  const b = enqueue(dir, { pid: 2, at: 1000 });
  assert.equal(ticketsAhead(dir, b, alive(1, 2)).length, 1);
  assert.equal(ticketsAhead(dir, b, alive(2)).length, 0);
  assert.equal(ticketsAhead(dir, b, { pidAlive: () => true, bootedAt: 5000 }).length, 0);
  assert.equal(isLive({ pid: 1, at: 1, done: true }, alive(1)), false);
  const c = enqueue(dir, { pid: 3, at: 1000 });
  setChild(dir, b, 9);
  assert.equal(ticketsAhead(dir, c, alive(3, 9)).length, 1, 'a killed runner\'s test run keeps the turn');
});

test('a finished ticket\'s number is not handed out again', (t) => {
  const dir = temp(t);
  const a = enqueue(dir, { pid: 1 });
  finish(dir, a);
  assert.ok(enqueue(dir, { pid: 2 }) > a);
});

test('the events give the counts and only the tests that failed themselves', () => {
  const lines = [
    { t: 'took', ms: 1500 },
    { t: 'fail', name: 'inner', file: '/r/tests/a.test.js', line: 4, type: 'testCodeFailure' },
    { t: 'fail', name: 'group', file: '/r/tests/a.test.js', line: 3, type: 'subtestsFailed' },
    ...['tests 3', 'pass 2', 'fail 1', 'cancelled 0', 'skipped 0', 'duration_ms 12'].map((message) => ({ t: 'diagnostic', message })),
  ].map((e) => JSON.stringify(e)).join('\n');
  const got = parseEvents(lines);
  assert.deepEqual(got.counts, { tests: 3, pass: 2, fail: 1, cancelled: 0, skipped: 0 });
  assert.deepEqual(got.failures.map((f) => f.name), ['inner']);
  assert.deepEqual(got.took, [1.5]);
  const dead = parseEvents(JSON.stringify({ t: 'fail', name: 'a', file: 'a', type: 'testCodeFailure', signal: 'SIGABRT' }));
  assert.match(dead.failures[0].name, /out of memory/);
});

test('the summary is never more than ten lines and always says the log and the exit code', () => {
  const failures = Array.from({ length: 40 }, (_, i) => ({ name: `test ${i}`, file: 'tests/a.test.js', line: i }));
  const out = summaryLines({ commit: 'abc1234', counts: { tests: 40, pass: 0, fail: 40, cancelled: 0, skipped: 0 }, failures,
    flaky: [{ name: 'slow', file: 'tests/fleetperf.test.js' }], note: 'perf part not run', log: '/x/y.log', code: 1 });
  assert.equal(out.length, MAX_LINES);
  assert.match(out[0], /abc1234/);
  assert.match(out.at(-2), /y\.log/);
  assert.match(out.at(-1), /exit 1/);
  assert.ok(out.some((l) => /more in the log/.test(l)));
  assert.ok(out.some((l) => /passed alone/.test(l)), 'a flaky perf test is never cut off');
});

test('--files runs the named files and reports a failing test by name', (t) => {
  const dir = temp(t);
  const bad = join(dir, 'bad.test.mjs');
  writeFileSync(bad, 'import test from "node:test"; import assert from "node:assert"; test("this one fails", () => assert.fail("no"));');
  let out = '', code = 0;
  try {
    execFileSync(process.execPath, [join(root, 'scripts/test-queue.mjs'), '--files', bad], { env: { ...process.env, STARWAKE_QUEUE_DIR: dir }, stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) {
    out = String(e.stdout);
    code = e.status;
  }
  assert.equal(code, 1);
  assert.match(out, /this one fails/);
  assert.match(out, /1 tests: 0 pass, 1 fail/);
  assert.ok(out.trim().split('\n').length <= MAX_LINES);
  assert.ok(!readdirSync(dir).some((f) => /^\d+\.json$/.test(f)), '--files takes no ticket');
});

test('the suite run is that of the checkout it is called in, not of the one the script lives in', (t) => {
  const repo = temp(t);
  execFileSync('git', ['-C', repo, 'init', '-q']);
  execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'first', '--allow-empty']);
  mkdirSync(join(repo, 'tests'));
  writeFileSync(join(repo, 'tests', 'only.test.js'), 'require("node:test")("the only one", () => {});');
  const env = { ...process.env, STARWAKE_QUEUE_DIR: join(temp(t), 'q') };
  // The timeout: were this wrong, it would run this repository's suite, this test with it, without end.
  const out = execFileSync(process.execPath, [join(root, 'scripts/test-queue.mjs')], { cwd: repo, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 60000 });
  assert.match(out, /^1 tests: 1 pass, 0 fail/m);
});

test('a test file that never ends fails by name, and the run does not hang', (t) => {
  const dir = temp(t);
  const stuck = join(dir, 'stuck.test.mjs');
  writeFileSync(stuck, 'import test from "node:test"; test("spins", () => { for (;;); });');
  let out = '';
  try {
    execFileSync(process.execPath, [join(root, 'scripts/test-queue.mjs'), '--files', stuck],
      { env: { ...process.env, STARWAKE_QUEUE_DIR: dir, STARWAKE_TEST_FILE_MINUTES: '0.02' }, stdio: ['ignore', 'pipe', 'ignore'], timeout: 60000 });
  } catch (e) {
    out = String(e.stdout);
  }
  assert.match(out, /FAIL stuck\.test\.mjs killed: over the 0\.02 minute limit/);
});

test('the quick files: under QUICK_SECONDS of the times, the unknown, shipshape and the like (ALWAYS); never a timing test or a band', () => {
  const names = ['a.test.js', 'slow.test.js', 'parts.test.js', 'new.test.js', 'shipshape.test.js', 'soundevents.test.js', 'perf.test.js', 'cityperf.test.js', 'band.test.js', 'curve.test.js', 'broodbands-open.test.js', 'basebands.test.js', 'basebandsfull.test.js', 'long.test.js', 'kit.js'];
  const times = { 'tests/a.test.js': 11.9, 'tests/slow.test.js': 12, 'tests/parts.test.js': [[0, 1], [3, 1]], 'tests/long.test.js': [[0, 8], [5, 8]], 'tests/shipshape.test.js': 9, 'tests/soundevents.test.js': 8, 'tests/perf.test.js': 1, 'tests/band.test.js': 0.4, 'tests/broodbands-open.test.js': 1 };
  assert.deepEqual(quickFiles(names, times), ['tests/a.test.js', 'tests/band.test.js', 'tests/new.test.js', 'tests/parts.test.js', 'tests/shipshape.test.js', 'tests/soundevents.test.js']);
});

test('the quick files hold the import and run tests whatever their time', () => {
  assert.deepEqual(quickFiles(['imports.test.js', 'run.test.js'], { 'tests/imports.test.js': 99, 'tests/run.test.js': 99 }), ['tests/imports.test.js', 'tests/run.test.js']);
});

/** `--quick` in a repository of its own, holding `main` as the game and one test, while a full run has the queue (and, `turn` being 'quick', another quick run has its own). */
function quick(t, main, turn = '.', timeout = 60000, { files = {}, env = {} } = {}) {
  const repo = temp(t), queue = join(temp(t), 'q');
  execFileSync('git', ['-C', repo, 'init', '-q']);
  execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'first', '--allow-empty']);
  mkdirSync(join(repo, 'tests'));
  mkdirSync(join(repo, 'src'));
  writeFileSync(join(repo, 'src', 'main.js'), main);
  writeFileSync(join(repo, 'tests', 'only.test.js'), 'require("node:test")("the only one", () => {});');
  for (const [name, text] of Object.entries(files)) writeFileSync(join(repo, 'tests', name), text);
  enqueue(join(queue, turn), { pid: process.pid, branch: 'other', worktree: repo });
  // The timeout: a quick run waiting behind the full suite's ticket would never end.
  return spawnSync(process.execPath, [join(root, 'scripts/test-queue.mjs'), '--quick'], { cwd: repo, encoding: 'utf8', timeout, env: { ...process.env, STARWAKE_QUEUE_DIR: queue, STARWAKE_TEST_CONCURRENCY: '16', ...env } });
}

test('--quick runs without waiting behind the full suite', (t) => {
  const r = quick(t, 'export const a = 1;');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /^1 tests: 1 pass, 0 fail/m);
  assert.match(readFileSync(/^log (.*)$/m.exec(r.stdout)[1], 'utf8'), /1 files, 4 at a time/);
});

test('--quick waits for another quick run', (t) => {
  const r = quick(t, 'export const a = 1;', 'quick', 8000);
  assert.match(r.stderr, /waiting: 1 ahead/);
  assert.equal(r.stdout, '');
});

test('--quick says why the game does not load, and runs nothing', (t) => {
  const r = quick(t, 'const a = 1;\nconst a = 2;');
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /does not load[^]*"a" has already been declared \(src\/main\.js:2\)/);
  assert.doesNotMatch(r.stdout, /tests:/);
});

test('--quick stops a new file that runs long, names it, and does not fail for it', (t) => {
  const long = 'require("node:test")("for ever", () => new Promise((ok) => setTimeout(ok, 60000)));';
  const r = quick(t, 'export const a = 1;', '.', 60000, { files: { 'long.test.js': long }, env: { STARWAKE_UNTIMED_SECONDS: '2' } });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /^1 tests: 1 pass, 0 fail, 0 cancelled/m);
  assert.match(r.stdout, /^slow and new, nothing of it checked here, left to the full suite: tests\/long\.test\.js$/m);
});

test('--quick still fails for a new file that fails in time', (t) => {
  const r = quick(t, 'export const a = 1;', '.', 60000, { files: { 'bad.test.js': 'require("node:test")("broken", () => { throw new Error("no"); });' } });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /^FAIL broken/m);
});

test('a ticket is live only if its process started when the ticket says: an id used again is another process', (t) => {
  const env = (pid, start) => ({ pidAlive: (p) => p === pid, startedOf: () => start, bootedAt: 0 });
  const ticket = { pid: 7, at: 1, started: 'Sun Dec 27 10:00:00 2026' };
  assert.equal(isLive(ticket, env(7, 'Sun Dec 27 10:00:01 2026')), true); // Linux counts it from the boot: a second either way
  assert.equal(isLive(ticket, env(7, 'Wed Dec 30 09:00:00 2026')), false);
  assert.equal(isLive(ticket, env(7, null)), true, 'ps says nothing: as before');
  assert.equal(isLive({ pid: 7, at: 1 }, env(7, 'Wed Dec 30 09:00:00 2026')), true, 'a ticket of an older checkout counts as before');
  assert.equal(isLive({ ...ticket, pid: 3, child: 7, childStarted: ticket.started }, env(7, 'Wed Dec 30 09:00:00 2026')), false);
  const dir = temp(t), n = enqueue(dir, { pid: process.pid }), path = join(dir, `${String(n).padStart(8, '0')}.json`);
  setChild(dir, n, process.pid);
  const kept = JSON.parse(readFileSync(path, 'utf8'));
  assert.ok(Number.isFinite(Date.parse(kept.started)), kept.started);
  assert.equal(kept.childStarted, kept.started);
  assert.equal(ticketsAhead(dir, n + 1, { pidAlive: () => true, bootedAt: 0 }).length, 1, 'the real process, read by ps');
  writeFileSync(path, JSON.stringify({ ...kept, started: 'Sun Dec 27 10:00:00 2026', child: undefined }));
  assert.equal(ticketsAhead(dir, n + 1, { pidAlive: () => true, bootedAt: 0 }).length, 0);
});

test('a start time reads the same whatever the zone and language of who asks', (t) => {
  const was = { TZ: process.env.TZ, LC_ALL: process.env.LC_ALL };
  t.after(() => Object.entries(was).forEach(([k, v]) => (v === undefined ? delete process.env[k] : (process.env[k] = v))));
  const one = startedOf(process.ppid, { fresh: true });
  Object.assign(process.env, { TZ: 'Asia/Tokyo', LC_ALL: 'fr_FR.UTF-8' });
  assert.equal(startedOf(process.ppid, { fresh: true }), one);
});
