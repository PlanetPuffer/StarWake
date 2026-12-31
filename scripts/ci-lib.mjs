// The pure parts of the GitHub runs (scripts/ci-suite.mjs, ci-run.mjs, remote.mjs and `test:queue -- --remote`),
// covered by tests/cilib.test.js: which test files run where and in which shard, the all-of-it-passed check, the
// measurement command's arguments, and which workflow run answers for a commit.
import { basename } from 'node:path';
import { isPerf, lengthOf } from './test-queue-lib.mjs';

/**
 * The suite on GitHub: SHARDS jobs, AT_ONCE of them running, each next one to the first machine that is free, and the test
 * files each runs at once (a public runner has 4 cores and 16 GB). A free account runs ACCOUNT_JOBS jobs at once: the rest
 * are for measurements (`npm run remote`); a second suite started meanwhile takes machines the first would have had next,
 * so one at a time. More, smaller jobs, as GitHub's machines
 * differ twofold; under 100, as GitHub lists a run's jobs and artifacts that many to a page.
 */
export const SHARDS = 64;
export const AT_ONCE = 16;
export const ACCOUNT_JOBS = 20;
export const SLOTS = 4;
/** A shard is given this part of one machine's share of the work still waiting (1 of 1.5 times AT_ONCE), so they shrink. */
const SHARE_OF_LEFT = 1 / (1.5 * AT_ONCE);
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
 * A test file longer than this (seconds) is run in pieces: its samples in shares where they are most of it (tests/sample.js),
 * else parts, each a stretch of its tests (scripts/test-part.mjs), as neighbours often share what they work out.
 */
export const PART_SECONDS = 240;

const sum = (list) => list.reduce((a, b) => a + b, 0);
/** What a file never timed counts as, in seconds. */
const medianOf = (times) => {
  const all = Object.values(times).map(lengthOf).sort((a, b) => a - b);
  return all[Math.floor(all.length / 2)] ?? 1;
};

/**
 * What the shards run of `files`, as `[{ piece, seconds, known }]` by `times` (scripts/test-times.json: a file's seconds, or for a long
 * one `[[first test, seconds], ...]` of its parts, or `{ flown: seconds }` for one of samples). A part is named
 * `<file>#<first>-<next part's first>`, the last one with no end, so tests added since are in it; a share of the samples
 * `<file>~<which>/<of how many>`. A file never timed counts as the median, and is not `known`.
 * `grown`: of a file, the runs its samples ask now over those they asked when it was timed (see `grownOf`); its time counts
 * that many times over, and a short file made long by it is flown in shares like one of samples.
 */
function timed(files, times, grown = {}) {
  const median = medianOf(times);
  return files.flatMap((f) => {
    const t = times[f] ?? median, more = grown[f] ?? 1, known = f in times;
    if (Array.isArray(t)) return t.map(([from, seconds], i) => ({ piece: `${f}#${i ? from : 0}-${t[i + 1]?.[0] ?? ''}`, seconds: seconds * more, known }));
    const flown = t.flown ? t.flown * more : (known ? t <= PART_SECONDS : f in grown) && t * more > PART_SECONDS ? t * more : 0;
    if (!flown) return [{ piece: f, seconds: t * more, known }];
    const shares = Math.ceil(flown / PART_SECONDS);
    return Array.from({ length: shares }, (_, i) => ({ piece: `${f}~${i + 1}/${shares}`, seconds: flown / shares, known }));
  });
}

/** `secondsOf(piece)`: what each piece the shards run of `files` usually takes. */
export function secondsOf(files, times, grown) {
  const all = new Map(timed(files, times, grown).map((p) => [p.piece, p.seconds]));
  return (piece) => all.get(piece);
}

/** Whether a test file or kit of this `text` makes tests that cannot be held back (scripts/test-part.mjs), so that every part or share of it would run them all. */
export const runsWhole = (text) => /^import (test[ ,]|.*\b(it|describe|suite)\b.*'node:test')/m.test(text);

/** The names of what the shards run of `files`: each file, or the parts or shares of a long one. */
export const pieces = (files, times, grown) => timed(files, times, grown).map((p) => p.piece);

/** Of `files`, those whose samples the shards fly in shares: the last job runs each once more, whole, to ask its tests of all the runs. */
export const sampled = (files, times, grown) => files.filter((f) => pieces([f], times, grown)[0].includes('~'));

/**
 * `{ file: now / then }` of the runs a file's samples ask: `now` as they were just counted, `then` scripts/test-runs.json. A file
 * not in `times` has no `then`: each of its runs is reckoned as long as the slowest known, and it grows from the median it counts as.
 */
