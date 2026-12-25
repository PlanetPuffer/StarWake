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

/** A test file longer than this (seconds) is run in parts, each its share of the file's tests (scripts/test-part.mjs). */
export const PART_SECONDS = 240;

/** What the shards run: each of `files`, or the parts of a long one, named `<file>#<k>/<n>`. */
export const pieces = (files, times) => files.flatMap((f) => {
  const n = Math.ceil((times[f] ?? 0) / PART_SECONDS);
  return n > 1 ? Array.from({ length: n }, (_, k) => `${f}#${k + 1}/${n}`) : [f];
});

/** A piece's file and its part (`k/n`, undefined for a whole file). */
export const pieceOf = (piece) => { const [file, part] = piece.split('#'); return { file, part }; };

/**
 * The `pieces` of `files` in `shards` lists: the longest first, each to the least loaded place (`slots` run at once in a
 * shard), so long ones are spread. A part never timed counts as its share of its file, a file never timed as the median.
 * Each list is longest first, the order to start them in.
 */
export function split(files, times, shards = SHARDS, slots = SLOTS) {
  const known = Object.values(times).sort((a, b) => a - b);
  const median = known[Math.floor(known.length / 2)] ?? 1;
  const cost = (p) => { const { file, part } = pieceOf(p); return times[p] ?? (part ? times[file] / Number(part.split('/')[1]) : median); };
  const load = new Array(shards * slots).fill(0);
  const out = Array.from({ length: shards }, () => []);
  for (const p of pieces(files, times).sort((a, b) => cost(b) - cost(a) || a.localeCompare(b))) {
    const at = load.indexOf(Math.min(...load));
    load[at] += cost(p);
    out[at % shards].push(p);
  }
  return out;
}

/** `{piece or file: seconds}` for scripts/test-times.json from runs' results (each run its shards' `{ files }`): the median over the runs, a file run in parts counting as their sum. */
export function timesOf(runs) {
  const seen = {};
  for (const shards of runs) {
    const run = {};
    for (const { file: piece, seconds } of shards.flatMap((s) => s.files)) {
      const { file, part } = pieceOf(piece);
      if (part) run[piece] = seconds;
      run[file] = (run[file] ?? 0) + seconds;
    }
    for (const [k, v] of Object.entries(run)) (seen[k] ??= []).push(v);
  }
  return Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, Math.round(v.sort((a, b) => a - b)[Math.floor(v.length / 2)] * 10) / 10]));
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
