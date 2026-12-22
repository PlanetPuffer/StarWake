// How often the radio repeats itself, for a change to its lines (src/sim/voices/lines.js) or its numbers (src/sim/radio.js), in
// a few seconds: careers of ten runs replayed through the real radio (tests/radiokit.js, which says what is recorded and
// what is assumed; tests/radiorepeat.test.js holds the targets and stays the authority).
//
//   node tests/tools/radiorepeat.mjs [careers]     (200 by default)
//
// Each block: the lines said in ten runs, how many a minute with a wing, those said before in their own run, and those said
// before in the ten; then the lines by call. The targets in ten ordinary runs: none in a run, at most 6 over the
// ten (32 in deep play), and two lines in three plain (before the overhaul of 2026-12-21: 223 lines, 100 and 187; deep play 483, 282 and 442). For what a run really
// sounds like, fly some: tests/tools/radiorun.mjs.
import { REACH, career, repeats } from '../radiokit.js';

const careers = Number(process.argv[2] ?? 200);
for (const [name, reach] of Object.entries(REACH)) {
  const flown = Array.from({ length: careers }, (_, i) => career(500 + i, reach));
  const sum = { said: 0, inRun: 0, overall: 0, arrivals: 0, plain: 0 }, calls = {};
  for (const c of flown) {
    for (const [k, n] of Object.entries(repeats(c.runs))) sum[k] += n;
    for (const l of c.runs.flat()) calls[l.what] = (calls[l.what] ?? 0) + 1;
  }
  const minutes = flown.reduce((n, c) => n + c.seconds, 0) / 60, sectors = flown.reduce((n, c) => n + c.sectors, 0);
  const mean = (n) => (n / careers).toFixed(1);
  console.log(`${name} (to sector ${reach.join(' to ')}), ${careers} careers of ten runs, ${(sectors / careers / 10).toFixed(1)} sectors a run with a wing`);
  console.log(`  said ${mean(sum.said)}, ${(sum.said / minutes).toFixed(1)} a minute, ${(sum.said / sectors).toFixed(1)} a sector; said before in its run ${mean(sum.inRun)}, in the ten ${mean(sum.overall)}`);
  console.log(`  arrivals that were the last one again: ${mean(sum.arrivals)}; plain talk ${((100 * sum.plain) / sum.said).toFixed(0)}% of what was said`);
  console.log(`  ${Object.entries(calls).sort((a, b) => b[1] - a[1]).map(([what, n]) => `${what} ${mean(n)}`).join(', ')}`);
}
