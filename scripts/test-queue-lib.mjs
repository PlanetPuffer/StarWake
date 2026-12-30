// The parts of `npm run test:queue` (see scripts/test-queue.mjs) that tests/testqueue.test.js covers without running
// the suite: which files run in which part, the queue's ticket files, reading the results and the ten-line summary.
//
// The queue: a ticket is `<number>.json` in the queue folder, numbered one past the highest there, and the live ticket
// with the lowest number has the turn. A ticket is created whole and in one step (a hard link of a finished file, which
// fails if the number is taken), so whoever holds a number sees every lower one. A finished ticket stays, marked done,
// so numbers are never handed out again; old ones are pruned. A process id is used again in time, so a ticket holds when
// its process started too (`ps`); one without it, written by an older checkout or where there is no `ps`, goes by the id.
import { execFileSync } from 'node:child_process';
import { linkSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

export const MAX_LINES = 10;
/** The heap a test process gets: tests/curve.test.js passes Node's default of about 4 GB. package.json's `test` has it too. */
export const HEAP = '--max-old-space-size=8192';
/** How long one test file may run before scripts/test-limit.mjs kills it. */
export const fileMinutes = (env = process.env) => Number(env.STARWAKE_TEST_FILE_MINUTES) || 30;
const KEPT_DONE = 50;
const TICKET = /^(\d{8})\.json$/;

/** True for a timing test file: rerun alone when it fails. */
export const isPerf = (file) => basename(file).endsWith('perf.test.js');

/** A file the quick step leaves to the full suite whatever its time: a timing test or a difficulty band. */
const notQuick = (file) => isPerf(file) || /^curve|bands\w*[-.]/.test(basename(file));
/** The longest (seconds) a file may take, by scripts/test-times.json, to be part of the quick step. Those are GitHub's
 * seconds, three to four times this machine's: under 12 there is about three here. */
export const QUICK_SECONDS = 12;
/** A change anywhere can break these two (an import cycle, a field a run has gained): the quick step and check-pr run them whatever their time. */
export const GUARDS = Object.freeze(['tests/imports.test.js', 'tests/run.test.js']);
/** Longer than that and still run: what catches a slip nothing quicker does (a field given late, an event not listed, a sound that says it is over
 * when it is not, a role or structure of no class). */
const ALWAYS = [...GUARDS, 'tests/shipshape.test.js', 'tests/soundevents.test.js', 'tests/mix.test.js', 'tests/matchups.test.js'];

/** How long (seconds) the quick step gives a file `times` does not know: it may be a balance test of minutes. */
export const UNTIMED_SECONDS = 30;
/** Of the quick step's `files`, those on trust: with no time in `times`, and not of ALWAYS. */
export const untimed = (files, times) => files.filter((f) => !(f in times) && !ALWAYS.includes(f));

/** The seconds of a file by its entry in scripts/test-times.json: a number, `[[first test, seconds], ...]` of its parts, or `{ flown: seconds }`. */
export const lengthOf = (t) => t.flown ?? (Array.isArray(t) ? t.reduce((sum, [, s]) => sum + s, 0) : t);

/**
 * The quick step's files, of the `names` in tests/: those `times` puts under QUICK_SECONDS, those it does not know yet,
 * and those of ALWAYS whatever their time.
 */
export function quickFiles(names, times) {
  return partition(names.map((n) => `tests/${n}`)).main.filter((f) => isQuick(f, times));
}

/** Whether test file `f` is one the quick step runs: short enough or one it always runs, and no timing test or band. */
export const isQuick = (f, times) => !notQuick(f) && (ALWAYS.includes(f) || lengthOf(times[f] ?? 0) < QUICK_SECONDS);

/** `files` as package.json's `test` script runs them: all but `*?perf.test.js` together, then those one at a time. */
export function partition(files) {
  const tests = files.filter((f) => f.endsWith('.test.js')).sort();
  const timed = (f) => /.perf\.test\.js$/.test(basename(f));
  return { main: tests.filter((f) => !timed(f)), perf: tests.filter(timed) };
}

const numbers = (dir) => readdirSync(dir).map((f) => TICKET.exec(f)?.[1]).filter(Boolean).map(Number).sort((a, b) => a - b);
const pathOf = (dir, n) => join(dir, `${String(n).padStart(8, '0')}.json`);
const read = (dir, n) => {
  try {
    return JSON.parse(readFileSync(pathOf(dir, n), 'utf8'));
  } catch {
    return null; // pruned meanwhile
  }
};

/** Join the queue in `dir` with `info` (`pid`, and whatever a waiter should be told); returns the ticket's number. */
export function enqueue(dir, info) {
  mkdirSync(dir, { recursive: true });
  const draft = join(dir, `draft-${info.pid}-${process.hrtime.bigint()}`);
  writeFileSync(draft, JSON.stringify({ at: Date.now(), ...info, started: startedOf(info.pid) ?? undefined }));
  try {
    for (;;) {
      const all = numbers(dir);
      const n = (all.at(-1) ?? 0) + 1;
      try {
        linkSync(draft, pathOf(dir, n));
      } catch (e) {
        if (e.code === 'EEXIST') continue;
        throw e;
      }
      for (const old of all.slice(0, -KEPT_DONE)) if (read(dir, old)?.done) rmSync(pathOf(dir, old), { force: true });
      return n;
    }
  } finally {
    rmSync(draft, { force: true });
  }
}

/** Whether process `pid` is there. */
export function pidAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
}

