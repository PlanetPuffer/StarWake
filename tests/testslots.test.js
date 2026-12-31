// The machine's pool of test slots (scripts/test-slots.mjs) and `npm run t`, with real processes on a scratch repository
// and two of its checkouts. Every pool here is a temporary folder, never the repository's.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { picked } from '../scripts/test-queue-lib.mjs';
import { acquire, fightSlot, grantable, poolSize, runsAlone, sharedDir, standing } from '../scripts/test-slots.mjs';

const root = resolve(import.meta.dirname, '..');
const temp = (t) => {
  const d = mkdtempSync(join(tmpdir(), 'starwake-slots-'));
  t.after(() => rmSync(d, { recursive: true, force: true }));
  return d;
};
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** Waits for `done`. `ms` only ends a hang: a busy machine may take many seconds to start each program. */
async function until(what, done, ms = 120000) {
  for (const end = Date.now() + ms; !done(); await sleep(50)) assert.ok(Date.now() < end, `waited too long for ${what}`);
}
const ask = (id, more = {}) => ({ id, at: 1000, ...more });
const may = (requests, size, now = 1000) => [...grantable(requests, size, now, 100)];

test('slots go first come first served, a landing ahead, never more than there are', () => {
  assert.deepEqual(may([ask(1), ask(2), ask(3)], 2), [1, 2]);
  assert.deepEqual(may([ask(1, { held: true }), ask(2), ask(3, { landing: true })], 2), [3]);
  assert.deepEqual(may([ask(1, { held: true }), ask(2, { held: true }), ask(3, { landing: true })], 2), []);
});

test('a timing test has the pool to itself, lets others pass for a while, then shuts the door', () => {
  assert.deepEqual(may([ask(1, { alone: true }), ask(2)], 4), [1]);
  assert.deepEqual(may([ask(1, { held: true }), ask(2, { alone: true }), ask(3)], 4), [3]);
  assert.deepEqual(may([ask(1, { held: true }), ask(2, { alone: true }), ask(3)], 4, 1100), []);
  assert.deepEqual(may([ask(1, { held: true, alone: true }), ask(2)], 4), []);
  assert.ok(runsAlone('tests/fleetperf.test.js') && !runsAlone('tests/perf.test.js'), 'as package.json splits them');
  assert.equal(poolSize({}, 12), 10);
});

test('a slot of a process that is gone is taken back, and a killed holder leaves none behind', async (t) => {
  const dir = temp(t), pool = { dir, size: 1 };
  const holder = spawn(process.execPath, ['--input-type=module', '-e',
    `import { acquire } from ${JSON.stringify(join(root, 'scripts/test-slots.mjs'))}; await acquire(${JSON.stringify(pool)}, { what: 'held', branch: 'b' }); setInterval(() => {}, 1000);`], { stdio: 'ignore' });
  t.after(() => holder.kill('SIGKILL'));
  await until('the holder', () => standing(dir).some((r) => r.held));
  let waited = null;
  const next = acquire(pool, { what: 'next', branch: 'b' }, { poll: 50, onWait: (all) => (waited ??= all) });
  await until('the wait', () => waited);
  assert.equal(waited.find((r) => r.held).pid, holder.pid);
  holder.kill('SIGKILL');
  (await next)();
  assert.deepEqual(standing(dir), []);
});

test('a waiter whose runner is gone gives up and leaves nothing', async (t) => {
  const dir = temp(t), pool = { dir, size: 1 }, held = await acquire(pool, { what: 'a' });
  assert.equal(await acquire(pool, { what: 'b' }, { poll: 20, gone: () => true }), null);
  held();
  assert.deepEqual(standing(dir), []);
});

test('a timing part counts its wait from its first file, so the next one is not passed over again', () => {
  const held = ask(1, { held: true, at: 900 }), next = ask(3, { alone: true, at: 800 });
  assert.deepEqual(may([held, ask(2, { at: 950 }), next], 4, 1000), []);
  assert.deepEqual(may([held, ask(2, { landing: true, at: 950 }), next], 4, 1000), [2]);
});

test('a tool may hold for long: once a timing test has waited, no further tool starts, but tests go on', () => {
  const tool = ask(1, { held: true, tool: true }), timing = ask(2, { alone: true }), test_ = ask(3), another = ask(4, { tool: true });
  assert.deepEqual(may([tool, timing, test_, another], 4), [3, 4], 'not yet waited long');
  assert.deepEqual(may([tool, timing, test_, another], 4, 1100), [3]);
  assert.deepEqual(may([ask(1, { held: true }), timing, test_, another], 4, 1100), [], 'no tool left: the door is shut');
  assert.deepEqual(may([timing, another], 4, 1100), [2]);
});

