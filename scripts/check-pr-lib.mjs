// The parts of scripts/check-pr.mjs that tests/checkpr.test.js covers.
import { spawn } from 'node:child_process';
import { existsSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, posix } from 'node:path';
import { HEAP, QUICK_SECONDS, isPerf, lengthOf, parseEvents } from './test-queue-lib.mjs';

export const MAX_LINES = 40;
const WIDTH = 200;

const areaOf = (path) => {
  const parts = path.split('/');
  if (parts.length === 1) return '(root)';
  return parts.slice(0, parts[0] === 'src' && parts.length > 2 ? 2 : 1).join('/');
};

/** One line an area of `files` (`{path, add, del}`), the biggest area first, its biggest files named. */
export function areas(files) {
  const by = new Map();
  for (const f of files) by.set(areaOf(f.path), [...(by.get(areaOf(f.path)) ?? []), f]);
  const size = (f) => f.add + f.del;
  const sum = (list, k) => list.reduce((n, f) => n + f[k], 0);
  return [...by].sort(([, a], [, b]) => sum(b, 'add') + sum(b, 'del') - sum(a, 'add') - sum(a, 'del')).map(([area, list]) => {
    const named = [...list].sort((a, b) => size(b) - size(a)).slice(0, 4).map((f) => `${basename(f.path)} +${f.add} -${f.del}`);
    return `${area}: ${list.length} file${list.length === 1 ? '' : 's'} +${sum(list, 'add')} -${sum(list, 'del')} (${named.join(', ')}${list.length > named.length ? ', ...' : ''})`;
  });
}

/** The attribution lines in `texts` (`[where, text]` pairs). */
export const attribution = (texts) => texts.flatMap(([where, text]) =>
  text.split('\n').filter((l) => /co-authored-by|generated with|claude-session:/i.test(l)).map((l) => `${where}: ${l.trim()}`));

/** The changed lines of a `git diff -U0`: `{file, sign, line, text}`, `line` in the old file for `-`, the new for `+`. */
export function parseDiff(diff) {
  const out = [];
  let file = null;
  let at = null;
  for (const l of diff.split('\n')) {
    const header = /^diff --git a\/.* b\/(.*)$/.exec(l);
    const hunk = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(l);
    if (header) {
      file = header[1];
      at = null;
    } else if (hunk) at = { '-': Number(hunk[1]), '+': Number(hunk[2]) };
    else if (at && (l[0] === '-' || l[0] === '+')) out.push({ file, sign: l[0], line: at[l[0]]++, text: l.slice(1) });
  }
  return out;
}

/** The first and last line of `export const BANDS = ...});` in `source`, or null. */
export function bandsRange(source) {
  const lines = source.split('\n');
  const from = lines.findIndex((l) => l.startsWith('export const BANDS'));
  if (from < 0) return null;
  const to = lines.findIndex((l, i) => i > from && l.startsWith('}'));
  return [from + 1, to < 0 ? lines.length : to + 1];
}

/**
 * The changed lines that may move a difficulty band or a performance limit: every line of tests/curve*.js (curvekit.js
 * among them) and tests/squadbands.js; in the timing tests, tests/benchkit.js and bench/, constants in capitals and
 * assertions. Comments and blanks are left out. First a line counting them by file, then the lines, those of curvekit's
 * BANDS block (`ranges`: `{old, new}` line ranges) ahead of the rest, so a cut report still shows them.
 */
export function limitChanges(changes, ranges = {}) {
  const limit = /\bassert\b|\bconst\s+[A-Z][A-Z0-9_]+\s*=/;
  const found = changes.filter(({ file, text }) => {
    if (/^\s*(\/\/|\/?\*|$)/.test(text)) return false;
    if (/^tests\/(curve[^/]*|squadbands)\.js$/.test(file)) return true;
    return (file === 'tests/benchkit.js' || file.startsWith('bench/') || (file.startsWith('tests/') && isPerf(file))) && limit.test(text);
  });
  if (!found.length) return [];
  const banded = ({ file, sign, line }) => {
    const range = sign === '-' ? ranges.old : ranges.new;
    return file === 'tests/curvekit.js' && !!range && line >= range[0] && line <= range[1];
  };
  const byFile = new Map();
  for (const { file } of found) byFile.set(file, (byFile.get(file) ?? 0) + 1);
  return [[...byFile].map(([file, n]) => `${file} ${n}`).join(', '),
    ...[...found.filter(banded), ...found.filter((c) => !banded(c))].map((c) => `${banded(c) ? 'BANDS ' : ''}${c.file} ${c.sign}${c.text}`)];
}

