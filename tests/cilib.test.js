// The GitHub runs' pure parts (scripts/ci-lib.mjs) and the workflows' safety rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { LOCAL_TOOLS, SHARDS, argSets, checkTool, gather, hasResults, ownCheckFiles, parseRemote, pieceOf, pieces, split, stretches, suiteLine, suiteRun, timesOf, where } from '../scripts/ci-lib.mjs';
import { summaryLines } from '../scripts/test-queue-lib.mjs';

const root = resolve(import.meta.dirname, '..');
const counts = (pass, fail = 0) => ({ tests: pass + fail, pass, fail, cancelled: 0, skipped: 0 });

test('timing tests stay local, every other test file runs remotely', () => {
  assert.deepEqual(where(['b.test.js', 'a.test.js', 'perf.test.js', 'fleetperf.test.js', 'kit.js']),
    { remote: ['tests/a.test.js', 'tests/b.test.js'], local: ['tests/fleetperf.test.js', 'tests/perf.test.js'] });
});

test('every file is in exactly one shard, a long one in parts, and the shards take as long as each other', () => {
  const files = Array.from({ length: 40 }, (_, i) => `f${i}`);
  const times = { f0: [[0, 170], [4, 160], [9, 170]], f1: [[0, 300], [2, 100]], f2: 230 };
  for (let i = 3; i < 40; i++) times[i < 30 ? `f${i}` : 'gone'] = 10;
  const all = pieces(files, times), got = split(files, times, 4, 2);
  assert.deepEqual(all.slice(0, 6), ['f0#0-4', 'f0#4-9', 'f0#9-', 'f1#0-2', 'f1#2-', 'f2']);
  assert.deepEqual(got.flat().sort(), [...all].sort());
  assert.equal(new Set(['f1#0-2', 'f2', 'f0#0-4', 'f0#9-'].map((p) => got.findIndex((s) => s.includes(p)))).size, 4, 'the longest are apart');
  const took = { 'f0#0-4': 170, 'f0#4-9': 160, 'f0#9-': 170, 'f1#0-2': 300, 'f1#2-': 100, f2: 230 };
  const wall = got.map((s) => { // as the shard runs them: two at once, in this order
    const busy = [0, 0];
    for (const p of s) busy[busy[0] <= busy[1] ? 0 : 1] += took[p] ?? 10;
    return Math.max(...busy);
  });
  assert.equal(Math.max(...wall), 300, `${wall}: no longer than the longest part`);
});

test('by the times there are, the shards run every test file from its first test to its last', () => {
  const files = where(readdirSync(join(root, 'tests'))).remote, ends = {};
  for (const [file, part] of split(files, JSON.parse(readFileSync(join(root, 'scripts/test-times.json'), 'utf8'))).flat().map((p) => Object.values(pieceOf(p)))) (ends[file] ??= []).push((part ?? '0-').split('-'));
  assert.deepEqual(Object.keys(ends).sort(), files);
  for (const [file, parts] of Object.entries(ends)) {
    parts.sort((a, b) => a[0] - b[0]);
    assert.deepEqual(parts.map(([from]) => from), ['0', ...parts.slice(0, -1).map(([, to]) => to)], file);
    assert.equal(parts.at(-1)[1], '', file);
  }
});

test('a long file is cut between its tests, into stretches as even as they allow', () => {
  assert.deepEqual(stretches([100, 20, 30, 90, 60], 2), [[0, 150], [3, 150]]);
  assert.deepEqual(stretches([10, 300, 10, 10], 3), [[0, 10], [1, 300], [2, 20]]);
  assert.deepEqual(stretches([500], 3), [[0, 500]]);
  assert.deepEqual(stretches([1, 2, 3], 1), [[0, 6]]);
});

