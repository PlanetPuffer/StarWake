// The GitHub runs' pure parts (scripts/ci-lib.mjs) and the workflows' safety rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ACCOUNT_JOBS, AT_ONCE, LOCAL_TOOLS, MEASURE_JOBS, RUN_JOBS, SHARDS, argSets, checkTool, failuresOf, gather, gatherSuite, hasResults, heldBack, myTurn, ownCheckFiles, parseRemote, pieceOf, pieces, repeats, runsWhole, sampled, split, stretches, suiteLine, suiteRun, timesOf, verdictOf, where, grownOf, limitsOf, runsOf, testFileArgs } from '../scripts/ci-lib.mjs';
import { summaryLines } from '../scripts/test-queue-lib.mjs';

const root = resolve(import.meta.dirname, '..');
const counts = (pass, fail = 0) => ({ tests: pass + fail, pass, fail, cancelled: 0, skipped: 0 });

test('timing tests stay local, every other test file runs remotely', () => {
  assert.deepEqual(where(['b.test.js', 'a.test.js', 'perf.test.js', 'fleetperf.test.js', 'kit.js']),
    { remote: ['tests/a.test.js', 'tests/b.test.js'], local: ['tests/fleetperf.test.js', 'tests/perf.test.js'] });
});

test('every piece is in one shard, the longest start first, and the shards shrink so that machines of any speed end together', () => {
  const files = Array.from({ length: 300 }, (_, i) => `f${i}`);
  const times = { f0: [[0, 170], [4, 160], [9, 170]], f1: [[0, 300], [2, 100]], f2: 230 };
  for (let i = 3; i < 300; i++) times[`f${i}`] = 5 + (i % 50);
  const all = pieces(files, times), got = split(files, times, 40, 2);
  assert.deepEqual(all.slice(0, 6), ['f0#0-4', 'f0#4-9', 'f0#9-', 'f1#0-2', 'f1#2-', 'f2']);
  assert.equal(got.length, 40);
  assert.ok(got.every((s) => s.length), 'no shard with nothing to run');
  assert.deepEqual(got.flat().sort(), [...all].sort());
  const took = (p) => ({ 'f0#0-4': 170, 'f0#4-9': 160, 'f0#9-': 170, 'f1#0-2': 300, 'f1#2-': 100, f2: 230 })[p] ?? times[p];
  const wall = got.map((s) => { // as the shard runs them: two at once, in this order
    const busy = [0, 0];
    for (const p of s) busy[busy[0] <= busy[1] ? 0 : 1] += took(p);
    return Math.max(...busy);
  });
  assert.ok(got[0].includes('f1#0-2'), 'the longest is in the first shard');
  assert.ok(wall.at(-1) < wall[0] / 3, `the last to start are short: ${wall}`);
  // as GitHub runs them: four machines at once, each next shard to the first that is free
  const free = [0, 0, 0, 0], ends = (speed) => { free.fill(0); wall.forEach((w, i) => { free[free.indexOf(Math.min(...free))] += w * speed(i); }); return Math.max(...free); };
  const work = wall.reduce((a, b) => a + b, 0) / 4;
  assert.ok(ends(() => 1) < work * 1.15, `${ends(() => 1)} of ${work}`);
  assert.ok(ends((i) => (i % 5 ? 1 : 2)) < work * 1.2 * 1.25, `a slow machine costs its own share, not a long wait: ${ends((i) => (i % 5 ? 1 : 2))} of ${work}`);
  assert.deepEqual(split(['f2', 'f3'], times, 3, 2), [['f2', 'f3'], [], []], 'fewer pieces than places: the rest of the shards have none');
});

