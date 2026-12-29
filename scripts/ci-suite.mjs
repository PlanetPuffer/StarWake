// The suite on a GitHub runner (.github/workflows/tests.yml). Not run by hand except for `times`.
//
//   node scripts/ci-suite.mjs shard <i> <n>   run the i-th of n shares of the test files, into ci-results/
//   node scripts/ci-suite.mjs finish <dir>    after the shards, with their results in <dir>: runs once more, here, what the
//                                             time limit stopped or a lost machine took with it (never what failed), asks
//                                             the long samples' tests of the runs the shards flew (tests/sample.js), and
//                                             prints the ten-line summary; fails unless every test file that runs
//                                             remotely, and every piece of a long one, was run and passed
//   node scripts/ci-suite.mjs times <dir>...  write scripts/test-times.json, which the split is made by, and
//                                             scripts/test-runs.json, the runs each sampled file asked then, from the
//                                             results of one run or, steadier, of a few (`gh run download <run> -D <dir>`), a folder a
//                                             run: one that lacks a shard is refused
// Each piece has a time limit by its own usual time (limitsOf, scripts/ci-lib.mjs), and a file whose samples ask more or
// fewer runs than when it was timed is shared out by what it asks now.
import { execFile, spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SHARDS, SLOTS, failuresOf, gather, grownOf, lacking, limitsOf, pieceOf, pieces, repeats, runsOf, runsWhole, sampled, secondsOf, split, standing, timesOf, where } from './ci-lib.mjs';
import { HEAP, fileMinutes, parseEvents, said, summaryLines } from './test-queue-lib.mjs';

const scripts = dirname(fileURLToPath(import.meta.url));
const root = join(scripts, '..');
const script = (name) => pathToFileURL(join(scripts, name)).href;
const TIMES = join(scripts, 'test-times.json');
const RUNS = join(scripts, 'test-runs.json');
const json = (path) => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {});
const times = () => json(TIMES);
const files = () => where(readdirSync(join(root, 'tests'))).remote;

const results = (dir) => readdirSync(dir, { recursive: true }).filter((f) => /^shard-\d+\.json$/.test(basename(f)))
  .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')));

/** The runs each of `list`'s files asks of its samples now: each is loaded with no test run and no run flown, a few at a time. */
async function asked(list) {
  const out = join(root, 'ci-results'), now = {}, left = [...list];
  mkdirSync(out, { recursive: true });
  await Promise.all(Array.from({ length: SLOTS }, async () => {
    for (let file; (file = left.shift());) {
      const count = join(out, `${file.replace(/\W/g, '_')}.count`);
      rmSync(count, { force: true });
      const env = { ...process.env, STARWAKE_COUNT: count, STARWAKE_SHARE: '0/1', STARWAKE_TEST_PART: '0-0', STARWAKE_RUNS: '', STARWAKE_FLOWN: '' };
      delete env.NODE_TEST_CONTEXT;
      const ok = await new Promise((done) => execFile(process.execPath, [HEAP, `--import=${script('test-part.mjs')}`, file], { cwd: root, env, timeout: 60000 }, (e) => done(!e)));
      if (ok) now[file] = counted(count); // one that cannot load is shared as it was timed, and fails in its shard by name
      rmSync(count, { force: true });
    }
  }));
  return now;
}
const counted = (path) => (existsSync(path) ? readFileSync(path, 'utf8').split('\n').reduce((sum, n) => sum + Number(n), 0) : 0);

/** What the split and the limits are made by: the test files, their times and how much their samples have grown since. */
async function plan() {
  const list = files(), then = json(RUNS), known = times();
  return { list, known, grown: grownOf(await asked(list.filter((f) => then[f] || !(f in known) && !runsWhole(readFileSync(join(root, f), 'utf8')))), then, known) };
}

/** `text` as the message of a GitHub annotation: shown on the run's page and, a failure's, by `npm run test:queue -- --remote`, as the job ends. */
const annotate = (kind, title, text) => console.log(`::${kind} title=${title}::${text.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')}`);

/**
 * One piece in its own process, timed: a test file, its part, or a share of its samples (flown, no test asked). `given`: the
 * runs of its samples, all flown already. The result is `stopped` if the time limit killed it and no test of it had failed.
 */
async function runPiece(piece, out, limitOf, given = null) {
  const { file, part, share } = pieceOf(piece), most = limitOf(piece);
  const [events, flown, note, runs, count] = ['events', 'flown', 'note', 'runs', 'count'].map((x) => join(out, `${piece.replace(/\W/g, '_')}.${x}`));
  if (given) writeFileSync(runs, given.map((r) => `${JSON.stringify(r)}\n`).join(''));
  const env = { ...process.env, STARWAKE_FLOWN: flown, STARWAKE_LIMIT_NOTE: note, STARWAKE_TEST_PART: share ? '0-0' : part ?? '', STARWAKE_SHARE: share ?? '', STARWAKE_RUNS: given ? runs : '', STARWAKE_COUNT: count, STARWAKE_TEST_FILE_MINUTES: String(most.seconds / 60) };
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
  const declared = counted(count);
  for (const path of [events, flown, note, runs, count]) rmSync(path, { force: true });
  got.failures = got.failures.map((f) => ({ ...f, file: f.file ? relative(root, f.file) : file }));
  if (limit) got.failures.push(...failed.filter((name) => !got.failures.some((f) => f.name === name)).map((name) => ({ name, file }))); // the kill took its own word of them
  if (code !== 0 && !got.failures.length) got.failures.push({ name: `${basename(file)}${piece.slice(file.length)} ${limit ? `killed: ${most.says}` : signal ? `ended by ${signal}` : `exited ${code}`} with no failing test reported`, file });
  const text = `\n=== ${piece}: ${seconds} s, exit ${code} ===\n${Buffer.concat(chunks)}`;
  console.log(got.failures.length ? text : `${piece}: ${seconds} s, ${share ? `${all.length} flown` : `${got.counts.pass} pass`}`);
  const stopped = limit && got.failures.length > 0 && got.failures.every((f) => f.name.startsWith(basename(file))); // the kill is named for the file
  return { result: { file: piece, seconds, ...got, flown: all.reduce((sum, r) => sum + r.seconds, 0), ...(declared && { declared }), ...(share && { runs: all }), ...(stopped && { stopped: most.says }) }, text };
}

