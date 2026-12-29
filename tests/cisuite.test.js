// scripts/ci-suite.mjs as GitHub runs it, a shard and then the last job, on a few small test files in a checkout of their own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { SHARDS } from '../scripts/ci-lib.mjs';

const root = resolve(import.meta.dirname, '..');

test('what the time limit stopped or a lost machine took is run once more and named, and what failed never is, its results lost or not', async (t) => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'starwake-suite-')));
  let annotations = [];
  const hub = createServer((req, res) => res.end(JSON.stringify(req.url.includes('/jobs?') ? { jobs: Array.from({ length: SHARDS }, (_, i) => ({ id: i, name: `shard ${i + 1}` })) } : annotations)));
  await new Promise((ok) => hub.listen(0, '127.0.0.1', ok));
  t.after(() => { hub.close(); rmSync(dir, { recursive: true, force: true }); });
  for (const f of ['scripts', 'tests']) mkdirSync(join(dir, f));
  for (const f of ['tests/sample.js', ...readdirSync(join(root, 'scripts')).filter((f) => /^(ci|test)-.*mjs$/.test(f)).map((f) => `scripts/${f}`)]) cpSync(join(root, f), join(dir, f));
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
  const file = (name, text) => writeFileSync(join(dir, `tests/${name}.test.js`), `import { test } from 'node:test';\nimport { sample } from './sample.js';\nimport { existsSync, writeFileSync } from 'node:fs';\n${text}\n`);
  const hangs = (mark) => `if (!existsSync('${mark}')) { writeFileSync('${mark}', ''); for (;;); }`;
  file('bad', "test('boom', () => { throw new Error('no'); });");
  file('badthenstuck', `test('fails once', () => { if (!existsSync('stuck')) throw new Error('no'); });\ntest('fine', () => {});\ntest('hangs', () => { ${hangs('stuck')} });`);
  file('long', "const runs = sample('squares', [1, 2, 3, 4], (n) => n * n);\ntest('sums', () => { if (runs().join() !== '1,4,9,16') throw new Error(runs().join()); });");
  file('cleanup', `test('tidies badly', (t) => { t.after(() => { throw new Error('mess'); }); });\ntest('waits', () => new Promise((ok) => setTimeout(ok, 500)));\ntest('hangs', () => { ${hangs('cleaned')} });`);
  file('once', `test('hangs the first time', () => { ${hangs('hung')} });`);
  file('pair1', "import { rmSync } from 'node:fs';\ntest('flies beside the other', async () => beside('a', 'b'));\nasync function beside(mine, other) { if (!existsSync('lost')) return; writeFileSync(mine, ''); for (let i = 0; i < 200 && !existsSync(other); i++) await new Promise((ok) => setTimeout(ok, 20)); if (!existsSync(other)) throw new Error('flown alone'); }");
  file('pair2', "test('flies beside the other', async () => beside('b', 'a'));\nasync function beside(mine, other) { if (!existsSync('lost')) return; writeFileSync(mine, ''); for (let i = 0; i < 200 && !existsSync(other); i++) await new Promise((ok) => setTimeout(ok, 20)); if (!existsSync(other)) throw new Error('flown alone'); }");
  file('grew', "const runs = sample('more', Array.from({ length: 6 }, (_, i) => i), (n) => n);\ntest('all six', () => { if (runs().length !== 6) throw new Error('lost one'); });");
  file('fresh', "const runs = sample('new', Array.from({ length: 6 }, (_, i) => i), (n) => n);\ntest('all six', () => { if (runs().length !== 6) throw new Error('lost one'); });");
  writeFileSync(join(dir, 'tests/whole.test.js'), "import test from 'node:test';\nimport { appendFileSync } from 'node:fs';\nappendFileSync('loaded', 'x');\ntest('fine', () => {});\n");
  writeFileSync(join(dir, 'scripts/test-runs.json'), JSON.stringify({ 'tests/grew.test.js': 2 }));
  file('within', "import { appendFileSync } from 'node:fs';\ntest('a run within it is stopped', () => appendFileSync(process.env.STARWAKE_LIMIT_NOTE, '{\"file\":\"/another.test.js\",\"killed\":true}\\n'));");
  file('parts', "for (let i = 0; i < 5; i++) test(`t${i}`, () => {});");
  for (let i = 0; i < 9; i++) file(`ok${i}`, "test('fine', () => {});");
  writeFileSync(join(dir, 'scripts/test-times.json'), JSON.stringify({ 'tests/long.test.js': { flown: 400 }, 'tests/parts.test.js': [[0, 9], [2, 9]], 'tests/once.test.js': 300, 'tests/cleanup.test.js': 300, 'tests/badthenstuck.test.js': 300, 'tests/bad.test.js': 250, 'tests/grew.test.js': 100 }));
  const env = { ...process.env, STARWAKE_TEST_FILE_MINUTES: '0.1', GITHUB_STEP_SUMMARY: '', GITHUB_API_URL: `http://127.0.0.1:${hub.address().port}`, GITHUB_REPOSITORY: 'o/r', GITHUB_RUN_ID: '1', GITHUB_TOKEN: 'none' };
  delete env.NODE_TEST_CONTEXT;
  const run = (...args) => new Promise((ok) => { execFile(process.execPath, [join(dir, 'scripts/ci-suite.mjs'), ...args], { cwd: dir, encoding: 'utf8', env }, (e, stdout, stderr) => ok({ code: e?.code ?? 0, stdout, text: stdout + stderr })); });

  const one = await run('shard', '1', '1');
  assert.equal(one.code, 1);
  assert.deepEqual(one.stdout.match(/^::.*/gm).sort(), ['::error title=FAIL::badthenstuck.test.js killed: over the 0.1 minute limit for a file, or by the system (SIGKILL) (tests/badthenstuck.test.js)',
    '::error title=FAIL::boom (tests/bad.test.js:4)', '::error title=FAIL::fails once (tests/badthenstuck.test.js)', '::error title=FAIL::tidies badly (tests/cleanup.test.js:4)', '::warning title=STOPPED::tests/once.test.js: over the 0.1 min limit for a file'], one.text);

  const kept = join(dir, 'ci-results/shard-1.json'), { files: all, grown } = JSON.parse(readFileSync(kept, 'utf8')), piece = (name) => all.find((f) => f.file === name);
  assert.deepEqual([piece('tests/parts.test.js#0-2').counts.pass, piece('tests/parts.test.js#2-').counts.pass], [2, 3], 'each test in one part alone');
  assert.deepEqual([1, 2].map((i) => piece(`tests/long.test.js~${i}/2`).runs.map((r) => r.run)), [[1, 9], [4, 16]], 'each run in one share alone, and no test asked');
  assert.deepEqual([1, 2].map((i) => piece(`tests/grew.test.js~${i}/2`).runs.length), [3, 3], 'timed at 100 s for 2 runs, it asks 6 now: 300 s, in two shares');
  assert.deepEqual([1, 2].map((i) => piece(`tests/fresh.test.js~${i}/2`)?.runs.length), [3, 3], 'never timed, it asks 6, each reckoned at the 50 s of the slowest known: 300 s, in two shares');
  assert.equal(readFileSync(join(dir, 'loaded'), 'utf8'), 'x', 'a new file whose tests cannot be held back is not loaded to be counted');
  assert.deepEqual(grown, { 'tests/fresh.test.js': 1, 'tests/grew.test.js': 3 }, 'said with the results, for who counts them elsewhere');
  const lose = (...names) => writeFileSync(kept, JSON.stringify({ shard: 1, files: all.filter((f) => !names.includes(f.file)) }));
  const failsOf = (r) => r.stdout.match(/^FAIL .*/gm);
  lose('tests/long.test.js~2/2', 'tests/pair1.test.js', 'tests/pair2.test.js');
  writeFileSync(join(dir, 'lost'), '');
  const last = await run('finish', 'ci-results');
  assert.match(last.stdout, /^run twice, on another machine the second time: tests\/once\.test\.js \(over the 0\.1 min limit for a file\); tests\/long\.test\.js~2\/2 \(its machine was lost\)(; tests\/pair[12]\.test\.js \(its machine was lost\)){2}$/m, last.text);
  assert.deepEqual([last.code, failsOf(last).length, last.stdout.includes('FAIL fails once'), last.stdout.includes('FAIL sums')], [1, 4, true, false], last.text);

  rmSync(join(dir, 'ci-results/shard-0'), { recursive: true });
  annotations = [{ annotation_level: 'failure', title: 'FAIL', message: 'boom' }];
  lose('tests/bad.test.js', 'tests/badthenstuck.test.js');
  const gone = await run('finish', 'ci-results');
  assert.deepEqual([gone.code, failsOf(gone)], [1, ['FAIL 2 test files run by no shard: tests/bad.test.js, tests/badthenstuck.test.js', 'FAIL tidies badly (tests/cleanup.test.js:4)']], gone.text);
});

