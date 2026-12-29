// `npm run test:queue`: the full suite as package.json's `test` runs it, one at a time across every worktree of this
// repository on this machine, first come first served, so timing tests are not failed by another run's load.
//
//   npm run test:queue                                 wait for the turn, then run everything
//   npm run test:queue -- --files tests/a.test.js ...  only those files, at once, no waiting
//   npm run test:queue -- --wait --files ...           only those files, but in the queue
//   npm run t -- <file or pattern> ... [node --test options]   (--t) those files, at once; every failure in full
//   npm run test:quick                                 (--quick) the files that take about three seconds here, the new ones,
//                                                      and ALWAYS (test-queue-lib.mjs), never timing tests or bands: what a small slip
//                                                      breaks, before a landing does. Four at once, one such run at a
//                                                      time, in a queue of its own (a landing's waits for none); first
//                                                      checks that the game loads. A new one still running after 30 s is stopped and named, no failure
//   npm run test:queue -- --remote [--fresh]           the suite on GitHub for the pushed head (the run there is, or one
//                                                      started now; --fresh: a new one), and while it runs only the files
//                                                      that stay local (timing tests) here, in the queue
//
// Stdout is at most ten lines: commit, counts, each failing test, the log's path (the whole output of the run) and the
// exit code. A failing timing test (*perf.test.js) is rerun once alone and said to be flaky if it then passes. What it
// waits for goes to stderr. After the failures, a line for each timing figure within 5% of its limit, passed or not
// (nearLines), however many lines that makes. Ctrl+C or a kill gives the turn up; a turn held by a process that is gone is taken over.
// It runs the suite of the checkout it is called in, which need not be the one this script is in. A test process gets an
// 8 GB heap; a file that runs out of it, or runs past STARWAKE_TEST_FILE_MINUTES (default 30), fails by name.
// Every test file takes a slot of the machine's pool before it runs (test-slots.mjs), and timing tests have it to
// themselves. The queue, the pool and the logs are in git's common directory (STARWAKE_QUEUE_DIR overrides it);
// STARWAKE_TEST_CONCURRENCY sets how many files one run starts at once (default: four fewer than the cores; `t`: as
// many as the pool).
import { execFileSync, spawn } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, readdirSync, rmSync, statSync, writeSync } from 'node:fs';
import { availableParallelism, tmpdir, uptime } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gatherSuite, where } from './ci-lib.mjs';
import { github } from './github.mjs';
import { HEAP, SLOW_SECONDS, UNTIMED_SECONDS, enqueue, fileMinutes, finish, fullLines, isPerf, lengthOf, nearLines, parseEvents, partition, picked, pidAlive, quickFiles, said, setChild, summaryLines, ticketsAhead, untimed } from './test-queue-lib.mjs';
import { acquire, isLanding, poolEnv, runsAlone, sharedDir, waitLine, watchWait } from './test-slots.mjs';

const scripts = dirname(fileURLToPath(import.meta.url));
const script = (name) => pathToFileURL(join(scripts, name)).href;
const root = resolve(execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim());
const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim();
const POLL_MS = 3000;
const KEPT_LOGS = 30;

const args = process.argv.slice(2);
const one = args[0] === '--t';
if (one) args.shift();
const quick = args.length === 1 && args[0] === '--quick';
if (quick) args.shift();
const remote = args[0] === '--remote';
const fresh = remote && args[1] === '--fresh';
if (remote) args.splice(0, fresh ? 2 : 1);
const wait = quick || args[0] === '--wait';
if (args[0] === '--wait') args.shift();
let named = null;
let onTrust = []; // the quick run's files of no known time
if (quick) {
  const timed = join(root, 'scripts/test-times.json'), times = existsSync(timed) ? JSON.parse(readFileSync(timed, 'utf8')) : {};
  const files = quickFiles(readdirSync(join(root, 'tests')), times);
  named = files.map((f) => join(root, f));
  onTrust = untimed(files, times).map((f) => join(root, f));
}
if (args[0] === '--files') named = args.slice(1).map((f) => resolve(process.cwd(), f));
let options = []; // for node --test
if (one) {
  try {
    const got = picked(args, readdirSync(join(root, 'tests')), (f) => existsSync(resolve(f)) && statSync(resolve(f)).isFile());
    options = got.options;
    named = got.files.map((f) => (existsSync(resolve(f)) ? resolve(f) : join(root, f)));
  } catch (e) {
    console.error(`t: ${e.message}\nusage: npm run t -- <test file or pattern> ... [node --test options]`);
    process.exit(2);
  }
  const times = JSON.parse(readFileSync(join(root, 'scripts/test-times.json'), 'utf8'));
  const long = named.map((f) => relative(root, f)).filter((f) => f in times && lengthOf(times[f]) > SLOW_SECONDS);
  if (long.length) console.error(`t: slow here (${long.map((f) => `${f} about ${Math.round(lengthOf(times[f]) / 60)} min`).join(', ')}). GitHub runs them for a pushed branch: npm run remote -- testfiles --branch <branch> -- ${long.join(' ')}`);
} else if ((args.length && !named) || named?.length === 0 || named?.some((f) => !existsSync(f)) || (remote && (wait || named))) {
  console.error('usage: npm run test:queue [-- [--wait] --files <test file> ... | --remote [--fresh] | --quick]   (the files must exist)');
  process.exit(2);
}