const starts = new Map(), START_KEPT_MS = 5000;
/**
 * When process `pid` started, as `ps` says it (in one zone and language, whoever asks), or null where it says nothing. One
 * read lately is not read again (the slot pool asks many times a second), this process's own never; `fresh` reads it.
 */
export function startedOf(pid, { fresh = false } = {}) {
  const had = starts.get(pid);
  if (had && !fresh && (pid === process.pid || performance.now() - had.at < START_KEPT_MS)) return had.start;
  let start = null;
  try {
    start = execFileSync('ps', ['-o', 'lstart=', '-p', String(pid)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000, env: { ...process.env, LC_ALL: 'C', TZ: 'UTC0' } }).trim() || null;
  } catch {
    // gone, or no such `ps` here
  }
  if (start) starts.set(pid, { start, at: performance.now() });
  return start;
}

/** Whether process `pid` is the one that started at `started` (two seconds either way: Linux counts from the boot); true where that cannot be told. */
function sameStart(pid, started, read) {
  if (!started) return true;
  const near = (now) => !now || !(Math.abs(Date.parse(`${now} UTC`) - Date.parse(`${started} UTC`)) > 2000);
  return near(read(pid)) || near(read(pid, { fresh: true })); // (what was kept may be of the process that had the id before)
}

/**
 * Whether a ticket still counts: not done, taken since the machine started, and its process is still there, or the test
 * run it started (which outlives a runner killed outright, and still loads the machine).
 */
export function isLive(ticket, { pidAlive, bootedAt, startedOf: read = startedOf }) {
  const there = (pid, started) => pidAlive(pid) && sameStart(pid, started, read);
  return !!ticket && !ticket.done && ticket.at >= bootedAt && (there(ticket.pid, ticket.started) || (!!ticket.child && there(ticket.child, ticket.childStarted)));
}

/** The live tickets before ticket `n`, the one running first. Empty means it is `n`'s turn. */
export function ticketsAhead(dir, n, env) {
  return numbers(dir).filter((m) => m < n).map((m) => read(dir, m)).filter((t) => isLive(t, env));
}

/** Rewrite ticket `n` with `changes`, in one step. */
function amend(dir, n, changes) {
  const ticket = read(dir, n);
  if (!ticket || ticket.done) return;
  const draft = join(dir, `draft-amend-${ticket.pid}-${n}`);
  writeFileSync(draft, JSON.stringify({ ...ticket, ...changes }));
  renameSync(draft, pathOf(dir, n));
}

/** Note the process id of the test run ticket `n` has started. */
export const setChild = (dir, n, child) => amend(dir, n, { child, childStarted: startedOf(child, { fresh: true }) ?? undefined });

/** Give up ticket `n` (finished, stopped or interrupted). */
export const finish = (dir, n) => amend(dir, n, { done: true });

/** Why a test file's process died, from the signal that ended it. */
function death(signal) {
  if (signal === 'SIGABRT') return 'crashed, out of memory? (SIGABRT)';
  if (signal === 'SIGKILL') return `killed: over the ${fileMinutes()} minute limit for a file, or by the system (SIGKILL)`;
  return `ended by ${signal}`;
}

/** The reporter's JSON lines as `{ counts, failures, took }` (`took`: the seconds of each test not within another, in order); a parent that failed only through its subtests is left out. */
export function parseEvents(text) {
  const counts = { tests: 0, pass: 0, fail: 0, cancelled: 0, skipped: 0 };
  const failures = [], took = [], held = [];
  for (const line of text.split('\n')) {
    let e;
    try {
      e = JSON.parse(line);
    } catch {
      continue; // empty, or cut off by a kill
    }
    if (e.t === 'took') took.push(e.ms / 1000);
    else if (e.t === 'held') held.push({ name: e.name, figure: e.figure, limit: e.limit, file: e.file });
    else if (e.t === 'diagnostic') {
      const m = /^(\w+) (\d+)$/.exec(e.message);
      if (m && m[1] in counts) counts[m[1]] = Number(m[2]);
    } else if (e.t === 'fail' && e.type !== 'subtestsFailed') {
      failures.push(e.signal ? { name: `${basename(e.file)} ${death(e.signal)}`, file: e.file } : { name: e.name, file: e.file, line: e.line, ...(e.error && { error: e.error }) });
    }
  }
  return { counts, failures, took, held };
}