export function grownOf(now, then, times) {
  const slowest = Math.max(0, ...Object.keys(then).filter((f) => f in times).map((f) => lengthOf(times[f]) / then[f])), median = medianOf(times);
  const grown = ([f, n]) => (f in times ? n / then[f] : (n * slowest) / median);
  return Object.fromEntries(Object.entries(now).filter(([f, n]) => n && (then[f] ? n !== then[f] : !(f in times) && slowest)).map((e) => [e[0], grown(e)]));
}

/** A piece's limit is this many times its usual time, and this many seconds at least. */
export const LIMIT_TIMES = 10, LIMIT_LEAST = 180;

/**
 * The limit of each piece the shards run of `files`: `limitOf(piece)` gives `{ seconds, says }`, never more than `most`
 * seconds, which is also the limit of a piece with no known time (and of a whole file the last job asks its samples' tests).
 */
export function limitsOf(files, times, grown, most) {
  const usual = new Map(timed(files, times, grown).filter((p) => p.known).map((p) => [p.piece, p.seconds]));
  const least = (s) => `${Math.round(s / 6) / 10} min`;
  return (piece) => {
    const s = usual.get(piece), own = s === undefined ? most : Math.max(LIMIT_LEAST, LIMIT_TIMES * s);
    return own < most ? { seconds: own, says: `over its limit of ${least(own)} (${LIMIT_TIMES} times its usual ${Math.round(s)} s, at least ${least(LIMIT_LEAST)})` }
      : { seconds: most, says: `over the ${least(most)} limit for a file` };
  };
}

