// The pure parts of scripts/check-pr.mjs, covered by tests/checkpr.test.js.
import { basename, posix } from 'node:path';
import { isPerf } from './test-queue-lib.mjs';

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
  text.split('\n').filter((l) => /co-authored-by|generated with/i.test(l)).map((l) => `${where}: ${l.trim()}`));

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
 * The changed lines that move a difficulty band or a performance limit: every line of tests/curve*.js and
 * tests/squadbands.js; in tests/curvekit.js the BANDS block (`ranges`: `{old, new}` line ranges) and assertions; in the
 * timing tests, tests/benchkit.js and bench/, constants in capitals and assertions. Comments and blanks are left out.
 */
export function limitChanges(changes, ranges = {}) {
  const limit = /\bassert\b|\bconst\s+[A-Z][A-Z0-9_]+\s*=/;
  return changes.filter(({ file, sign, line, text }) => {
    if (/^\s*(\/\/|\/?\*|$)/.test(text)) return false;
    if (file === 'tests/curvekit.js') {
      const range = sign === '-' ? ranges.old : ranges.new;
      return (!!range && line >= range[0] && line <= range[1]) || /\bassert\b/.test(text);
    }
    if (/^tests\/(curve[^/]*|squadbands)\.js$/.test(file)) return true;
    return (file === 'tests/benchkit.js' || file.startsWith('bench/') || (file.startsWith('tests/') && isPerf(file))) && limit.test(text);
  }).map(({ file, sign, text }) => `${file} ${sign}${text}`);
}

const imports = (source, dir) => [...source.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)['"](\.{1,2}\/[^'"]+)['"]/g)]
  .map((m) => posix.normalize(posix.join(dir, m[1])));
const isSlow = (file) => isPerf(file) || /^tests\/curve[^/]*\.test\.js$/.test(file);

/**
 * The tests to run for a change: every changed test file, then up to `cap` of those of `sources` (`{path: text}`) that
 * import a changed file, the ones importing most of them and least else first. The curve and timing tests take minutes
 * and are only named (`slow`).
 */
export function relatedTests(sources, changed, changedTests, cap) {
  const importers = Object.entries(sources).filter(([f]) => !changedTests.includes(f)).map(([f, text]) => {
    const all = imports(text, posix.dirname(f));
    return { f, hits: all.filter((i) => changed.includes(i)).length, all: all.length };
  }).filter((t) => t.hits).sort((a, b) => b.hits - a.hits || a.all - b.all || a.f.localeCompare(b.f));
  const found = importers.map((t) => t.f);
  const quick = found.filter((f) => !isSlow(f));
  return { run: [...changedTests.filter((f) => !isSlow(f)), ...quick.slice(0, cap)], capped: Math.max(0, quick.length - cap), slow: [...changedTests, ...found].filter(isSlow) };
}

/** The PR body's "Not checked" section, or else the lines that say something was not checked or seen. */
export function notChecked(body) {
  const lines = body.split(/\r?\n/);
  const label = /^\s*(#+\s*|\*\*)?(what (was|is) )?not (checked|verified|seen|done)\b/i;
  const start = lines.findIndex((l) => /^\s*(#+|\*\*)/.test(l) && label.test(l));
  if (start >= 0) {
    const rest = lines.slice(start + 1);
    const end = rest.findIndex((l) => /^\s*(#|\*\*)/.test(l));
    return [lines[start].split(':').slice(1).join(':').replace(/\*\*/g, ''), ...rest.slice(0, end < 0 ? rest.length : end)]
      .map((l) => l.trim()).filter(Boolean);
  }
  return lines.filter((l) => /\bnot (checked|verified|seen)\b/i.test(l)).map((l) => l.trim());
}

/**
 * The report: the `head` lines, then each section (`[title, lines]`; one line sits beside its title). At most MAX_LINES:
 * the longest sections are cut first, each saying how many lines it left out.
 */
export function report({ head, sections }) {
  let cap = Math.max(...sections.map(([, l]) => l.length), 1);
  const build = () => [...head, ...sections.flatMap(([title, lines]) => {
    if (lines.length <= 1) return [`${title}: ${lines[0] ?? 'none'}`];
    const shown = lines.length > cap ? [...lines.slice(0, cap - 1), `... ${lines.length - cap + 1} more`] : lines;
    return [`${title}:`, ...shown.map((l) => `  ${l}`)];
  })].map((l) => (l.length > WIDTH ? `${l.slice(0, WIDTH - 3)}...` : l));
  let out = build();
  while (out.length > MAX_LINES && cap > 2) {
    cap -= 1;
    out = build();
  }
  return out.slice(0, MAX_LINES);
}