test('times are read from whole runs only: a folder that lacks a shard is refused and nothing is written', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'starwake-times-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const f of ['scripts', 'tests', 'whole', 'part']) mkdirSync(join(dir, f));
  for (const f of readdirSync(join(root, 'scripts')).filter((f) => /^(ci|test)-.*mjs$/.test(f))) cpSync(join(root, 'scripts', f), join(dir, 'scripts', f));
  writeFileSync(join(dir, 'tests/a.test.js'), '');
  for (let i = 1; i <= SHARDS; i++) for (const run of i === 3 ? ['whole'] : ['whole', 'part']) writeFileSync(join(dir, run, `shard-${i}.json`), JSON.stringify({ shard: i, files: i === 1 ? [{ file: 'tests/a.test.js', seconds: 7, took: [6], flown: 0 }] : [] }));
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  assert.equal(spawnSync(process.execPath, [join(dir, 'scripts/ci-suite.mjs'), 'shard', '3', '3'], { env }).status, 0);
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'ci-results/shard-3.json'), 'utf8')).files, [], 'a shard with nothing to run has results too');
  const times = (...dirs) => spawnSync(process.execPath, [join(dir, 'scripts/ci-suite.mjs'), 'times', ...dirs.map((d) => join(dir, d))], { encoding: 'utf8' }), written = join(dir, 'scripts/test-times.json');
  const r = times('whole', 'part');
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stderr, new RegExp(`part lacks shard 3 of ${SHARDS}`));
  assert.ok(!existsSync(written));
  assert.equal(times('whole').status, 0);
  assert.deepEqual(JSON.parse(readFileSync(written, 'utf8')), { 'tests/a.test.js': 7 });
});