/** Runs the pieces of `list`, `slots` at a time, into shard `i`'s results in `out` after `done`, with `grown`, which they were split by; `more` goes over each result. */
async function runAll(list, { i, out, limitOf, grown, slots = SLOTS, done = [], given = () => null, more = () => null }) {
  mkdirSync(out, { recursive: true });
  const keep = () => writeFileSync(join(out, `shard-${i}.json`), JSON.stringify({ shard: i, grown, files: done }));
  if (!list.length) keep(); // a shard with nothing to run has results too
  let next = 0;
  await Promise.all(Array.from({ length: slots }, async () => {
    while (next < list.length) {
      const piece = list[next++], { result, text } = await runPiece(piece, out, limitOf, given(piece));
      const last = { ...result, ...more(piece) };
      done.push(last);
      appendFileSync(join(out, `shard-${i}.log`), text);
      keep(); // kept if the job is cut off
      if (last.stopped) annotate('warning', 'STOPPED', `${piece}: ${last.stopped}`);
      else for (const f of last.failures) annotate('error', 'FAIL', said(f));
    }
  }));
  return done;
}

const limits = ({ list, known, grown }) => limitsOf(list, known, grown, fileMinutes() * 60);

async function shard(i, n) {
  const p = await plan();
  const done = await runAll(split(p.list, p.known, n, SLOTS, p.grown)[i - 1], { i, out: join(root, 'ci-results'), limitOf: limits(p), grown: p.grown });
  if (done.some((r) => r.failures.length && !r.stopped)) process.exitCode = 1;
}

/** The pieces of the shards whose jobs name a failed test (see `annotate`), by GitHub's own word, as their results may not have come. */
async function failedShards({ list, known, grown }) {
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
  const shares = split(list, known, SHARDS, SLOTS, grown), failed = [];
  for (const { id, name } of (await api(`actions/runs/${GITHUB_RUN_ID}/jobs?per_page=100`)).jobs) {
    const [, i] = /^shard (\d+)$/.exec(name) ?? [];
    if (i && failuresOf(await api(`check-runs/${id}/annotations?per_page=100`)).length) failed.push(...(shares[i - 1] ?? []));
  }
  return failed;
}

/** See the top; what it runs goes into `dir` as shard 0's results. */
async function finish(dir) {
  mkdirSync(dir, { recursive: true });
  const p = await plan(), expected = pieces(p.list, p.known, p.grown), last = sampled(p.list, p.known, p.grown);
  const took = secondsOf(p.list, p.known, p.grown);
  let { stopped, lost } = repeats(expected, results(dir), [], took);
  if (lost.length) ({ lost } = repeats(expected, results(dir), await failedShards(p), took));
  const into = { i: 0, out: join(dir, 'shard-0'), limitOf: limits(p), grown: p.grown };
  const why = new Map(standing(results(dir)).filter((r) => r.stopped).map((r) => [r.file, r.stopped]));
  // What a limit stopped goes alone, as it may have been short of the machine; what a lost machine took goes side by side.
  const done = await runAll(stopped, { ...into, slots: 1, more: (piece) => ({ again: why.get(piece), stopped: false }) });
  await runAll(lost, { ...into, done, more: () => ({ again: 'its machine was lost', stopped: false }) });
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
  const dirs = [a, b, ...more].filter(Boolean), runs = dirs.map(results);
  for (const [i, shards] of runs.entries()) {
    const none = lacking(shards);
    if (none.length) {
      console.error(`${dirs[i]} lacks shard ${none.join(', ')} of ${SHARDS}: give the folder of a whole run (gh run download <run> -D <dir>). Nothing was written`);
      process.exit(1);
    }
  }
  const run = timesOf(runs);
  const known = files(), all = { ...times(), ...run };
  const keep = (of) => `${JSON.stringify(Object.fromEntries(known.filter((f) => f in of).map((f) => [f, of[f]]))).replace(/,"/g, ',\n"')}\n`;
  writeFileSync(TIMES, keep(all));
  writeFileSync(RUNS, keep({ ...json(RUNS), ...runsOf(runs) }));
  console.log(`${Object.keys(run).length} times read, ${known.length} test files in ${pieces(known, all).length} pieces`);
} else {
  console.error('usage: node scripts/ci-suite.mjs shard <i> <n> | finish <dir> | times <dir>...');
  process.exit(2);
}