test('by the times there are, the shards run every test file from its first test to its last', () => {
  const files = where(readdirSync(join(root, 'tests'))).remote, ends = {};
  const times = JSON.parse(readFileSync(join(root, 'scripts/test-times.json'), 'utf8')), shares = {};
  for (const { file, part, share } of split(files, times).flat().map(pieceOf)) {
    if (share) (shares[file] ??= []).push(share);
    else (ends[file] ??= []).push((part ?? '0-').split('-'));
  }
  for (const [file, l] of Object.entries(shares)) {
    assert.deepEqual(l.sort((x, y) => parseInt(x) - parseInt(y)), Array.from(l, (_, i) => `${i + 1}/${l.length}`), file);
  }
  for (const file of sampled(files, times)) {
    assert.ok(shares[file], `${file}: asked of runs no shard flies`);
    ends[file] = [['0', '']]; // whole, in the last job
  }
  assert.deepEqual(Object.keys(ends).sort(), files);
  for (const [file, parts] of Object.entries(ends)) {
    parts.sort((a, b) => a[0] - b[0]);
    assert.deepEqual(parts.map(([from]) => from), ['0', ...parts.slice(0, -1).map(([, to]) => to)], file);
    assert.equal(parts.at(-1)[1], '', file);
  }
});

test('a machine or three is lost by what they had to run, not by how many short pieces that was', () => {
  const expected = ['long', ...Array.from({ length: 9 }, (_, i) => `short${i}`)], secondsOf = (p) => (p === 'long' ? 1000 : 10);
  const got = (ran) => [{ files: ran.map((file) => ({ file })) }];
  assert.equal(repeats(expected, got(['long']), [], secondsOf).lost.length, 9, '90 of 1090 seconds: run again');
  assert.deepEqual(repeats(expected, got(expected.slice(1)), [], secondsOf).lost, [], 'most of the work: not one machine');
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
  const samples = [{ files: [{ file: 'new', seconds: 600, took: [590, 5], flown: 580 }, { file: 'short', seconds: 50, took: [49], flown: 48 }, { file: 'shared~1/2', seconds: 200, took: [], flown: 199 }, { file: 'shared~2/2', seconds: 210, took: [], flown: 209 },
    { file: 'was~1/2', seconds: 100, took: [], flown: 99 }, { file: 'was~2/2', seconds: 1080, took: [], flown: 9, stopped: true }] },
  { files: [{ file: 'was~2/2', seconds: 90, took: [], flown: 89 }, { file: 'shared', seconds: 2, took: [0.1], flown: 0 }] }];
  assert.deepEqual(timesOf([samples]), { new: { flown: 600 }, short: 50, shared: { flown: 410 }, was: 190 }, 'one whose time goes on samples is flown in shares while it is long');
});