test('each piece has a limit by its own usual time, and a file never timed has the run\'s', async (t) => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'starwake-suite-')));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const f of ['scripts', 'tests']) mkdirSync(join(dir, f));
  for (const f of readdirSync(join(root, 'scripts')).filter((f) => /^(ci|test)-.*mjs$/.test(f))) cpSync(join(root, 'scripts', f), join(dir, 'scripts', f));
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
  for (const [name, minutes] of [['quick', '3'], ['middling', '5'], ['long', '18'], ['new', '18']]) {
    writeFileSync(join(dir, `tests/${name}.test.js`), `import { test } from 'node:test';\nimport assert from 'node:assert/strict';\ntest('limit', () => assert.equal(process.env.STARWAKE_TEST_FILE_MINUTES, '${minutes}'));\n`);
  }
  writeFileSync(join(dir, 'scripts/test-times.json'), JSON.stringify({ 'tests/quick.test.js': 2, 'tests/middling.test.js': 30, 'tests/long.test.js': 200 }));
  const env = { ...process.env, STARWAKE_TEST_FILE_MINUTES: '18' };
  delete env.NODE_TEST_CONTEXT;
  const got = await new Promise((ok) => { execFile(process.execPath, [join(dir, 'scripts/ci-suite.mjs'), 'shard', '1', '1'], { cwd: dir, encoding: 'utf8', env }, (e, stdout) => ok({ code: e?.code ?? 0, stdout })); });
  assert.equal(got.code, 0, got.stdout);
});