/** A tool of its own process that takes its slot and stays `ms`, on a pool of one in `dir`: `{ child, said() }`. */
function tool(t, dir, { ms = 60000, env = {} } = {}) {
  const clean = { ...process.env };
  delete clean.GITHUB_ACTIONS;
  delete clean.STARWAKE_IN_SLOT;
  const child = spawn(process.execPath, ['--input-type=module', '-e',
    `import { holdSlot } from ${JSON.stringify(pathToFileURL(join(root, 'scripts/test-slots.mjs')).href)}; await holdSlot(); console.log('flying ' + (process.env.STARWAKE_IN_SLOT ?? 'without')); setTimeout(() => {}, ${ms});`],
  { env: { ...clean, STARWAKE_QUEUE_DIR: dir, STARWAKE_SLOTS: '1', ...env } });
  let out = '', err = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { err += d; });
  t.after(() => child.kill('SIGKILL'));
  return { child, out: () => out, err: () => err };
}
const gone = (child) => new Promise((ok) => (child.exitCode === null && child.signalCode === null ? child.once('exit', ok) : ok()));

test('a tool waits for a slot, saying so once, and gives it back when it ends or is killed', async (t) => {
  const dir = temp(t), slots = join(dir, 'slots'), held = await acquire({ dir: slots, size: 1 }, { what: 'a.test.js', branch: 'b' });
  const first = tool(t, dir, { ms: 300 });
  await until('the wait', () => first.err().includes('\n'));
  await sleep(1000); // two more looks at the pool
  assert.equal(first.out(), '');
  assert.match(first.err(), /^\S+: waiting for a test slot: 1 of 1 held: a\.test\.js \(b, pid \d+\)\n$/);
  held();
  await gone(first.child);
  assert.equal(first.out(), `flying ${slots}\n`);
  assert.deepEqual(standing(slots), [], 'given back at its end');
  const second = tool(t, dir);
  await until('the second', () => second.out());
  assert.equal(second.err(), '', 'a free pool: no wait');
  assert.deepEqual(standing(slots).map((r) => [r.held, r.tool, r.pid]), [[true, true, second.child.pid]]);
  second.child.kill('SIGKILL');
  await gone(second.child);
  assert.deepEqual(standing(slots), []);
});

test('a tool takes no slot on GitHub, or under a process that holds one', async (t) => {
  const dir = temp(t), slots = join(dir, 'slots'), held = await acquire({ dir: slots, size: 1 }, { what: 'a.test.js', branch: 'b' });
  for (const [env, said] of [[{ GITHUB_ACTIONS: 'true' }, 'without'], [{ STARWAKE_IN_SLOT: slots }, slots]]) {
    const run = tool(t, dir, { ms: 0, env });
    await gone(run.child);
    assert.equal(run.out(), `flying ${said}\n`);
  }
  held();
});

test('a spawner holds a slot for each child, which the child does not take again', async (t) => {
  const dir = temp(t), slots = join(dir, 'slots'), env = { STARWAKE_QUEUE_DIR: dir, STARWAKE_SLOTS: '2' };
  const slot = await fightSlot({ env });
  assert.deepEqual(slot.env, { STARWAKE_IN_SLOT: slots });
  slot.child(process.pid);
  assert.deepEqual(standing(slots).map((r) => [r.tool, r.child]), [[true, process.pid]]);
  assert.deepEqual((await fightSlot({ env: { ...env, ...slot.env } })).env, {});
  slot.release();
  assert.deepEqual(standing(slots), []);
});

