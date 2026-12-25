// The suite on a GitHub runner (.github/workflows/tests.yml). Not run by hand except for `times`.
//
//   node scripts/ci-suite.mjs shard <i> <n>   run the i-th of n shares of the test files, into ci-results/
//   node scripts/ci-suite.mjs gather <dir>    the shards' results as the ten-line summary; fails unless every test
//                                             file that runs remotely, and every part of a long one, was run and passed
//   node scripts/ci-suite.mjs times <dir>...  write scripts/test-times.json, which the split is made by, from the
//                                             results of one run or, steadier, of a few (`gh run download <run> -D <dir>`)
import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SLOTS, gather, pieceOf, pieces, split, timesOf, where } from './ci-lib.mjs';
import { HEAP, parseEvents, summaryLines } from './test-queue-lib.mjs';

const scripts = dirname(fileURLToPath(import.meta.url));
const root = join(scripts, '..');
const script = (name) => pathToFileURL(join(scripts, name)).href;
const TIMES = join(scripts, 'test-times.json');
const times = () => (existsSync(TIMES) ? JSON.parse(readFileSync(TIMES, 'utf8')) : {});
const files = () => where(readdirSync(join(root, 'tests'))).remote;

const results = (dir) => readdirSync(dir, { recursive: true }).filter((f) => /^shard-\d+\.json$/.test(basename(f)))
  .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')));

/** One piece, a test file or its part, in its own `node --test`, timed. */
async function runPiece(piece, out) {
  const { file, part } = pieceOf(piece);
  const events = join(out, `${piece.replace(/\W/g, '_')}.events`);
  const started = Date.now();
  const chunks = [];
  const code = await new Promise((ok, fail) => {
    const child = spawn(process.execPath, [HEAP, `--import=${script('test-limit.mjs')}`, ...(part ? [`--import=${script('test-part.mjs')}`] : []), '--test', '--test-reporter=spec', '--test-reporter-destination=stdout',
      `--test-reporter=${script('test-reporter.mjs')}`, `--test-reporter-destination=${events}`, file],
      { cwd: root, env: { ...process.env, STARWAKE_TEST_PART: part ?? '' } });
    for (const s of [child.stdout, child.stderr]) s.on('data', (d) => chunks.push(d));
    child.once('error', fail);
    child.once('close', (c) => ok(c ?? 1));
  });
  const seconds = Math.round((Date.now() - started) / 100) / 10;
  const got = parseEvents(existsSync(events) ? readFileSync(events, 'utf8') : '');
  rmSync(events, { force: true });
  got.failures = got.failures.map((f) => ({ ...f, file: f.file ? relative(root, f.file) : file }));
  if (code !== 0 && !got.failures.length) got.failures.push({ name: `node --test exited ${code} with no failing test reported`, file });
  const text = `\n=== ${piece}: ${seconds} s, exit ${code} ===\n${Buffer.concat(chunks)}`;
  console.log(got.failures.length ? text : `${piece}: ${seconds} s, ${got.counts.pass} pass`);
  return { result: { file: piece, seconds, ...got }, text };
}

async function shard(i, n) {
  const list = split(files(), times(), n)[i - 1];
  const out = join(root, 'ci-results');
  mkdirSync(out, { recursive: true });
  const done = [];
  const log = join(out, `shard-${i}.log`);
  let next = 0;
  await Promise.all(Array.from({ length: SLOTS }, async () => {
    while (next < list.length) {
      const { result, text } = await runPiece(list[next++], out);
      done.push(result);
      appendFileSync(log, text);
      writeFileSync(join(out, `shard-${i}.json`), JSON.stringify({ shard: i, files: done })); // kept if the job is cut off
    }
  }));
  if (done.some((r) => r.failures.length)) process.exitCode = 1;
}

const [mode, a, b, ...more] = process.argv.slice(2);
if (mode === 'shard' && Number(a) >= 1 && Number(a) <= Number(b)) await shard(Number(a), Number(b));
else if (mode === 'gather' && a) {
  const { counts, failures } = gather(pieces(files(), times()), existsSync(a) ? results(a) : []);
  const code = failures.length ? 1 : 0;
  const lines = summaryLines({ commit: process.env.GITHUB_SHA ?? 'here', counts, failures, log: 'in each shard job and its artifact', code });
  console.log(lines.join('\n'));
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\`\`\`\n${lines.join('\n')}\n\`\`\`\n`);
  process.exitCode = code;
} else if (mode === 'times' && a) {
  const run = timesOf([a, b, ...more].filter(Boolean).map(results));
  const known = files(), all = { ...times(), ...run }, kept = known.flatMap((f) => [f, ...pieces([f], all)]).filter((f, i, l) => f in all && l.indexOf(f) === i);
  writeFileSync(TIMES, `${JSON.stringify(Object.fromEntries(kept.map((f) => [f, all[f]])), null, 0).replace(/,"/g, ',\n"')}\n`);
  console.log(`${Object.keys(run).length} times read, ${known.length} test files in ${pieces(known, all).length} pieces`);
} else {
  console.error('usage: node scripts/ci-suite.mjs shard <i> <n> | gather <dir> | times <dir>...');
  process.exit(2);
}
