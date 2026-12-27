// The suite on a GitHub runner (.github/workflows/tests.yml). Not run by hand except for `times`.
//
//   node scripts/ci-suite.mjs shard <i> <n>   run the i-th of n shares of the test files, into ci-results/
//   node scripts/ci-suite.mjs finish <dir>    after the shards, with their results in <dir>: runs once more, here, what the
//                                             time limit stopped or a lost machine took with it (never what failed), asks
//                                             the long samples' tests of the runs the shards flew (tests/sample.js), and
//                                             prints the ten-line summary; fails unless every test file that runs
//                                             remotely, and every piece of a long one, was run and passed
//   node scripts/ci-suite.mjs times <dir>...  write scripts/test-times.json, which the split is made by, from the
//                                             results of one run or, steadier, of a few (`gh run download <run> -D <dir>`)
import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SLOTS, failuresOf, gather, pieceOf, pieces, repeats, sampled, split, standing, timesOf, where } from './ci-lib.mjs';
import { HEAP, parseEvents, said, summaryLines } from './test-queue-lib.mjs';

const scripts = dirname(fileURLToPath(import.meta.url));
const root = join(scripts, '..');
const script = (name) => pathToFileURL(join(scripts, name)).href;
const TIMES = join(scripts, 'test-times.json');
const times = () => (existsSync(TIMES) ? JSON.parse(readFileSync(TIMES, 'utf8')) : {});
const files = () => where(readdirSync(join(root, 'tests'))).remote;

const results = (dir) => readdirSync(dir, { recursive: true }).filter((f) => /^shard-\d+\.json$/.test(basename(f)))
  .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')));

/** `text` as the message of a GitHub annotation: shown on the run's page and, a failure's, by `npm run test:queue -- --remote`, as the job ends. */
const annotate = (kind, title, text) => console.log(`::${kind} title=${title}::${text.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')}`);

/**
 * One piece in its own process, timed: a test file, its part, or a share of its samples (flown, no test asked). `given`: the
 * runs of its samples, all flown already. The result is `stopped` if the time limit killed it and no test of it had failed.
 */
async function runPiece(piece, out, given = null) {
  const { file, part, share } = pieceOf(piece);
  const [events, flown, note, runs] = ['events', 'flown', 'note', 'runs'].map((x) => join(out, `${piece.replace(/\W/g, '_')}.${x}`));
  if (given) writeFileSync(runs, given.map((r) => `${JSON.stringify(r)}\n`).join(''));
  const env = { ...process.env, STARWAKE_FLOWN: flown, STARWAKE_LIMIT_NOTE: note, STARWAKE_TEST_PART: share ? '0-0' : part ?? '', STARWAKE_SHARE: share ?? '', STARWAKE_RUNS: given ? runs : '' };
  const started = Date.now();
  const chunks = [];
  const [code, signal] = await new Promise((ok, fail) => {
    const child = spawn(process.execPath, [HEAP, `--import=${script('test-limit.mjs')}`, ...(part || share ? [`--import=${script('test-part.mjs')}`] : []), ...(share ? [] : ['--test', '--test-reporter=spec', '--test-reporter-destination=stdout',
      `--test-reporter=${script('test-reporter.mjs')}`, `--test-reporter-destination=${events}`]), file], { cwd: root, env });
    for (const s of [child.stdout, child.stderr]) s.on('data', (d) => chunks.push(d));
    child.once('error', fail);
    child.once('close', (c, s) => ok([c ?? 1, s]));
  });
  const seconds = Math.round((Date.now() - started) / 100) / 10;
  const read = (path) => (existsSync(path) ? readFileSync(path, 'utf8') : ''), lines = (path) => read(path).split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const got = parseEvents(read(events)), all = lines(flown), noted = lines(note).filter((l) => l.file === join(root, file)); // (not of a run within its tests)
  const limit = noted.some((l) => l.killed), failed = noted.filter((l) => l.failed).map((l) => l.failed);
  for (const path of [events, flown, note, runs]) rmSync(path, { force: true });
  got.failures = got.failures.map((f) => ({ ...f, file: f.file ? relative(root, f.file) : file }));
  if (limit) got.failures.push(...failed.filter((name) => !got.failures.some((f) => f.name === name)).map((name) => ({ name, file }))); // the kill took its own word of them
  if (code !== 0 && !got.failures.length) got.failures.push({ name: `${basename(file)}${piece.slice(file.length)} ${limit ? 'killed: over the time limit' : signal ? `ended by ${signal}` : `exited ${code}`} with no failing test reported`, file });
  const text = `\n=== ${piece}: ${seconds} s, exit ${code} ===\n${Buffer.concat(chunks)}`;
  console.log(got.failures.length ? text : `${piece}: ${seconds} s, ${share ? `${all.length} flown` : `${got.counts.pass} pass`}`);
  const stopped = limit && got.failures.length > 0 && got.failures.every((f) => f.name.startsWith(basename(file))); // the kill is named for the file
  return { result: { file: piece, seconds, ...got, flown: all.reduce((sum, r) => sum + r.seconds, 0), ...(share && { runs: all }), ...(stopped && { stopped }) }, text };
}