/** A scratch repository holding these scripts, and a second checkout of it. */
function checkouts(t, files) {
  const d = temp(t), a = join(d, 'a'), b = join(d, 'b');
  mkdirSync(join(a, 'tests'), { recursive: true });
  cpSync(join(root, 'scripts'), join(a, 'scripts'), { recursive: true });
  writeFileSync(join(a, 'package.json'), '{"type":"module"}');
  writeFileSync(join(a, 'scripts/test-times.json'), '{}');
  for (const [name, text] of Object.entries(files)) writeFileSync(join(a, 'tests', name), text);
  const git = (...args) => execFileSync('git', ['-C', a, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { stdio: 'ignore' });
  git('init', '-q');
  git('add', '-A');
  git('commit', '-qm', 'x');
  git('worktree', 'add', '-q', '-b', 'other', b);
  return { a, b, log: join(d, 'ran') };
}

function t_(cwd, args, env) {
  const clean = { ...process.env, ...env };
  delete clean.STARWAKE_QUEUE_DIR;
  delete clean.NODE_TEST_CONTEXT;
  const child = spawn(process.execPath, [join(cwd, 'scripts/test-queue.mjs'), '--t', ...args], { cwd, env: clean });
  let out = '';
  child.stdout.on('data', (d) => (out += d));
  child.stderr.on('data', (d) => (out += d));
  return new Promise((ok) => child.once('close', (code) => ok({ code, out })));
}

const busy = `import test from 'node:test';
import { appendFileSync } from 'node:fs';
test('busy', async () => {
  appendFileSync(process.env.RAN, 'in\\n');
  await new Promise((ok) => setTimeout(ok, 400));
  appendFileSync(process.env.RAN, 'out\\n');
});`;

test('two checkouts at once share one pool, and never run more files than it holds', async (t) => {
  const { a, b, log } = checkouts(t, { 'one.test.js': busy, 'two.test.js': busy });
  const env = { RAN: log, STARWAKE_SLOTS: '1' };
  const runs = await Promise.all([t_(a, ['one', 'two'], env), t_(b, ['tests/*.test.js'], env)]);
  for (const r of runs) assert.equal(r.code, 0, r.out);
  assert.equal(readFileSync(log, 'utf8'), 'in\nout\n'.repeat(4));
  assert.equal(sharedDir(a, {}), sharedDir(b, {}));
  assert.deepEqual(standing(join(sharedDir(a, {}), 'slots')), []);
});

test('a run that began earlier does not stay ahead of one that asks later', async (t) => {
  // each of the first run's files stays in until the second has asked, however slowly a busy machine starts it
  const named = (name) => busy.replaceAll("'in\\n'", `'${name}\\n'`);
  const held = (name) => `import { existsSync } from 'node:fs';\n${named(name)}\ntest('asked', async () => { while (!existsSync(process.env.ASKED)) await new Promise((ok) => setTimeout(ok, 20)); });\n`;
  const { a, b, log } = checkouts(t, { ...Object.fromEntries(['a1', 'a2', 'a3', 'a4'].map((n) => [`${n}.test.js`, held(n)])), 'b1.test.js': named('b1') });
  const asked = `${log}.asked`, env = { RAN: log, ASKED: asked, STARWAKE_SLOTS: '1', STARWAKE_TEST_CONCURRENCY: '2' };
  const pool = join(sharedDir(a, {}), 'slots');
  const first = t_(a, ['a1', 'a2', 'a3', 'a4'], env);
  await until('its first file, and its next one waiting', () => existsSync(log) && standing(pool).length === 2);
  const second = t_(b, ['b1'], env);
  await until('the second to ask', () => standing(pool).length === 3);
  writeFileSync(asked, '');
  for (const r of await Promise.all([first, second])) assert.equal(r.code, 0, r.out);
  const order = readFileSync(log, 'utf8').split('\n').filter((l) => l && l !== 'out');
  assert.ok(order.indexOf('b1') < order.indexOf('a4'), order.join(' '));
});

test('a run killed outright starts none of the files it had waiting', async (t) => {
  const { a, log } = checkouts(t, { 'one.test.js': busy, 'two.test.js': busy, 'three.test.js': busy });
  const env = { ...process.env, RAN: log, STARWAKE_SLOTS: '1' };
  delete env.STARWAKE_QUEUE_DIR;
  delete env.NODE_TEST_CONTEXT;
  const runner = spawn(process.execPath, [join(a, 'scripts/test-queue.mjs'), '--t', 'test'], { cwd: a, env, stdio: 'ignore' });
  t.after(() => runner.kill('SIGKILL'));
  const ran = () => (existsSync(log) ? readFileSync(log, 'utf8') : '');
  await until('the first file', () => ran().includes('in'));
  runner.kill('SIGKILL');
  const pool = join(sharedDir(a, {}), 'slots');
  await until('the pool to empty', () => !standing(pool).length);
  await sleep(1000);
  assert.equal(ran(), 'in\nout\n');
});

test('t says each failure in full, and hands node its options', async (t) => {
  const { a, log } = checkouts(t, { 'bad.test.js': `import test from 'node:test'; import assert from 'node:assert/strict';
test('wanted', () => assert.equal(1, 2, 'one is not two'));
test('other', () => assert.fail('never asked'));` });
  const r = await t_(a, ['bad', '--test-name-pattern', 'wanted'], { RAN: log });
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /FAIL wanted \(tests\/bad\.test\.js:2\)[^]*one is not two[^]*at [^]*\nlog .*\nexit 1/);
  assert.doesNotMatch(r.out, /never asked/);
  assert.ok(existsSync(/\nlog (.*)/.exec(r.out)[1]));
});

test('t takes files and patterns, and says when there is none', () => {
  const names = ['aim.test.js', 'curve-a.test.js', 'curve-b.test.js', 'kit.js'];
  assert.deepEqual(picked(['curve*', '--test-only', 'x.js'], names, (f) => f === 'x.js'),
    { options: ['--test-only'], files: ['tests/curve-a.test.js', 'tests/curve-b.test.js', 'x.js'] });
  assert.throws(() => picked(['nothing'], names, () => false), /no test file like nothing/);
});