// What a public repository must not hold, by its shape alone: a home folder, a scratch or temporary folder, an email address.
const PRIVATE = [
  /(?:\/(?:Users|home)\/|\b[A-Za-z]:\\+Users\\+)[A-Za-z0-9._-]+/,
  /\/private\/(?:tmp|var\/folders)\/|\/tmp\/claude|AppData\\+Local\\+Temp/,
  /[\w.+-]+@(?!(?:[\w-]+\.)*(?:example|users\.noreply\.github)\.)(?:[\w-]+\.)+(?!(?:png|jpe?g|svg|gif|webp)\b)[a-z]{2,}\b/i,
];
/** The added lines of `changes` (see parseDiff) that must not be public, as `file:line: text`. */
export const privateLines = (changes) => changes.filter((c) => c.sign === '+' && PRIVATE.some((p) => p.test(c.text)))
  .map((c) => `${c.file}:${c.line}: ${c.text.trim()}`);

const NUMBER = /(?<![\w.])\d+(?:\.\d+)?(?:e\d+)?/g;
/**
 * The test lines of `changes` whose numbers against a limit moved: an assertion, a comparison or a constant in capitals
 * that reads the same before and after but for its numbers, as `file: was -> is`.
 */
export function movedLimits(changes) {
  const limit = (c) => /^tests\//.test(c.file) && /\bassert\b|[^=<>-][<>]=?\s*-?\d|\bconst\s+[A-Z][A-Z0-9_]+\s*=/.test(c.text) && !/^\s*\/\//.test(c.text);
  const shape = (c) => `${c.file}|${c.text.trim().replace(NUMBER, '#')}`;
  const added = new Map();
  for (const c of changes) if (c.sign === '+' && limit(c)) added.set(shape(c), [...(added.get(shape(c)) ?? []), c.text.trim()]);
  return changes.filter((c) => c.sign === '-' && limit(c)).flatMap((c) => {
    const is = added.get(shape(c))?.shift();
    return is === undefined || is === c.text.trim() ? [] : [`${c.file}: ${c.text.trim()} -> ${is}`];
  });
}

const imports = (source, dir) => [...source.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)['"](\.{1,2}\/[^'"]+)['"]/g)]
  .map((m) => posix.normalize(posix.join(dir, m[1])));
const isSlow = (file) => isPerf(file) || /^tests\/curve[^/]*\.test\.js$/.test(file);

/** The longest (seconds) a related test may take, by scripts/test-times.json, to be run here. */
const RELATED_SECONDS = 40;

/**
 * The tests to run for a change, in order: of the changed test files (`changedTests`) and those of `sources` (`{path: text}`)
 * that import a changed file, first the short ones (as in the quick step), then the changed, then the nearest: a changed file
 * counts for less the more tests import it. Those that `times` puts over RELATED_SECONDS, the curves and the timing tests
 * are only named (`slow`).
 */
export function relatedTests(sources, changed, changedTests, times) {
  const importers = Object.entries(sources).filter(([f]) => !changedTests.includes(f))
    .map(([f, text]) => ({ f, hits: new Set(imports(text, posix.dirname(f)).filter((i) => changed.includes(i))) })).filter((t) => t.hits.size);
  const near = ({ hits }) => [...hits].reduce((sum, i) => sum + 1 / importers.filter((t) => t.hits.has(i)).length, 0);
  const short = (f) => f in times && lengthOf(times[f]) < QUICK_SECONDS;
  const found = [...changedTests.map((f) => ({ f, near: Infinity })), ...importers.map((t) => ({ f: t.f, near: near(t) }))]
    .sort((a, b) => short(b.f) - short(a.f) || (a.near === b.near ? a.f.localeCompare(b.f) : b.near - a.near)).map((t) => t.f);
  const slow = found.filter((f) => isSlow(f) || (f in times && lengthOf(times[f]) > RELATED_SECONDS));
  return { run: found.filter((f) => !slow.includes(f)), slow };
}

/** `run(file)` for each of `files` in order, `slots` side by side, none begun after `until` (ms): `{ results, left }`. */
export async function runWithin(files, run, { slots, until, now = Date.now }) {
  const left = [...files], results = [];
  await Promise.all(Array.from({ length: slots }, async () => {
    while (left.length && now() < until) results.push(await run(left.shift()));
  }));
  return { results, left };
}