/** A piece's file, its part (`<first>-<end>`) and its share (`<which>/<of how many>`), undefined where it has none. */
export const pieceOf = (piece) => { const [, file, part, share] = /^([^#~]*)(?:#(.*)|~(.*))?$/.exec(piece); return { file, part, share }; };

/**
 * The `pieces` of `files` in `shards` lists, in the order GitHub starts them. The longest come first, so none starts late;
 * each list is a share of what is still left, so they get shorter and the last to start end close together, whatever the
 * machines' speed. A list is as long as its longest piece at least, its other `slots` filled up to that; none is shorter
 * than it must be for the pieces to fit `shards` lists. Each is longest first, the order to start them in.
 */
export function split(files, times, shards = SHARDS, slots = SLOTS, grown = {}) {
  const all = timed(files, times, grown).sort((a, b) => b.seconds - a.seconds || a.piece.localeCompare(b.piece));
  const lists = (least) => {
    const out = [];
    for (let left = all, work = sum(all.map((p) => p.seconds)); left.length;) {
      const most = Math.max(least, (work / slots) * SHARE_OF_LEFT, left[0].seconds), load = new Array(slots).fill(0), list = [], rest = [];
      for (const p of left) {
        const at = load.indexOf(Math.min(...load));
        if (load[at] && load[at] + p.seconds > most) { rest.push(p); continue; }
        load[at] += p.seconds;
        work -= p.seconds;
        list.push(p.piece);
      }
      out.push(list);
      left = rest;
    }
    return out;
  };
  let low = 0, high = sum(all.map((p) => p.seconds)) + 1;
  if (lists(low).length > shards) while (high - low > 1) { const least = (low + high) / 2; if (lists(least).length > shards) low = least; else high = least; }
  else high = low;
  const out = lists(high);
  return Array.from({ length: shards }, (_, i) => out[i] ?? []);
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

/** The shards' `results` piece by piece, less those stopped by the time limit that have another: the one run in their place. */
export function standing(results) {
  const all = results.flatMap((s) => s.files);
  return all.filter((r) => !(r.stopped && all.some((other) => other !== r && other.file === r.file)));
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
    for (const { file: piece, stopped, ...r } of standing(shards)) if (!stopped) (run[pieceOf(piece).file] ??= []).push({ ...pieceOf(piece), ...r });
    for (const [file, all] of Object.entries(run)) {
      const shares = all.filter((p) => p.share), parts = shares.length ? shares : all.sort((a, b) => parseInt(a.part ?? 0, 10) - parseInt(b.part ?? 0, 10)); // (shares: not the file as it was asked)
      const took = parts.flatMap((p) => p.took), before = (sum(parts.map((p) => p.seconds)) - sum(took)) / parts.length;
      (seen[file] ??= []).push({ seconds: shares.length ? sum(parts.map((p) => p.seconds)) : before + sum(took), before, took, flown: sum(parts.map((p) => p.flown ?? 0)) });
    }
  }
  return Object.fromEntries(Object.entries(seen).map(([file, l]) => {
    const { seconds, before, took, flown } = l.sort((a, b) => a.seconds - b.seconds)[Math.floor(l.length / 2)];
    if (seconds <= PART_SECONDS) return [file, tenth(seconds)];
    if (flown > seconds * 0.8) return [file, { flown: tenth(seconds) }];
    const parts = stretches(took, Math.ceil(seconds / PART_SECONDS)).map(([from, s]) => [from, tenth(before + s)]);
    return [file, parts.length > 1 && Math.max(...parts.map(([, s]) => s)) < seconds * 0.75 ? parts : tenth(seconds)];
  }));
}

/** The shards whose results are not among a run's `shards`: its times would be too short. */
export const lacking = (shards) => Array.from({ length: SHARDS }, (_, i) => i + 1).filter((i) => !shards.some((s) => s.shard === i));

/** The runs each file's samples asked in `runs`' results (as `timesOf`), for scripts/test-runs.json: the most any piece of it declared. */
export function runsOf(runs) {
  const asked = {};
  for (const { file, declared } of runs.flat().flatMap((s) => s.files)) if (declared) asked[pieceOf(file).file] = Math.max(declared, asked[pieceOf(file).file] ?? 0);
  return asked;
}

/**
 * Of the pieces `expected` of the shards, what the last job runs once more, on its own machine: those `stopped` by the time
 * limit, and those `lost`, of which nothing came back as their machine or its results went. A piece that failed is neither, nor
 * is one of `failed`: the pieces of a shard that named a failure, one of which it may be. When over a quarter of the work
 * (by `secondsOf`) is lost it is no one machine, and nothing of it is run. What is lost and not run fails by name.
 */
export function repeats(expected, results, failed = [], secondsOf = () => 1) {
  const all = standing(results), lost = expected.filter((p) => !all.some((r) => r.file === p));
  const much = sum(lost.map(secondsOf)) > sum(expected.map(secondsOf)) / 4;
  return { stopped: expected.filter((p) => all.some((r) => r.file === p && r.stopped)), lost: much ? [] : lost.filter((p) => !failed.includes(p)) };
}

/**
 * The shards' results (`{ files: [{ file, counts, failures }] }` each) as one `{ counts, failures, twice }`. A piece of
 * `expected` that no shard ran is a failure by name; `twice` says what was run once more, and why (`again`).
 */
export function gather(expected, results) {
  const counts = { tests: 0, pass: 0, fail: 0, cancelled: 0, skipped: 0 };
  const failures = [], twice = [];
  const ran = new Set();
  for (const r of standing(results)) {
    ran.add(r.file);
    for (const k of Object.keys(counts)) counts[k] += r.counts[k];
    failures.push(...r.failures);
    if (r.again) twice.push(`${r.file} (${r.again})`);
  }
  const missing = expected.filter((f) => !ran.has(f));
  if (missing.length) failures.unshift({ name: `${missing.length} test file${missing.length === 1 ? '' : 's'} run by no shard: ${missing.join(', ')}` });
  return { counts, failures, twice };
}

/** The results of a whole run of `files`, gathered away from it: what should have run is what its shards were split by, `grown` as they say it. */
export function gatherSuite(files, times, results) {
  const grown = results.find((r) => r.grown)?.grown;
  return gather([...pieces(files, times, grown), ...sampled(files, times, grown)], results);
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

/**
 * A set of arguments of tests/tools/testfiles.mjs with each test file as its path (`aim` and `aim.test.js` are
 * `tests/aim.test.js`); throws for a file `has` does not know, or for none.
 */
export function testFileArgs(set, has) {
  const out = [];
  let files = 0;
  for (let i = 0; i < set.length; i++) {
    const word = set[i];
    if (word === '--times' || word === '--only') out.push(...set.slice(i, i++ + 2));
    else {
      const file = word.startsWith('tests/') ? word : `tests/${word.replace(/\.test\.js$/, '')}.test.js`;
      if (!/^tests\/[\w-]+\.test\.js$/.test(file) || !has(file)) throw new Error(`no test file ${file}`);
      out.push(file);
      files += 1;
    }
  }
  if (!files) throw new Error('name a test file');
  return out;
}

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

/** How a suite run went, from its `jobs`: as its job "all tests" did, which ran again what a stopped shard left. The run's own word is `cancelled` once the time limit has stopped any shard, whatever came of it. */
export const verdictOf = (run, jobs) => jobs.find((job) => job.name === 'all tests')?.conclusion ?? run.conclusion;

/**
 * Of the API's workflow `runs`, the suite run that answers for commit `sha`: the newest still going, else the newest
 * that reached a result (a cancelled one says nothing), else null.
 */
export function suiteRun(runs, sha) {
  const mine = runs.filter((r) => r.path === SUITE_WORKFLOW && r.head_sha === sha).sort((a, b) => b.id - a.id);
  return mine.find((r) => r.status !== 'completed') ?? mine.find((r) => r.conclusion === 'success' || r.conclusion === 'failure' || r.conclusion === 'timed_out') ?? null;
}

/** The machines all measurements (`npm run remote`) take at once, and those one run does: the rest is a landing's to start on.
 * While a suite still has shards to start they take only what it leaves of the account, or the next shard would wait. */
export const MEASURE_JOBS = 8;
export const RUN_JOBS = 4;
const MEASURE_WORKFLOW = '.github/workflows/measure.yml';
/** The machines a measurement's `run` takes: what its title says (measure.yml's run-name; one by an older measure.yml does not, and took 5), or its sets left. */
const machinesOf = (run, jobs) => {
  const most = Number(/ x(\d+)$/.exec(run.display_title)?.[1] ?? 5), sets = jobs.filter((j) => j.name.startsWith('set '));
  return sets.length ? Math.min(most, sets.filter((j) => j.status !== 'completed').length) : most;
};

/**
 * Why a measurement on `wanted` machines must not start now, or null: a suite has shards that wait for a machine, or the
 * measurements there are leave too few. `runs` as the API gives them, `jobsOf(run)` a run's jobs.
 */
export function heldBack(runs, jobsOf, wanted) {
  const going = runs.filter((r) => r.status !== 'completed');
  let room = MEASURE_JOBS;
  for (const run of going.filter((r) => r.path === SUITE_WORKFLOW)) {
    const shards = jobsOf(run).filter((j) => j.name.startsWith('shard ')), begun = shards.filter((j) => j.status === 'in_progress' || j.status === 'completed').length;
    const running = shards.filter((j) => j.status === 'in_progress').length, waiting = shards.length - begun, places = Math.min(AT_ONCE, running + waiting);
    if (!shards.length || (waiting && running < places)) return `the suite on ${run.head_branch} has ${shards.length ? `${running} of ${places}` : 'none of its'} machines`;
    if (waiting) room = Math.min(room, ACCOUNT_JOBS - AT_ONCE);
  }
  const others = going.filter((r) => r.path === MEASURE_WORKFLOW), taken = sum(others.map((r) => machinesOf(r, jobsOf(r))));
  return taken + wanted > room ? `${others.length === 1 ? 'a measurement has' : `${others.length} measurements have`} ${taken} of the ${room} machines for them` : null;
}

/** How long a measurement waits for its turn at most; after that it starts, on one machine. */
export const TURN_MINUTES = 20;
/**
 * Waits until a measurement may start: true, or false when `until` (ms) has passed and it goes ahead out of turn. `ahead()`: the
 * tickets before it in the queue on this machine, the only thing all but the first in line look at; `held()`: heldBack, by GitHub.
 */
export async function myTurn({ ahead, held, say, until, now = Date.now, sleep = (ms) => new Promise((ok) => setTimeout(ok, ms)) }) {
  for (let said = null; ;) {
    const before = ahead();
    let why;
    try {
      why = before.length ? `${before.length} asked for before this one (${before[0].branch})` : held();
    } catch (e) {
      why = `GitHub did not answer (${e.message.split('\n')[0]})`;
    }
    if (!why) return true;
    if (now() >= until) {
      say(`has waited long enough, so starts on one machine; it waited for this: ${why}`);
      return false;
    }
    if (why !== said) say(`waits to start, at most ${Math.ceil((until - now()) / 60000)} minutes more: ${said = why}`);
    await sleep(before.length ? 5000 : 30000);
  }
}

/** The tests that failed in a job, by its `annotations` (scripts/ci-suite.mjs makes one of each; GitHub keeps ten a step). */
export const failuresOf = (annotations) => annotations.filter((a) => a.annotation_level === 'failure' && a.title === 'FAIL').map((a) => a.message);

/** Whether a run's `artifacts` still hold results (they expire after a few days). */
export const hasResults = (artifacts) => artifacts.some((a) => !a.expired);

/** Of a PR's changed `paths`, those that decide what a GitHub run of it checks: a green run means less when it has any. */
export const ownCheckFiles = (paths) => paths.filter((p) => /^(\.github\/|scripts\/(ci-|test-|land)|package(-lock)?\.json$)/.test(p));

/** One line on a head's suite run (from `suiteRun`). */
export function suiteLine(run) {
  if (!run) return 'no run for this head: it is tested as it lands (scripts/land.sh)';
  return `${run.status === 'completed' ? run.conclusion : run.status} ${run.html_url}`;
}