test("a long file of samples is flown in shares, and asked its tests of all the runs once they are in: the same runs, the same answer as whole", (t) => {
  const times = { a: { flown: 600 }, b: 5 };
  assert.deepEqual([pieces(['a', 'b'], times), sampled(['a', 'b'], times)], [['a~1/3', 'a~2/3', 'a~3/3', 'b'], ['a']]);
  assert.deepEqual([pieceOf('a~2/3'), pieceOf('a#4-'), pieceOf('b')], [{ file: 'a', part: undefined, share: '2/3' }, { file: 'a', part: '4-', share: undefined }, { file: 'b', part: undefined, share: undefined }]);
  const dir = mkdtempSync(join(tmpdir(), 'starwake-sample-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'long.test.mjs'), flown = join(dir, 'flown'), all = join(dir, 'all');
  writeFileSync(file, `import { test } from 'node:test';
import { sample } from ${JSON.stringify(pathToFileURL(join(root, 'tests/sample.js')).href)};
const [odd, even] = [[1, 3, 5], [2, 4]].map((keys, i) => sample('s' + i, keys, (n) => { console.log('flew ' + n); return process.env.LOSSY ? { n: [undefined] } : { n: n * n }; }));
test('asks', () => console.log('asked ' + [...odd(), ...odd(), ...even()].map((r) => r.n).join()));
`);
  const env = { ...process.env, STARWAKE_SHARE: '', STARWAKE_RUNS: '', STARWAKE_FLOWN: '' };
  delete env.NODE_TEST_CONTEXT;
  const ran = (more, ...args) => execFileSync(process.execPath, [...args, file], { encoding: 'utf8', env: { ...env, ...more }, stdio: 'pipe' }).match(/flew \d|asked .*/g) ?? [];
  assert.deepEqual(ran({}), ['flew 1', 'flew 3', 'flew 5', 'flew 2', 'flew 4', 'asked 1,9,25,1,9,25,4,16'], 'whole: each run once');
  const part = `--import=${pathToFileURL(join(root, 'scripts/test-part.mjs')).href}`;
  assert.deepEqual(['1/2', '2/2'].map((share) => ran({ STARWAKE_SHARE: share, STARWAKE_FLOWN: flown, STARWAKE_TEST_PART: '0-0' }, part)), [['flew 1', 'flew 5', 'flew 4'], ['flew 3', 'flew 2']]);
  const lines = readFileSync(flown, 'utf8').trim().split('\n');
  assert.equal(lines.length, 5);
  writeFileSync(all, lines.join('\n'));
  assert.deepEqual(ran({ STARWAKE_RUNS: all }), ['asked 1,9,25,1,9,25,4,16'], 'none flown again');
  writeFileSync(all, lines.slice(1).join('\n'));
  assert.throws(() => ran({ STARWAKE_RUNS: all }), (e) => /flown by no share/.test(e.stdout), 'one missing: no answer');
  assert.throws(() => ran({ LOSSY: '1' }), (e) => /only what JSON keeps/.test(e.stdout));
});

test('what the time limit stopped or a lost machine took is run once more and named; what failed never is', () => {
  const ok = (file) => ({ file, counts: counts(1), failures: [] }), killed = { name: 'c.test.js killed', file: 'c' }, stopped = { file: 'c', counts: counts(3, 1), failures: [killed], stopped: true };
  const expected = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], bad = { file: 'b', counts: counts(0, 1), failures: [{ name: 'boom', file: 'b' }] };
  const first = [{ files: [ok('a'), bad, stopped, ok('d')] }, { files: [ok('f'), ok('g'), ok('h')] }];
  assert.deepEqual(repeats(expected, first), { stopped: ['c'], lost: ['e'] });
  assert.deepEqual(repeats(expected, first.slice(0, 1)), { stopped: ['c'], lost: [] }, 'half of it gone: no one machine');
  assert.deepEqual(repeats(expected, first, ['b', 'e', 'c']), { stopped: ['c'], lost: [] }, 'its shard named a failure: it may be this one');
  const again = { files: [{ ...ok('c'), again: 'over the time limit', stopped: false }, { ...ok('e'), again: 'its machine was lost', stopped: false }] };
  assert.deepEqual(gather(expected, [...first, again]), { counts: counts(7, 1), failures: [{ name: 'boom', file: 'b' }], twice: ['c (over the time limit)', 'e (its machine was lost)'] });
  assert.deepEqual(gather(expected, first).failures.map((f) => f.name), ['1 test file run by no shard: e', 'boom', 'c.test.js killed'], 'not run again: it fails');
  const stuck = { files: [{ ...stopped, again: 'over the time limit', stopped: false }, ok('e')] };
  assert.deepEqual(gather(expected, [...first, stuck]).failures.map((f) => f.name), ['boom', 'c.test.js killed'], 'stopped twice: it fails');
  assert.ok(summaryLines({ commit: 'c', ...gather(expected, [...first, again]), log: 'l', code: 1 }).includes('run twice, on another machine the second time: c (over the time limit); e (its machine was lost)'));
});

test("a shard names what failed on its job's page, where the wait for the run reads it as the job ends", () => {
  const made = (annotation_level, title, message) => ({ annotation_level, title, message });
  assert.deepEqual(failuresOf([made('failure', 'FAIL', 'boom (tests/a.test.js:3)'), made('failure', '', 'Process completed with exit code 1.'), made('warning', 'STOPPED', 'c')]), ['boom (tests/a.test.js:3)']);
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

test('every file run in parts, or of samples and so in shares once it is long, can be: it and the kits it imports take `{ test }`', () => {
  const times = JSON.parse(readFileSync(join(root, 'scripts/test-times.json'), 'utf8')), files = where(readdirSync(join(root, 'tests'))).remote;
  const read = (path) => readFileSync(join(root, path), 'utf8');
  const kitsOf = (path, all = new Set()) => { // the file itself among them
    if (!all.has(path)) { all.add(path); for (const [, kit] of read(path).matchAll(/^(?:import|export|\}).* from '\.\/([^'/]+)'/gm)) kitsOf(join('tests', kit), all); }
    return all;
  };
  const cut = files.map((f) => [f, kitsOf(f)]).filter(([f, kits]) => kits.has('tests/sample.js') || pieces([f], times).length > 1);
  assert.ok(cut.length > 0);
  for (const [f, kits] of cut) assert.deepEqual([...kits].filter((k) => runsWhole(read(k))), [], f);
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

test('a measurement waits while a suite has shards not started, and for room among all measurements; not for a suite under way', () => {
  const suite = (status = 'in_progress') => ({ path: '.github/workflows/tests.yml', status, id: 1, head_branch: 'land-1-2' });
  const measure = (title, status = 'in_progress') => ({ path: '.github/workflows/measure.yml', status, display_title: title });
  const jobs = (...status) => () => status.map((s, i) => ({ name: `shard ${i + 1}`, status: s }));
  const sets = (...status) => () => [{ name: 'plan', status: 'completed' }, ...status.map((s, i) => ({ name: `set ${i}`, status: s }))];
  const never = () => assert.fail('asked GitHub for the jobs of no suite');
  assert.equal(heldBack([], never, RUN_JOBS), null);
  assert.match(heldBack([suite()], jobs('completed', 'in_progress', 'queued'), 1), /land-1-2 has 1 of 2 machines/);
  assert.match(heldBack([suite('queued')], jobs(), 1), /land-1-2 has none of its machines/);
  assert.equal(heldBack([suite()], jobs('completed', 'in_progress'), RUN_JOBS), null, 'all of it has started');
  assert.equal(heldBack([suite('completed')], never, 1), null);
  const two = [measure('measure picks [a] x4'), measure('measure clears [b] x3')];
  assert.match(heldBack(two, sets(), 2), /2 measurements have 7 of the 8 machines/, 'its sets not planned yet');
  assert.equal(heldBack(two, sets(), 1), null);
  assert.equal(heldBack(two, sets('completed', 'in_progress', 'in_progress'), 4), null, 'a run with fewer sets left takes fewer');
  assert.match(heldBack(two, sets('queued', 'queued', 'queued', 'queued', 'queued'), 2), /have 7 of/);
  assert.equal(heldBack([two[0], measure('measure old [b]', 'completed')], sets(), 4), null);
  assert.match(heldBack([measure('measure of an older branch [a]')], sets(), 4), /has 5 of/, 'one that does not say how many');
  // a suite of more shards than run at once holds its places until the last of them has begun
  const many = (running, waiting) => jobs(...Array(running).fill('in_progress'), ...Array(waiting).fill('queued'));
  assert.match(heldBack([suite()], many(AT_ONCE - 1, 40), 1), /has 15 of 16 machines/);
  assert.equal(heldBack([suite()], many(AT_ONCE, 40), RUN_JOBS), null, 'the rest of the account is free');
  const one = [suite(), measure('measure picks [a] x4')], by = (run) => (run.path.endsWith('tests.yml') ? many(AT_ONCE, 40)() : sets()());
  assert.match(heldBack(one, by, 1), /a measurement has 4 of the 4 machines/, 'a second run would take what the suite\'s next shard needs');
  const begun = (run) => (run.path.endsWith('tests.yml') ? many(AT_ONCE, 0)() : sets()());
  assert.equal(heldBack(one, begun, RUN_JOBS), null);
  assert.ok(RUN_JOBS <= MEASURE_JOBS && AT_ONCE + RUN_JOBS <= ACCOUNT_JOBS, 'one alone always has room');
});

test('a measurement waits its turn here before it asks GitHub, says why once, and never waits without end', async () => {
  let clock = 0;
  const said = [], slept = [], turn = (ahead, held) => myTurn({ ahead, held, say: (l) => said.push(l), until: 100000, now: () => clock, sleep: async (ms) => { slept.push(ms); clock += ms; } });
  const before = [2, 1, 0, 0, 0, 0], why = ['the suite', 'the suite', new Error('502'), null];
  assert.equal(await turn(() => Array(before.shift()).fill({ branch: 'other' }), () => { const w = why.shift(); if (w instanceof Error) throw w; return w; }), true);
  assert.equal(why.length, 0, 'GitHub is asked only by the first in line');
  assert.deepEqual(said.map((l) => /: (.*)$/.exec(l)[1]), ['2 asked for before this one (other)', '1 asked for before this one (other)', 'the suite', 'GitHub did not answer (502)']);
  assert.ok(slept.slice(2).every((ms) => ms >= 30000), 'and seldom');
  said.length = 0;
  assert.equal(await turn(() => [], () => 'the suite'), false);
  assert.ok(clock < 150000);
  assert.match(said.at(-1), /has waited long enough/);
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
  assert.equal(Number(/max-parallel: (\d+)/.exec(readFileSync(join(dir, 'tests.yml'), 'utf8'))[1]), AT_ONCE);
  assert.ok(SHARDS < 100, 'a run\'s jobs and artifacts come 100 to a page');
  const measure = readFileSync(join(dir, 'measure.yml'), 'utf8');
  assert.match(measure, /^run-name: .* x\$\{\{ inputs\.machines \}\}$/m, 'heldBack reads there how many machines a run takes');
  assert.match(measure, /max-parallel: \$\{\{ fromJSON\(inputs\.machines\) \}\}/);
});

test('a suite went as its job "all tests" did, whatever the time limit stopped in a shard; stopped itself, it did not pass', () => {
  const run = { conclusion: 'cancelled' }, shard = { name: 'shard 8', conclusion: 'cancelled' };
  assert.equal(verdictOf(run, [shard, { name: 'all tests', conclusion: 'success' }]), 'success');
  assert.equal(verdictOf({ conclusion: 'success' }, [shard, { name: 'all tests', conclusion: 'failure' }]), 'failure');
  assert.equal(verdictOf(run, [shard, { name: 'all tests', conclusion: 'cancelled' }]), 'cancelled');
  assert.equal(verdictOf(run, [shard]), 'cancelled');
});

test('a piece has ten times its usual time, at least 3 minutes, at most the run\'s limit, and says which stopped it', () => {
  const times = { 'tests/a.test.js': 4, 'tests/b.test.js': 30, 'tests/c.test.js': [[0, 50], [3, 200]], 'tests/d.test.js': { flown: 300 } };
  const of = limitsOf([...Object.keys(times), 'tests/new.test.js'], times, {}, 1080);
  assert.deepEqual(['tests/a.test.js', 'tests/b.test.js', 'tests/c.test.js#0-3', 'tests/c.test.js#3-', 'tests/d.test.js~1/2', 'tests/new.test.js', 'tests/d.test.js'].map((p) => of(p).seconds),
    [180, 300, 500, 1080, 1080, 1080, 1080]);
  assert.equal(of('tests/a.test.js').says, 'over its limit of 3 min (10 times its usual 4 s, at least 3 min)');
  assert.equal(of('tests/new.test.js').says, 'over the 18 min limit for a file');
});

test('a sample that asks more runs than when timed is timed that many times over, and shared out by it', () => {
  const times = { 'tests/flown.test.js': { flown: 200 }, 'tests/short.test.js': 100, 'tests/same.test.js': 100 };
  const grown = grownOf({ 'tests/flown.test.js': 96, 'tests/short.test.js': 96, 'tests/same.test.js': 20 }, { 'tests/flown.test.js': 20, 'tests/short.test.js': 20, 'tests/same.test.js': 20 }, times);
  assert.deepEqual(Object.keys(grown), ['tests/flown.test.js', 'tests/short.test.js']);
  const files = Object.keys(times);
  assert.deepEqual(pieces(files, times, grown), [1, 2, 3, 4].map((i) => `tests/flown.test.js~${i}/4`).concat('tests/short.test.js~1/2', 'tests/short.test.js~2/2', 'tests/same.test.js'));
  assert.deepEqual(sampled(files, times, grown), ['tests/flown.test.js', 'tests/short.test.js']);
  assert.deepEqual(pieces(files, times), ['tests/flown.test.js~1/1', 'tests/short.test.js', 'tests/same.test.js']);
  const counts = { tests: 1, pass: 1, fail: 0, cancelled: 0, skipped: 0 }, ran = [...pieces(files, times, grown), ...sampled(files, times, grown)].map((file) => ({ file, counts, failures: [] }));
  assert.deepEqual(gatherSuite(files, times, [{ grown, files: ran.slice(1) }, { grown, files: [ran[0]] }]).failures, [], 'counted by the split the shards made, not by one of our own');
  assert.deepEqual(gatherSuite(files, times, [{ grown, files: ran.slice(1) }]).failures, [{ name: '1 test file run by no shard: tests/flown.test.js~1/4' }]);
  assert.deepEqual(runsOf([[{ files: [{ file: 'tests/flown.test.js~1/2', declared: 96 }, { file: 'tests/flown.test.js~2/2', declared: 96 }, { file: 'tests/same.test.js' }] }]]), { 'tests/flown.test.js': 96 });
});

test('a new file of samples is flown in shares by how many runs it asks, each reckoned as long as the slowest known; a new one of none counts as the median', () => {
  const files = ['tests/new.test.js', 'tests/plain.test.js', 'tests/slow.test.js', 'tests/quick.test.js'], times = { 'tests/slow.test.js': { flown: 200 }, 'tests/quick.test.js': 10 };
  const then = { 'tests/slow.test.js': 20, 'tests/quick.test.js': 10 }, grown = grownOf({ ...then, 'tests/new.test.js': 90, 'tests/plain.test.js': 0 }, then, times);
  assert.deepEqual(pieces(files, times, grown), [1, 2, 3, 4].map((i) => `tests/new.test.js~${i}/4`).concat('tests/plain.test.js', 'tests/slow.test.js~1/1', 'tests/quick.test.js'), '90 runs of 10 s');
  assert.equal(limitsOf(files, times, grown, 1080)('tests/new.test.js~1/4').seconds, 1080, 'only reckoned, so held to the limit of any file');
});

test('testfiles takes a test file by its bare name, and refuses one that is not there', () => {
  const has = (f) => ['tests/basebandsships.test.js', 'tests/run.test.js'].includes(f);
  assert.deepEqual(testFileArgs(['basebandsships', 'tests/run.test.js', '--times', '3', '--only', 'no such file', 'run.test.js'], has),
    ['tests/basebandsships.test.js', 'tests/run.test.js', '--times', '3', '--only', 'no such file', 'tests/run.test.js']);
  assert.throws(() => testFileArgs(['basebandsship'], has), /no test file tests\/basebandsship\.test\.js/);
  assert.throws(() => testFileArgs(['--times', '3'], has), /name a test file/);
  for (const other of ['tests/tools', 'tests/curvekit.js']) assert.throws(() => testFileArgs([other], () => true), /no test file/, other);
});