/** Run one test `file` of the checkout `tree`: its counts and failing tests, or `stopped` when it was still running after `seconds`. */
export async function runTest(tree, file, seconds) {
  const cwd = realpathSync(tree), env = { ...process.env }, script = (name) => new URL(name, import.meta.url).href; // (real: test-limit.mjs knows a file by the path node runs it by)
  delete env.NODE_TEST_CONTEXT;
  const note = join(tmpdir(), `starwake-check-${process.pid}-${file.replace(/\W/g, '_')}`);
  env.STARWAKE_UNTIMED = JSON.stringify({ files: [join(cwd, file)], seconds, note });
  const child = spawn(process.execPath, [HEAP, `--import=${script('test-limit.mjs')}`, '--test', `--test-reporter=${script('test-reporter.mjs')}`,
    '--test-reporter-destination=stdout', file], { cwd, env, stdio: ['ignore', 'pipe', 'ignore'] });
  const chunks = [], code = await new Promise((ok, fail) => {
    child.stdout.on('data', (d) => chunks.push(d));
    child.once('error', fail).once('close', ok);
  });
  const stopped = existsSync(note);
  rmSync(note, { force: true });
  if (stopped) return { file, stopped };
  const { counts, failures } = parseEvents(Buffer.concat(chunks).toString());
  if (code !== 0 && !failures.length) failures.push({ name: `exited ${code} with no failing test reported` });
  return { file, counts, failures };
}

/** The test `files` by their short names after `why`, in at most three lines of the report, how many more there are at the end; none for none. */
export function named(why, files) {
  const lines = files.length ? [`${why}: ${files.length}:`] : [];
  for (const [i, f] of files.entries()) {
    const name = basename(f, '.test.js'), more = ` and ${files.length - i} more`;
    if (lines.at(-1).length + name.length + more.length + 4 > WIDTH) {
      if (lines.length === 3) return [...lines.slice(0, 2), lines[2] + more];
      lines.push('  ');
    }
    lines[lines.length - 1] += ` ${name}`;
  }
  return lines;
}

/** The warning when a PR of these changed `paths` carries the tests' times beside work of its own, else none: every branch that did clashed with the next. */
export const timesCarried = (paths) => (paths.includes('scripts/test-times.json') && paths.some((p) => p !== 'scripts/test-times.json' && !/^(docs|changes)\//.test(p))
  ? ['TAKE IT OUT: scripts/test-times.json is refreshed by a PR of its own (git checkout origin/main -- scripts/test-times.json)'] : []);

/** The PR body's "Not checked" section or list, or else the lines that say something was not checked or seen. */
export function notChecked(body) {
  const lines = body.split(/\r?\n/);
  const label = /^\s*(#+\s*|\*\*)?(what (was|is) )?not (checked|verified|seen|tried|done)\b/i;
  const start = lines.findIndex((l) => label.test(l) && (/^\s*(#|\*\*)/.test(l) || /:\s*$/.test(l)));
  if (start >= 0) {
    const headed = /^\s*(#|\*\*)/.test(lines[start]);
    const rest = lines.slice(start + 1);
    while (rest.length && !rest[0].trim()) rest.shift();
    const end = rest.findIndex((l) => (headed ? /^\s*(#|\*\*)/.test(l) : !/^\s*([-*]|\d+\.)\s|^\s+\S/.test(l)));
    return [lines[start].split(':').slice(1).join(':').replace(/\*\*/g, ''), ...rest.slice(0, end < 0 ? rest.length : end)]
      .map((l) => l.trim()).filter(Boolean);
  }
  return lines.filter((l) => /\bnot (checked|verified|seen|tried)\b/i.test(l)).map((l) => l.trim());
}

/** The warning when `branch`'s worktree holds commits that the PR's `head` has not, else none. `git(...args)` gives git's output. */
export function unpushed(git, branch, head) {
  const held = git('worktree', 'list', '--porcelain').split('\n').includes(`branch refs/heads/${branch}`);
  const ahead = held ? Number(git('rev-list', '--count', `${head}..refs/heads/${branch}`)) : 0;
  return ahead ? [`NOT PUSHED: the worktree of ${branch} is ${ahead} commit${ahead === 1 ? '' : 's'} ahead of the PR's head`] : [];
}

/**
 * The report: the `head` lines, then each section (`[title, lines, keep]`; one line sits beside its title). At most
 * MAX_LINES: the longest sections are cut first, a `keep` one only after all the others, each saying how many lines it
 * left out.
 */
export function report({ head, sections }) {
  const longest = Math.max(...sections.map(([, l]) => l.length), 1);
  let cap = longest;
  let kept = longest;
  const build = () => [...head, ...sections.flatMap(([title, lines, keep]) => {
    if (lines.length <= 1) return [`${title}: ${lines[0] ?? 'none'}`];
    const most = keep ? kept : cap;
    const shown = lines.length > most ? [...lines.slice(0, most - 1), `... ${lines.length - most + 1} more`] : lines;
    return [`${title}:`, ...shown.map((l) => `  ${l}`)];
  })].map((l) => (l.length > WIDTH ? `${l.slice(0, WIDTH - 3)}...` : l));
  let out = build();
  while (out.length > MAX_LINES && (cap > 2 || kept > 2)) {
    if (cap > 2) cap -= 1;
    else kept -= 1;
    out = build();
  }
  return out.slice(0, MAX_LINES);
}