/** The line a timing test says a figure and its limit in (see tests/benchkit.js `held`), and such lines read out of `text`, what it printed. */
export const heldLine = (name, figure, limit) => `held ${JSON.stringify({ name, figure, limit })}`;
export const heldIn = (text) => [...text.matchAll(/^held (\{"name":.*\})$/gm)].map((m) => JSON.parse(m[1]));

/** A figure at this share of its limit or more is near it. */
const NEAR = 0.95;
/**
 * A line for each figure of `held` (`{ name, figure, limit, file }`, a reading each, in the order read) of which any
 * reading came within 5% of its limit, the nearest first: so one over its limit in a round and under it in a later one
 * is named, and how it read last.
 */
export function nearLines(held) {
  const figures = new Map(), share = (h) => h.figure / h.limit;
  for (const h of held) {
    const key = `${h.file}\n${h.name}`, most = figures.get(key)?.most;
    figures.set(key, { most: most && share(most) >= share(h) ? most : h, last: h });
  }
  const n = (x) => Number(x.toPrecision(4));
  return [...figures.values()].filter(({ most }) => share(most) >= NEAR).sort((a, b) => share(b.most) - share(a.most))
    .map(({ most: m, last }) => `near its limit: ${m.name} ${n(m.figure)} of ${n(m.limit)} (${(100 * share(m)).toFixed(1)}%)${m.figure > m.limit ? `, ${n(last.figure)} when last read` : ''}${m.file ? ` (${m.file})` : ''}`);
}

const clip = (s, n = 160) => (s.length > n ? `${s.slice(0, n - 3)}...` : s);
/** A failure's name and where it is. */
export const said = (f) => `${f.name}${f.file ? ` (${f.file}${f.line ? `:${f.line}` : ''})` : ''}`;

/**
 * What goes to stdout, at most MAX_LINES and the `near` lines (see nearLines), which are never cut: commit, counts, the flaky timing tests, the failing tests, the log, the exit
 * code. `twice`: what GitHub ran once more, and why. When there are too many, the failures are cut (and said to be), never the flaky ones' line.
 */
export function summaryLines({ commit, counts, failures, flaky = [], slow = [], twice = [], near = [], note, log, code }) {
  const head = [`commit ${commit}`, `${counts.tests} tests: ${counts.pass} pass, ${counts.fail} fail, ${counts.cancelled} cancelled, ${counts.skipped} skipped${note ? `; ${note}` : ''}`];
  if (flaky.length) head.push(clip(`flaky perf, failed in the run and passed alone: ${flaky.map(said).join('; ')}`, 300));
  if (slow.length) head.push(clip(`slow and new, nothing of it checked here, left to the full suite: ${slow.join(', ')}`, 300));
  if (twice.length) head.push(clip(`run twice, on another machine the second time: ${twice.join('; ')}`, 300));
  const tail = [`log ${log}`, `exit ${code}`];
  const room = MAX_LINES - head.length - tail.length;
  let listed = failures.map((f) => clip(`FAIL ${said(f)}`));
  if (listed.length > room) listed = [...listed.slice(0, room - 1), `FAIL ... ${listed.length - room + 1} more in the log`];
  return [...head, ...listed, ...near, ...tail];
}

/** What `npm run t` says: commit, counts, every failing test in full (what was thrown), the log and the exit code. */
export function fullLines({ commit, counts, failures, flaky = [], near = [], log, code }) {
  return [`commit ${commit}`, `${counts.tests} tests: ${counts.pass} pass, ${counts.fail} fail, ${counts.cancelled} cancelled, ${counts.skipped} skipped`,
    ...(flaky.length ? [`flaky perf, failed in the run and passed alone: ${flaky.map(said).join('; ')}`] : []),
    ...failures.flatMap((f) => [`FAIL ${said(f)}`, ...(f.error ? f.error.trimEnd().split('\n').map((l) => `  ${l}`) : [])]),
    ...near, `log ${log}`, `exit ${code}`];
}

const VALUED = ['--test-name-pattern', '--test-skip-pattern', '--test-timeout'];
/** Longer than this and `npm run t` names GitHub as the way. */
export const SLOW_SECONDS = 60;

/**
 * `npm run t`'s arguments as `{ options, files }`: what starts with `-` goes to node --test; the rest are test files (a
 * path `exists` knows) or patterns on the names in tests/ (a part of the name, `*` for anything). Throws for one that
 * matches nothing.
 */
export function picked(args, names, exists) {
  const options = [], files = new Set();
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith('-')) {
      options.push(VALUED.includes(a) ? `${a}=${args[++i]}` : a);
    } else if (exists(a)) files.add(a);
    else {
      const like = new RegExp(a.replace(/^tests\//, '').replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*'));
      const found = names.filter((n) => n.endsWith('.test.js') && like.test(n));
      if (!found.length) throw new Error(`no test file like ${a}`);
      for (const n of found) files.add(`tests/${n}`);
    }
  }
  if (!files.size) throw new Error('no test file named');
  return { options, files: [...files] };
}
