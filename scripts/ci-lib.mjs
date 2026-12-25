// The pure parts of the GitHub runs (scripts/ci-suite.mjs, ci-run.mjs, remote.mjs and `test:queue -- --remote`),
// covered by tests/cilib.test.js: which test files run where and in which shard, the all-of-it-passed check, the
// measurement command's arguments, and which workflow run answers for a commit.
import { basename } from 'node:path';
import { isPerf } from './test-queue-lib.mjs';

/** The suite's jobs on GitHub, and the test files each runs at once (a public runner has 4 cores and 16 GB). */
export const SHARDS = 10;
export const SLOTS = 4;
/** Tools in tests/tools that cannot run on a runner: they time this machine or need its GPU, need a second checkout
 * (simtrace), or are no tool to run (gamepage). */
export const LOCAL_TOOLS = ['gamepage', 'gpuframe', 'groundlit', 'heat', 'simtrace'];
export const MAX_SETS = 100;
export const SUITE_WORKFLOW = '.github/workflows/tests.yml';

/** The test files among `names` (files in tests/) as `{ remote, local }`, each sorted: the timing tests time the machine, so stay local. */
export function where(names) {
  const tests = names.filter((n) => n.endsWith('.test.js')).map((n) => `tests/${basename(n)}`).sort();
  return { remote: tests.filter((f) => !isPerf(f)), local: tests.filter(isPerf) };
}

/**
 * A test file longer than this (seconds) is run in parts (scripts/test-part.mjs), each a stretch of its tests, as
 * neighbours often share what they work out. It is about what a shard takes: shorter parts would only work more out twice.
 */
export const PART_SECONDS = 360;

const sum = (list) => list.reduce((a, b) => a + b, 0);

/**
 * What `files` are run in, as `[{ piece, seconds }]` by `times` (scripts/test-times.json: a file's seconds, or for a long
 * one `[[first test, seconds], ...]` of its parts). A part is named `<file>#<first>-<next part's first>`, the last one
 * with no end, so tests added since are in it. A file never timed counts as the median.
 */
function timed(files, times) {
  const known = Object.values(times).map((t) => (Array.isArray(t) ? sum(t.map(([, s]) => s)) : t)).sort((a, b) => a - b);
  const median = known[Math.floor(known.length / 2)] ?? 1;
  return files.flatMap((f) => (Array.isArray(times[f])
    ? times[f].map(([from, seconds], i, all) => ({ piece: `${f}#${i ? from : 0}-${all[i + 1]?.[0] ?? ''}`, seconds }))
    : [{ piece: f, seconds: times[f] ?? median }]));
}

/** The names of what `files` are run in: each file, or the parts of a long one. */
export const pieces = (files, times) => timed(files, times).map((p) => p.piece);

/** A piece's file and its part (`<first>-<end>`, undefined for a whole file). */
export const pieceOf = (piece) => { const [file, part] = piece.split('#'); return { file, part }; };

/**
 * The `pieces` of `files` in `shards` lists: the longest first, each to the least loaded place (`slots` run at once in a
 * shard), so long ones are spread. Each list is longest first, the order to start them in.
 */
export function split(files, times, shards = SHARDS, slots = SLOTS) {
  const load = new Array(shards * slots).fill(0);
  const out = Array.from({ length: shards }, () => []);
  for (const { piece, seconds } of timed(files, times).sort((a, b) => b.seconds - a.seconds || a.piece.localeCompare(b.piece))) {
    const at = load.indexOf(Math.min(...load));
    load[at] += seconds;
    out[at % shards].push(piece);
  }
  return out;
}

/** A file's tests, which `took` so many seconds each, in at most `n` stretches, the longest as short as it can be: `[[first test, seconds], ...]`. */
export function stretches(took, n) {
  const within = (limit) => took.reduce((out, s, i) => { // each as long as `limit` lets it be
    if (!out.length || out.at(-1)[1] + s > limit) out.push([i, s]);
    else out.at(-1)[1] += s;
    return out;
  }, []);
  let low = Math.max(...took), high = sum(took) + 1;
  if (within(low).length <= n) return within(low);
  while (high - low > 0.1) { const limit = (low + high) / 2; if (within(limit).length <= n) high = limit; else low = limit; }
  return within(high);
}

/**
 * The times for scripts/test-times.json (see `timed`) from runs' results (each run its shards' `{ files }`): of each file,
 * the run that is the median in length. What a file does before its tests, each of its parts does again; a long file is
 * left whole when its longest part would still take most of its time.
 */
export function timesOf(runs) {
  const seen = {}, tenth = (s) => Math.round(s * 10) / 10;
  for (const shards of runs) {
    const run = {};
    for (const { file: piece, seconds, took } of shards.flatMap((s) => s.files)) {
      const { file, part } = pieceOf(piece);
      (run[file] ??= []).push({ from: parseInt(part ?? '0', 10), seconds, took });
    }
    for (const [file, parts] of Object.entries(run)) {
      const took = parts.sort((a, b) => a.from - b.from).flatMap((p) => p.took), before = (sum(parts.map((p) => p.seconds)) - sum(took)) / parts.length;
      (seen[file] ??= []).push({ seconds: before + sum(took), before, took });
    }
  }
  return Object.fromEntries(Object.entries(seen).map(([file, l]) => {
    const { seconds, before, took } = l.sort((a, b) => a.seconds - b.seconds)[Math.floor(l.length / 2)];
    const parts = stretches(took, Math.ceil(seconds / PART_SECONDS)).map(([from, s]) => [from, tenth(before + s)]);
    return [file, parts.length > 1 && Math.max(...parts.map(([, s]) => s)) < seconds * 0.75 ? parts : tenth(seconds)];
  }));
}