test("the times are each file's median run, a run in parts put together again, and a long one cut where that helps", () => {
  const run = (...files) => [{ files: files.map(([file, before, ...took]) => ({ file, seconds: took.reduce((a, b) => a + b, before), took })) }];
  assert.deepEqual(timesOf([run(['a', 0, 10], ['b', 5, 300, 1]), run(['a', 0, 90], ['b#1-', 5, 120, 40], ['b#0-1', 5, 200]), run(['a', 0, 12], ['b', 5, 400, 1])]),
    { a: 12, b: [[0, 205], [1, 165]] });
  assert.deepEqual(timesOf([run(['one', 0, 400, 20], ['slow start', 200, 100, 100], ['none', 3])]), { one: 420, 'slow start': 400, none: 3 }, 'left whole');
});

test("a long file's parts between them run each of its tests once, and any added since its cuts were made", (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'starwake-part-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'long.test.mjs');
  writeFileSync(file, "import { test } from 'node:test';\nfor (let i = 0; i < 7; i++) test(`t${i}`, async (t) => { await t.test('inner', () => {}); console.log(`ran ${i}`); });\n");
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT; // it is a run of its own, not a part of this one
  const ran = pieces([file], { [file]: [[0, 9], [3, 9], [4, 9]] }).map((p) => execFileSync(process.execPath, [`--import=${pathToFileURL(join(root, 'scripts/test-part.mjs')).href}`, file], { encoding: 'utf8', env: { ...env, STARWAKE_TEST_PART: pieceOf(p).part } })
    .match(/ran \d/g).map((w) => Number(w.at(-1))));
  assert.deepEqual(ran, [[0, 1, 2], [3], [4, 5, 6]]);
});

test('every file long enough to be run in parts can be: it and the kits it imports take `{ test }`', () => {
  const times = JSON.parse(readFileSync(join(root, 'scripts/test-times.json'), 'utf8')), long = where(readdirSync(join(root, 'tests'))).remote.filter((f) => pieces([f], times).length > 1);
  assert.ok(long.length > 0);
  const read = new Set(), todo = long.map((f) => join(root, f));
  while (todo.length) {
    const file = todo.pop(), text = readFileSync(file, 'utf8');
    if (read.has(file)) continue;
    read.add(file);
    assert.doesNotMatch(text, /^import (test[ ,]|.*\b(it|describe|suite)\b.*'node:test')/m, file);
    for (const [, kit] of text.matchAll(/from '(\.\/[^']+)'/g)) todo.push(join(root, 'tests', kit));
  }
});

test('a file no shard ran fails the whole, by name', () => {
  const one = { files: [{ file: 'tests/a.test.js', counts: counts(2, 1), failures: [{ name: 'boom', file: 'tests/a.test.js', line: 3 }] }] };
  const got = gather(['tests/a.test.js', 'tests/b.test.js'], [one]);
  assert.deepEqual(got.counts, counts(2, 1));
  assert.match(got.failures[0].name, /run by no shard: tests\/b\.test\.js/);
  assert.equal(got.failures[1].name, 'boom');
  assert.ok(summaryLines({ commit: 'c', ...got, log: 'l', code: 1 }).some((l) => l.includes('FAIL boom (tests/a.test.js:3)')));
  assert.equal(gather(['tests/a.test.js'], []).failures.length, 1);
});

test('a tool is named from tests/tools, and no other path or local-only tool runs', () => {
  const have = ['fleetwar.mjs', 'heat.mjs', 'simtrace.mjs', 'gpuwatts.c', 'radiorepeat.json'];
  assert.equal(checkTool('fleetwar', have), 'fleetwar');
  for (const bad of ['heat', 'simtrace', '../fleetwar', 'fleetwar.mjs', 'gpuwatts', 'fleetwar; ls', '']) assert.throws(() => checkTool(bad, have), bad);
  for (const t of LOCAL_TOOLS) assert.ok(readdirSync(join(root, 'tests/tools')).includes(`${t}.mjs`), `${t} is gone: take it off the list`);
});