const queues = sharedDir(root);
const queue = quick ? join(queues, 'quick') : queues; // its own turns: it never waits behind a full run
const branch = git('rev-parse', '--abbrev-ref', 'HEAD');
const pool = JSON.parse(poolEnv(root, branch));
const commit = () => `${git('rev-parse', '--short', 'HEAD')} on ${branch}${git('status', '--porcelain') ? ' with uncommitted changes' : ''}`;

let ticket = null;
let child = null;
let stopped = null;
const release = () => {
  if (ticket !== null) finish(queue, ticket);
};
process.on('exit', release);
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(sig, () => {
    if (stopped) return;
    stopped = sig;
    console.error(`test:queue stopped by ${sig}`);
    if (!child) process.exit(130);
    child.once('exit', () => process.exit(130)); // the turn is given up once the run is over, not before
    child.kill('SIGTERM'); // the signal node --test stops its own processes for
  });
}

/** The suite on GitHub for the pushed head, started: `{ at, done }`, `at` what it tests, `done` its results in the end (`{ counts, failures, twice, note, text }`). */
async function onGitHub() {
  const say = (line) => console.error(`test:queue ${line}`);
  if (git('status', '--porcelain')) throw new Error('uncommitted changes: GitHub tests what is pushed');
  const hub = github(root);
  const sha = hub.pushed(branch);
  if (git('rev-parse', 'HEAD') !== sha) throw new Error(`origin/${branch} is at ${sha.slice(0, 7)}, not your HEAD: push first`);
  const at = commit();
  const run = await hub.startSuite(branch, sha, { fresh, say });
  if (!run) throw new Error('the GitHub run did not appear: see the Actions tab');
  return { at, done: results(hub, run, say) };
}

