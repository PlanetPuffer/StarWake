// The GitHub runs' pure parts (scripts/ci-lib.mjs) and the workflows' safety rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { LOCAL_TOOLS, SHARDS, argSets, checkTool, gather, hasResults, ownCheckFiles, parseRemote, split, suiteLine, suiteRun, where } from '../scripts/ci-lib.mjs';
import { summaryLines } from '../scripts/test-queue-lib.mjs';

const root = resolve(import.meta.dirname, '..');
const counts = (pass, fail = 0) => ({ tests: pass + fail, pass, fail, cancelled: 0, skipped: 0 });

test('timing tests stay local, every other test file runs remotely', () => {
  assert.deepEqual(where(['b.test.js', 'a.test.js', 'perf.test.js', 'fleetperf.test.js', 'kit.js']),
    { remote: ['tests/a.test.js', 'tests/b.test.js'], local: ['tests/fleetperf.test.js', 'tests/perf.test.js'] });
});

test('every file is in exactly one shard, the longest alone, long files apart', () => {
  const files = Array.from({ length: 40 }, (_, i) => `f${i}`);
  const times = { f0: 500, f1: 400, f2: 300 };
  for (let i = 3; i < 40; i++) times[i < 30 ? `f${i}` : 'gone'] = 10;
  const got = split(files, times, 4, 2);
  assert.deepEqual(got.flat().sort(), [...files].sort());
  assert.equal(new Set([0, 1, 2].map((i) => got.findIndex((s) => s.includes(`f${i}`)))).size, 3);
  assert.deepEqual(got[0], ['f0'], 'the longest sets how long the run takes: nothing runs beside it');
  const wall = got.map((s) => { // as the shard runs them: two at once, in this order
    const busy = [0, 0];
    for (const f of s) busy[busy[0] <= busy[1] ? 0 : 1] += times[f] ?? 10;
    return Math.max(...busy);
  });
  assert.ok(Math.max(...wall) <= 500, `${wall}`);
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
  const run = (id, conclusion, more = {}) => ({ id, path: '.github/workflows/tests.yml', head_sha: 's', status: conclusion ? 'completed' : 'in_progress', conclusion, event: 'pull_request', html_url: `u${id}`, ...more });
  assert.equal(suiteRun([run(1, 'success'), run(2, 'cancelled')], 's').id, 1);
  assert.equal(suiteRun([run(1, 'success'), run(2, null)], 's').id, 2);
  assert.equal(suiteRun([run(3, 'success', { head_sha: 't' }), run(4, 'success', { path: '.github/workflows/measure.yml' })], 's'), null);
  assert.equal(suiteLine(run(1, 'failure')), 'failure (head merged with main) u1');
  assert.equal(suiteLine(null), 'no run for this head');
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
