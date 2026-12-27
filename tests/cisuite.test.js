// scripts/ci-suite.mjs as GitHub runs it, a shard and then the last job, on a few small test files in a checkout of their own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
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
  file('within', "import { appendFileSync } from 'node:fs';\ntest('a run within it is stopped', () => appendFileSync(process.env.STARWAKE_LIMIT_NOTE, '{\"file\":\"/another.test.js\",\"killed\":true}\\n'));");
  file('parts', "for (let i = 0; i < 5; i++) test(`t${i}`, () => {});");
  for (let i = 0; i < 9; i++) file(`ok${i}`, "test('fine', () => {});");
  writeFileSync(join(dir, 'scripts/test-times.json'), JSON.stringify({ 'tests/long.test.js': { flown: 400 }, 'tests/parts.test.js': [[0, 9], [2, 9]], 'tests/once.test.js': 300, 'tests/cleanup.test.js': 300, 'tests/badthenstuck.test.js': 300, 'tests/bad.test.js': 250 }));
  const env = { ...process.env, STARWAKE_TEST_FILE_MINUTES: '0.1', GITHUB_STEP_SUMMARY: '', GITHUB_API_URL: `http://127.0.0.1:${hub.address().port}`, GITHUB_REPOSITORY: 'o/r', GITHUB_RUN_ID: '1', GITHUB_TOKEN: 'none' };
  delete env.NODE_TEST_CONTEXT;
  const run = (...args) => new Promise((ok) => { execFile(process.execPath, [join(dir, 'scripts/ci-suite.mjs'), ...args], { cwd: dir, encoding: 'utf8', env }, (e, stdout, stderr) => ok({ code: e?.code ?? 0, stdout, text: stdout + stderr })); });

  const one = await run('shard', '1', '1');
  assert.equal(one.code, 1);
  assert.deepEqual(one.stdout.match(/^::.*/gm).sort(), ['::error title=FAIL::badthenstuck.test.js killed: over the 0.1 minute limit for a file, or by the system (SIGKILL) (tests/badthenstuck.test.js)',
    '::error title=FAIL::boom (tests/bad.test.js:4)', '::error title=FAIL::fails once (tests/badthenstuck.test.js)', '::error title=FAIL::tidies badly (tests/cleanup.test.js:4)', '::warning title=STOPPED::tests/once.test.js: over the time limit'], one.text);

  const kept = join(dir, 'ci-results/shard-1.json'), all = JSON.parse(readFileSync(kept, 'utf8')).files, piece = (name) => all.find((f) => f.file === name);
  assert.deepEqual([piece('tests/parts.test.js#0-2').counts.pass, piece('tests/parts.test.js#2-').counts.pass], [2, 3], 'each test in one part alone');
  assert.deepEqual([1, 2].map((i) => piece(`tests/long.test.js~${i}/2`).runs.map((r) => r.run)), [[1, 9], [4, 16]], 'each run in one share alone, and no test asked');
  const lose = (...names) => writeFileSync(kept, JSON.stringify({ shard: 1, files: all.filter((f) => !names.includes(f.file)) }));
  const failsOf = (r) => r.stdout.match(/^FAIL .*/gm);
  lose('tests/long.test.js~2/2');
  const last = await run('finish', 'ci-results');
  assert.match(last.stdout, /^run twice, on another machine the second time: tests\/once\.test\.js \(over the time limit\); tests\/long\.test\.js~2\/2 \(its machine was lost\)$/m, last.text);
  assert.deepEqual([last.code, failsOf(last).length, last.stdout.includes('FAIL fails once'), last.stdout.includes('FAIL sums')], [1, 4, true, false], last.text);

  rmSync(join(dir, 'ci-results/shard-0'), { recursive: true });
  annotations = [{ annotation_level: 'failure', title: 'FAIL', message: 'boom' }];
  lose('tests/bad.test.js', 'tests/badthenstuck.test.js');
  const gone = await run('finish', 'ci-results');
  assert.deepEqual([gone.code, failsOf(gone)], [1, ['FAIL 2 test files run by no shard: tests/bad.test.js, tests/badthenstuck.test.js', 'FAIL tidies badly (tests/cleanup.test.js:4)']], gone.text);
});
