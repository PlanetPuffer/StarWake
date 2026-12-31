// What scripts/bands.mjs runs and reads: tests/bands.test.js.
import { pieces, secondsOf } from './ci-lib.mjs';

const BAND = /^(curve.*|bloomspace|territorywaves)\.test\.js$/;

/** The difficulty band files among `names`, those of tests/. */
export const bandFiles = (names) => names.filter((f) => BAND.test(f)).sort().map((f) => `tests/${f}`);

/** `files` in at most `n` sets of about the same time by `times` (scripts/test-times.json): the longest first, each to the set with least. */
export function bandSets(files, times, n = 4) {
  const took = secondsOf(files, times), seconds = (f) => pieces([f], times).reduce((sum, p) => sum + took(p), 0);
  const sets = Array.from({ length: Math.min(n, files.length) }, () => ({ total: 0, files: [] }));
  for (const f of [...files].sort((a, b) => seconds(b) - seconds(a))) {
    const least = sets.reduce((a, b) => (b.total < a.total ? b : a));
    least.total += seconds(f);
    least.files.push(f);
  }
  return sets.map((s) => s.files);
}

/** A failure as node's spec reporter writes it under "failing tests": `test at`, its name, then the error. */
function failure(block) {
  const [where, title, ...said] = block.split('\n');
  const frame = said.map((l) => /\/(tests\/[^):]+):(\d+):\d+\)?$/.exec(l)).find(Boolean);
  return {
    name: title.replace(/^\s*✖ /, '').replace(/ \([\d.]+ms\)$/, ''),
    at: frame ? `${frame[1]}:${frame[2]}` : where.replace(/:\d+$/, ''),
    says: said[0]?.trim() ?? '',
  };
}

/** What `npm run remote -- testfiles` printed, a set each: `{ pass, fail, failed: [{ name, at, says }] }`, the counts null where a set gave none. */
export function readBands(said) {
  return said.split(/^=== testfiles .*===$/m).slice(1).map((set) => {
    const count = (word) => {
      const all = [...set.matchAll(new RegExp(`^ℹ ${word} (\\d+)$`, 'gm'))];
      return all.length ? all.reduce((sum, m) => sum + Number(m[1]), 0) : null;
    };
    const pass = count('pass');
    return {
      pass,
      fail: pass === null ? null : count('fail') + (count('cancelled') ?? 0),
      failed: set.split(/^test at /m).slice(1).map(failure),
    };
  });
}