/**
 * The shards' results (`{ files: [{ file, counts, failures }] }` each) as one `{ counts, failures }`. A piece of
 * `expected` that no shard ran is a failure by name.
 */
export function gather(expected, results) {
  const counts = { tests: 0, pass: 0, fail: 0, cancelled: 0, skipped: 0 };
  const failures = [];
  const ran = new Set();
  for (const r of results.flatMap((s) => s.files)) {
    ran.add(r.file);
    for (const k of Object.keys(counts)) counts[k] += r.counts[k];
    failures.push(...r.failures);
  }
  const missing = expected.filter((f) => !ran.has(f));
  if (missing.length) failures.unshift({ name: `${missing.length} test file${missing.length === 1 ? '' : 's'} run by no shard: ${missing.join(', ')}` });
  return { counts, failures };
}

/** `name` if it is a tool of `available` (the names in tests/tools) that can run remotely; throws saying why not. */
export function checkTool(name, available) {
  const tools = available.filter((f) => f.endsWith('.mjs')).map((f) => f.slice(0, -4)).filter((t) => !LOCAL_TOOLS.includes(t));
  if (LOCAL_TOOLS.includes(name)) throw new Error(`${name} only runs on this machine: run it here`);
  if (!tools.includes(name)) throw new Error(`no tool "${name}" in tests/tools; one of ${tools.sort().join(', ')}`);
  return name;
}

/** The argument sets (`[[word, ...], ...]`) from their JSON text; throws unless they are that. */
export function argSets(json) {
  const sets = JSON.parse(json);
  if (!Array.isArray(sets) || !sets.length || sets.length > MAX_SETS || !sets.every((s) => Array.isArray(s) && s.every((w) => typeof w === 'string'))) {
    throw new Error(`argument sets must be 1 to ${MAX_SETS} lists of words`);
  }
  return sets;
}

export const REMOTE_USAGE = `usage: npm run remote -- <tool> [--branch <b>] [--workflow-ref <ref>] [-- <args set 1>] [-- <args set 2>] ...
  <tool>          a tool in tests/tools, by name (fleetwar)
  --branch        the pushed branch whose code is measured (default: the one checked out)
  --workflow-ref  the branch the workflow is taken from (default: main)
  each "--" starts a set of arguments, run in its own job; with none, one run with no arguments`;

/** `argv` as `{ tool, branch, workflowRef, sets }`; throws an Error for the user. */
export function parseRemote(argv) {
  const cut = argv.indexOf('--');
  const head = cut < 0 ? [...argv] : argv.slice(0, cut);
  const sets = [];
  for (const word of cut < 0 ? [] : argv.slice(cut)) {
    if (word === '--') sets.push([]);
    else sets.at(-1).push(word);
  }
  const o = { tool: null, branch: null, workflowRef: 'main', sets: sets.length ? sets : [[]] };
  while (head.length) {
    const word = head.shift();
    if (word === '--branch' || word === '--workflow-ref') {
      const v = head.shift();
      if (!v || v.startsWith('-')) throw new Error(`${word} needs a value`);
      o[word === '--branch' ? 'branch' : 'workflowRef'] = v;
    } else if (word.startsWith('-') || o.tool) throw new Error(`"${word}": a tool's own arguments go after "--"`);
    else o.tool = word;
  }
  if (!o.tool) throw new Error('name a tool');
  if (o.sets.length > MAX_SETS) throw new Error(`at most ${MAX_SETS} argument sets`);
  return o;
}

/**
 * Of the API's workflow `runs`, the suite run that answers for commit `sha`: the newest still going, else the newest
 * that reached a result (a cancelled one says nothing), else null.
 */
export function suiteRun(runs, sha) {
  const mine = runs.filter((r) => r.path === SUITE_WORKFLOW && r.head_sha === sha).sort((a, b) => b.id - a.id);
  return mine.find((r) => r.status !== 'completed') ?? mine.find((r) => r.conclusion === 'success' || r.conclusion === 'failure' || r.conclusion === 'timed_out') ?? null;
}

/** Whether a run's `artifacts` still hold results (they expire after a few days). */
export const hasResults = (artifacts) => artifacts.some((a) => !a.expired);

/** Of a PR's changed `paths`, those that decide what a GitHub run of it checks: a green run means less when it has any. */
export const ownCheckFiles = (paths) => paths.filter((p) => /^(\.github\/|scripts\/(ci-|test-|land)|package(-lock)?\.json$)/.test(p));

/** One line on a head's suite run (from `suiteRun`). */
export function suiteLine(run) {
  if (!run) return 'no run for this head: it is tested as it lands (scripts/land.sh)';
  return `${run.status === 'completed' ? run.conclusion : run.status} ${run.html_url}`;
}