/** Runs the pieces of `list`, `slots` at a time, into shard `i`'s results in `out` after `done`; `more` goes over each result. */
async function runAll(list, { i, out, slots = SLOTS, done = [], given = () => null, more = {} }) {
  mkdirSync(out, { recursive: true });
  let next = 0;
  await Promise.all(Array.from({ length: slots }, async () => {
    while (next < list.length) {
      const piece = list[next++], { result, text } = await runPiece(piece, out, given(piece));
      const last = { ...result, ...more };
      done.push(last);
      appendFileSync(join(out, `shard-${i}.log`), text);
      writeFileSync(join(out, `shard-${i}.json`), JSON.stringify({ shard: i, files: done })); // kept if the job is cut off
      if (last.stopped) annotate('warning', 'STOPPED', `${piece}: over the time limit`);
      else for (const f of last.failures) annotate('error', 'FAIL', said(f));
    }
  }));
  return done;
}

async function shard(i, n) {
  const done = await runAll(split(files(), times(), n)[i - 1], { i, out: join(root, 'ci-results') });
  if (done.some((r) => r.failures.length && !r.stopped)) process.exitCode = 1;
}

/** The pieces of the shards whose jobs name a failed test (see `annotate`), by GitHub's own word, as their results may not have come. */
async function failedShards() {
  const { GITHUB_API_URL, GITHUB_REPOSITORY, GITHUB_RUN_ID, GITHUB_TOKEN } = process.env;
  const api = async (path) => {
    for (let tries = 1; ; tries++) {
      try {
        const got = await fetch(`${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}/${path}`, { headers: { authorization: `Bearer ${GITHUB_TOKEN}` } });
        if (!got.ok) throw new Error(`${path}: ${got.status}`);
        return await got.json();
      } catch (e) {
        if (tries === 5) throw e;
        await new Promise((ok) => setTimeout(ok, tries * 2000));
      }
    }
  };
  const shares = split(files(), times()), failed = [];
  for (const { id, name } of (await api(`actions/runs/${GITHUB_RUN_ID}/jobs?per_page=100`)).jobs) {
    const [, i] = /^shard (\d+)$/.exec(name) ?? [];
    if (i && failuresOf(await api(`check-runs/${id}/annotations?per_page=100`)).length) failed.push(...(shares[i - 1] ?? []));
  }
  return failed;
}

/** See the top; what it runs goes into `dir` as shard 0's results. */
async function finish(dir) {
  mkdirSync(dir, { recursive: true });
  const expected = pieces(files(), times()), last = sampled(files(), times());
  let { stopped, lost } = repeats(expected, results(dir));
  if (lost.length) ({ lost } = repeats(expected, results(dir), await failedShards()));
  const into = { i: 0, out: join(dir, 'shard-0') };
  const done = await runAll(stopped, { ...into, slots: 1, more: { again: 'over the time limit', stopped: false } });
  await runAll(lost, { ...into, done, more: { again: 'its machine was lost', stopped: false } });
  const runs = standing(results(dir)).filter((r) => r.runs);
  await runAll(last, { ...into, done, given: (file) => runs.filter((r) => pieceOf(r.file).file === file).flatMap((r) => r.runs) });
  const { counts, failures, twice } = gather([...expected, ...last], results(dir));
  const code = failures.length ? 1 : 0;
  const lines = summaryLines({ commit: process.env.GITHUB_SHA ?? 'here', counts, failures, twice, log: 'in each shard job and its artifact', code });
  console.log(lines.join('\n'));
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\`\`\`\n${lines.join('\n')}\n\`\`\`\n`);
  process.exitCode = code;
}

const [mode, a, b, ...more] = process.argv.slice(2);
if (mode === 'shard' && Number(a) >= 1 && Number(a) <= Number(b)) await shard(Number(a), Number(b));
else if (mode === 'finish' && a) await finish(resolve(a));
else if (mode === 'times' && a) {
  const run = timesOf([a, b, ...more].filter(Boolean).map(results));
  const known = files(), all = { ...times(), ...run };
  writeFileSync(TIMES, `${JSON.stringify(Object.fromEntries(known.filter((f) => f in all).map((f) => [f, all[f]]))).replace(/,"/g, ',\n"')}\n`);
  console.log(`${Object.keys(run).length} times read, ${known.length} test files in ${pieces(known, all).length} pieces`);
} else {
  console.error('usage: node scripts/ci-suite.mjs shard <i> <n> | finish <dir> | times <dir>...');
  process.exit(2);
}