test('the argument sets are split at each "--" and passed on word for word', () => {
  assert.deepEqual(parseRemote(['fleetwar', '--branch', 'b', '--', '--set', '{"a b":1}', '--', '--seeds', '2; rm -rf /']),
    { tool: 'fleetwar', branch: 'b', workflowRef: 'main', sets: [['--set', '{"a b":1}'], ['--seeds', '2; rm -rf /']] });
  assert.deepEqual(parseRemote(['raid']).sets, [[]]);
  assert.deepEqual(parseRemote(['raid', '--', '--', '--seeds', '1']).sets, [[], ['--seeds', '1']]);
  for (const bad of [[], ['raid', '--seeds', '1'], ['raid', '--branch'], ['raid', 'extra']]) assert.throws(() => parseRemote(bad), `${bad}`);
  assert.deepEqual(argSets('[["$(id)"]]'), [['$(id)']]);
  for (const bad of ['', '[]', '{}', '[[1]]', '["a"]', JSON.stringify(Array(101).fill([]))]) assert.throws(() => argSets(bad), bad);
});

test('the run that answers for a head: one still going, else the newest with a result, never a cancelled one', () => {
  const run = (id, conclusion, more = {}) => ({ id, path: '.github/workflows/tests.yml', head_sha: 's', status: conclusion ? 'completed' : 'in_progress', conclusion, html_url: `u${id}`, ...more });
  assert.equal(suiteRun([run(1, 'success'), run(2, 'cancelled')], 's').id, 1);
  assert.equal(suiteRun([run(1, 'success'), run(2, null)], 's').id, 2);
  assert.equal(suiteRun([run(3, 'success', { head_sha: 't' }), run(4, 'success', { path: '.github/workflows/measure.yml' })], 's'), null);
  assert.equal(suiteLine(run(1, 'failure')), 'failure u1');
  assert.match(suiteLine(null), /^no run for this head: /);
});

test('a run whose results have expired counts for nothing; a PR that changes its own checks is told apart', () => {
  assert.ok(hasResults([{ name: 'shard-1', expired: false }]));
  assert.ok(!hasResults([{ name: 'shard-1', expired: true }]));
  assert.ok(!hasResults([]));
  assert.deepEqual(ownCheckFiles(['src/a.js', '.github/workflows/tests.yml', 'scripts/ci-suite.mjs', 'scripts/test-reporter.mjs', 'scripts/shot.mjs', 'package.json', 'docs/x.md']),
    ['.github/workflows/tests.yml', 'scripts/ci-suite.mjs', 'scripts/test-reporter.mjs', 'package.json']);
});

test('the workflows: read-only, no secrets, first-party actions pinned to a commit, time limits, no input in a shell line', () => {
  const dir = join(root, '.github/workflows');
  for (const name of readdirSync(dir)) {
    const text = readFileSync(join(dir, name), 'utf8');
    assert.match(text, /^permissions:\n  contents: read\n/m, name);
    assert.equal(text.match(/permissions:/g).length, 1, name);
    assert.doesNotMatch(text, /secrets\.|pull_request_target|: write/, name);
    for (const [, used] of text.matchAll(/uses: (\S+)/g)) assert.match(used, /^actions\/[\w-]+@[0-9a-f]{40}$/, `${name}: ${used}`);
    for (const [, line] of text.matchAll(/run: (.*)/g)) assert.doesNotMatch(line, /\$\{\{|^\|/, `${name}: ${line}`);
    assert.equal(text.match(/runs-on:/g).length, text.match(/^    timeout-minutes:/gm).length, name);
  }
  const suite = readFileSync(join(dir, 'tests.yml'), 'utf8');
  const [file, job] = [/STARWAKE_TEST_FILE_MINUTES: (\d+)/, /timeout-minutes: (\d+)/].map((r) => Number(r.exec(suite)?.[1]));
  assert.ok(file >= 15 && file <= job - 10, 'a hung file must fail by name before its job is cut off');
  const shards = /shard: \[([\d, ]+)\]/.exec(readFileSync(join(dir, 'tests.yml'), 'utf8'))[1].split(',').length;
  assert.equal(shards, SHARDS);
});
