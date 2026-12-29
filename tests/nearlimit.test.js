// The figures timing tests hold under a limit (benchkit.js `held`): gathered from what the tests print, and those near
// their limit named in the test queue's summary (scripts/test-queue-lib.mjs), on made-up lines.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fullLines, heldIn, heldLine, nearLines, parseEvents, summaryLines } from '../scripts/test-queue-lib.mjs';

const root = resolve(import.meta.dirname, '..');
const said = (name, figure, limit, file = 'tests/aperf.test.js') => ({ name, figure, limit, file });

test('the figures are read back out of what a test printed, among its other lines', () => {
  const out = `worst 3 ms\n${heldLine('a sector', 1.95, 2)}\nheld nothing\n${heldLine('the pack (ms)', 0.01, 0.05)}\n`;
  assert.deepEqual(heldIn(out), [{ name: 'a sector', figure: 1.95, limit: 2 }, { name: 'the pack (ms)', figure: 0.01, limit: 0.05 }]);
  const events = JSON.stringify({ t: 'held', ...said('a sector', 1.95, 2) });
  assert.deepEqual(parseEvents(events).held, [said('a sector', 1.95, 2)]);
});

test('those within 5% of their limit are named, a line each, the nearest first; none where none is', () => {
  assert.deepEqual(nearLines([said('far', 1.8, 2), said('not quite', 0.949, 1)]), []);
  assert.deepEqual(nearLines([said('near', 1.91, 2), said('far', 1, 2), said('nearer', 1.99, 2, 'tests/bperf.test.js'), said('at five', 14.25, 15)]), [
    'near its limit: nearer 1.99 of 2 (99.5%) (tests/bperf.test.js)',
    'near its limit: near 1.91 of 2 (95.5%) (tests/aperf.test.js)',
    'near its limit: at five 14.25 of 15 (95.0%) (tests/aperf.test.js)',
  ]);
});

test('a figure read over its limit in one round and well under it in a later one is near', () => {
  assert.deepEqual(nearLines([said('a', 2.1, 2), said('a', 1.5, 2)]), ['near its limit: a 2.1 of 2 (105.0%), 1.5 when last read (tests/aperf.test.js)']);
  assert.equal(nearLines([said('a', 1.96, 2), said('a', 1.95, 2)]).length, 1, 'one line a figure');
  assert.equal(nearLines([said('a', 1.96, 2), said('a', 1.96, 2, 'tests/bperf.test.js')]).length, 2, 'the same name in two files is two figures');
});

test('a figure whose limit moves between runs is judged by the reading nearest its own limit', () => {
  assert.deepEqual(nearLines([said('a', 60, 50), said('a', 30, 100)]), ['near its limit: a 60 of 50 (120.0%), 30 when last read (tests/aperf.test.js)']);
  assert.deepEqual(nearLines([said('a', 60, 200), said('a', 30, 40)]), []);
});

test('the summary and `t` name every one of them, however many failed, before the log and the exit code', () => {
  const failures = Array.from({ length: 40 }, (_, i) => ({ name: `test ${i}` }));
  const near = Array.from({ length: 3 }, (_, i) => `near its limit: ${i}`);
  const told = { commit: 'abc', counts: { tests: 40, pass: 0, fail: 40, cancelled: 0, skipped: 0 }, failures, near, log: '/x.log', code: 1 };
  for (const out of [summaryLines(told), fullLines(told)]) assert.deepEqual(out.slice(-5, -2), near);
});

test('a run names the figure a test file held near its limit, and nothing of one far from it', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'starwake-near-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'near.test.mjs');
  writeFileSync(file, `import { test } from 'node:test'; import { held } from ${JSON.stringify(pathToFileURL(join(root, 'tests/benchkit.js')).href)};
test('holds', () => { held('close by', 1.99, 2); held('far off', 1, 2); });`);
  const out = execFileSync(process.execPath, [join(root, 'scripts/test-queue.mjs'), '--files', file], { env: { ...process.env, STARWAKE_QUEUE_DIR: dir }, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' });
  assert.match(out, /near its limit: close by 1\.99 of 2/);
  assert.doesNotMatch(out, /far off/);
});

test('held fails a figure over its limit, saying both, and takes one at it', async (t) => {
  const { held } = await import('./benchkit.js');
  t.mock.method(console, 'log', () => {}); // or this run would name these made-up figures as near
  held('at it', 2, 2);
  assert.throws(() => held('over', 2.04, 2, '0.4 ms against 0.2'), /over: 2\.040 over its limit 2: 0\.4 ms against 0\.2/);
});