/** A suite run's results, waited for. */
async function results(hub, started, say) {
  const run = await hub.waitSuite(started, say);
  const dir = mkdtempSync(join(tmpdir(), 'starwake-remote-'));
  try {
    const found = hub.download(run, dir) ? readdirSync(dir, { recursive: true }) : [];
    const read = (ext) => found.filter((f) => new RegExp(`shard-\\d+\\.${ext}$`).test(f)).map((f) => readFileSync(join(dir, f), 'utf8'));
    const files = where(readdirSync(join(root, 'tests'))).remote, times = JSON.parse(readFileSync(join(root, 'scripts/test-times.json'), 'utf8'));
    const got = gatherSuite(files, times, read('json').map((t) => JSON.parse(t)));
    if (!got.failures.length) got.failures.push(...run.failed.map((name) => ({ name }))); // named by a shard whose results were then lost
    if (run.conclusion !== 'success' && !got.failures.length) got.failures.push({ name: `the GitHub run ended ${run.conclusion}` });
    if (got.failures.length) say(['GitHub has failed; only the timing tests here may still be running', ...got.failures.map((f) => `FAIL ${said(f)}`)].join('\n'));
    return { ...got, note: `GitHub run ${run.id} ${run.conclusion}`, text: `${run.html_url}\n${read('log').join('')}` };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Why the game's own modules do not load, or null: a clean merge can declare a name twice, and then everything fails. */
async function unloadable() {
  const { build } = await import('esbuild');
  try {
    await build({ entryPoints: ['src/main.js'], absWorkingDir: root, bundle: true, format: 'esm', write: false, target: 'es2022', external: ['three', 'three/addons/*'], logLevel: 'silent' });
    return null;
  } catch (e) {
    const [first] = e.errors ?? [];
    if (!first) throw e;
    return `${first.text}${first.location ? ` (${first.location.file}:${first.location.line})` : ''}`;
  }
}

if (quick) {
  const why = await unloadable();
  if (why) {
    console.log(`commit ${commit()}\nthe game does not load, so every test file would fail for this: ${why}\nexit 1`);
    process.exit(1);
  }
}

const giveUp = (e) => {
  console.error(`test:queue ${e.message}`);
  process.exit(1);
};
const there = remote ? await onGitHub().catch(giveUp) : null;
const far = there?.done.catch((e) => ({ error: e })); // read once the files here have been run, which is meanwhile

if (!named || (wait && !(quick && isLanding(branch)))) {
  ticket = enqueue(queue, { pid: process.pid, branch, worktree: root });
  const env = { pidAlive, bootedAt: Date.now() - uptime() * 1000 - 60000 };
  let said = '';
  for (let ahead = ticketsAhead(queue, ticket, env); ahead.length; ahead = ticketsAhead(queue, ticket, env)) {
    const [now] = ahead;
    const line = `test:queue waiting: ${ahead.length} ahead; running now ${now.branch} (pid ${now.pid}${now.child ? `, tests ${now.child}` : ''}, ${now.worktree}, joined ${new Date(now.at).toLocaleTimeString()})`;
    if (line !== said) console.error((said = line));
    await new Promise((ok) => setTimeout(ok, POLL_MS));
  }
}

const logs = join(queue, 'logs');
mkdirSync(logs, { recursive: true });
for (const old of readdirSync(logs).filter((f) => f.endsWith('.log')).sort().slice(0, -KEPT_LOGS)) rmSync(join(logs, old), { force: true });
const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15);
const log = join(logs, `${stamp}-${branch.replace(/[^\w.-]/g, '_')}-${process.pid}.log`);
const fd = openSync(log, 'a');
const at = there?.at ?? commit();
const asked = Number(process.env.STARWAKE_TEST_CONCURRENCY) || Math.max(2, availableParallelism() - 4);
const concurrency = quick ? Math.min(4, asked) : asked;
console.error(`test:queue running ${at}; log ${log}`);

const sayWait = (line) => console.error(`test:queue ${line}`);

/** One `node --test` run of `files`, `n` at a time, into the log; resolves with its parsed results. */
async function run(title, files, n, since) {
  writeSync(fd, `\n=== ${title}: ${files.length} files, ${n} at a time ===\n`);
  const events = `${log}.events`;
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT; // set when this runs inside a test, and would swallow the output
  const note = `${log}.slow`;
  delete env.STARWAKE_UNTIMED;
  if (onTrust.length) env.STARWAKE_UNTIMED = JSON.stringify({ files: onTrust, seconds: Number(process.env.STARWAKE_UNTIMED_SECONDS) || UNTIMED_SECONDS, note });
  env.STARWAKE_POOL = JSON.stringify({ ...pool, since });
  // A timing file on its own: the pool is taken here, so that its wait is said and is no part of the runner's time.
  let release = null;
  if (files.length === 1 && runsAlone(files[0]) && env.STARWAKE_IN_SLOT !== pool.dir) {
    let line = '';
    release = await acquire(pool, { what: title, branch, landing: pool.landing, runner: process.pid, alone: true },
      { since, onWait: (all) => (line !== (line = waitLine(all, pool.size)) ? sayWait(line) : null) });
    env.STARWAKE_IN_SLOT = pool.dir;
  }
  const code = await new Promise((ok, fail) => {
    // While files of this run wait for a slot the runner is not hung, however long they wait.
    const unwatch = watchWait(pool, process.pid, sayWait, { look: (mine) => mine.some((r) => !r.held) && hung.refresh() });
    child = spawn(process.execPath, [HEAP, `--import=${script('test-limit.mjs')}`, '--test', `--test-concurrency=${n}`,
      '--test-reporter=spec', '--test-reporter-destination=stdout',
      `--test-reporter=${script('test-reporter.mjs')}`, `--test-reporter-destination=${events}`, ...options, ...files], { cwd: root, env, stdio: ['ignore', fd, fd] });
    release?.child(child.pid);
    // The files have their own limit; this is for a runner that hangs itself (a pipe held open by a stray process).
    const hung = setTimeout(() => child.kill('SIGKILL'), 3 * fileMinutes() * 60000);
    child.once('error', fail);
    child.once('exit', (c) => {
      clearTimeout(hung);
      unwatch();
      ok(c ?? 1);
    });
    if (ticket !== null) setChild(queue, ticket, child.pid);
  });
  child = null;
  release?.();
  const result = parseEvents(existsSync(events) ? readFileSync(events, 'utf8') : '');
  rmSync(events, { force: true });
  const stopped = existsSync(note) ? readFileSync(note, 'utf8').split('\n').filter(Boolean) : [];
  rmSync(note, { force: true });
  const summed = result.counts.tests > 0; // the runner got to its end
  // Such a file is counted by node --test as one failed test of its name: neither is so.
  const kept = result.failures.filter((f) => !(stopped.includes(f.file) && f.name.startsWith(`${basename(f.file)} `)));
  result.counts.tests -= result.failures.length - kept.length;
  result.counts.fail -= result.failures.length - kept.length;
  result.failures = kept;
  slow.push(...stopped.map((f) => relative(root, f)));
  readings.push(...result.held.map((h) => ({ ...h, file: h.file && relative(root, h.file) })));
  result.failures = result.failures.map((f) => ({ ...f, file: f.file && relative(root, f.file) }));
  if (code !== 0 && !result.failures.length && !(stopped.length && summed)) result.failures.push({ name: `the ${title} run exited ${code} with no failing test reported` });
  return result;
}

const counts = { tests: 0, pass: 0, fail: 0, cancelled: 0, skipped: 0 };
const failures = [];
const flaky = [];
const slow = [];
const readings = []; // of the timing tests' figures and limits
let twice = [];
/** Run a part; its failing timing tests get one more run, their file alone. True when nothing is left failing. */
async function part(title, files, n) {
  if (!files.length) return true; // node --test with no file would go looking for some
  // Timing files go one run each: the pool is free between them, for a landing.
  // (`since`: each then waits as long as the part has; for any other file the pool is first come first served.)
  const timing = n === 1 && files.every(runsAlone), since = timing ? Date.now() : undefined, r = { failures: [] };
  for (const some of timing ? files.map((f) => [f]) : [files]) {
    const got = await run(some.length === files.length ? title : `${title} ${some[0]}`, some, n, since);
    for (const k of Object.keys(counts)) counts[k] += got.counts[k];
    r.failures.push(...got.failures);
  }
  const again = new Map();
  for (const file of new Set(r.failures.filter((f) => f.file && isPerf(f.file)).map((f) => f.file))) {
    again.set(file, await run(`${file} again, alone`, [file], 1));
  }
  const left = [];
  for (const f of r.failures) (again.get(f.file)?.failures.length === 0 ? flaky : left).push(f);
  for (const f of left) console.error(`test:queue FAIL ${said(f)}`); // at once
  failures.push(...left);
  return left.length === 0;
}

let note;
if (there) {
  const { main, perf } = partition(where(readdirSync(join(root, 'tests'))).local); // perf.test.js goes with the rest
  const here = commit(), whole = await part('local only', main, concurrency) && (await part('timing', perf, 1), true);
  const moved = [here, commit()].find((c) => c !== at);
  release(); // the turn is another's while GitHub finishes
  const got = await far;
  if (got.error) giveUp(got.error);
  writeSync(fd, `\n=== on GitHub ===\n${got.text}`);
  for (const k of Object.keys(counts)) counts[k] += got.counts[k];
  failures.push(...got.failures);
  twice = got.twice;
  note = `${got.note}${moved ? `; the checkout changed meanwhile, so the local files ran on ${moved}` : ''}${whole ? '' : '; timing part not run'}`;
} else if (one) {
  const names = (f) => relative(root, f), alone = named.filter(runsAlone);
  await part('files', named.filter((f) => !alone.includes(f)).map(names), Number(process.env.STARWAKE_TEST_CONCURRENCY) || pool.size);
  await part('timing', alone.map(names), 1);
} else if (named) {
  await part(quick ? 'quick files' : 'named files', named, concurrency);
} else {
  const { main, perf } = partition(readdirSync(join(root, 'tests')).map((f) => `tests/${f}`));
  if (await part('suite', main, concurrency)) await part('timing', perf, 1);
  else note = 'timing part not run';
}
closeSync(fd);
release();
const code = failures.length ? 1 : 0;
console.log((one ? fullLines : summaryLines)({ commit: at, counts, failures, flaky, slow, twice, near: nearLines(readings), note, log, code }).join('\n'));
process.exitCode = code;
