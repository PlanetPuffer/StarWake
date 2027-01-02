// What a navy's destroyer (src/sim/destroyerwaves.js) costs in the ordinary sectors it comes to: the same sectors flown with it and without, of those alone that have one: won, hull and shield lost a minute, and the
// time and harm of the very wave it comes in and without, which is what says that a destroyer is no harder than what it replaces (the curve's model does not know of them). For a change to its weight, hull, attacks or odds. The design's line (docs/superpowers/specs/2026-12-31-destroyers-design.md, 3): no wave over 10% harder.
//   node tests/tools/destroyersectors.mjs [--navies hegemony,compact] [--sectors 5,8,12] [--hands weak,average,good] [--seeds 100] [--from 1] [--guns pulse] [--beside bloom|navy] (a border with the Bloom, or between the two navies: any one of --navies) [--wing 3] (a squadron sector of so many places) [--idle] (one who sits off and shoots at nobody)
import { holdSlot } from '../../scripts/test-slots.mjs';
import { flySector, sectorSim, wavesWithIt } from '../destroyersectorkit.js';

await holdSlot();
const args = process.argv.slice(2), idle = args.includes('--idle');
const opt = (name, value) => { const i = args.indexOf(`--${name}`); return i < 0 ? value : args[i + 1]; };
const sum = (a) => a.reduce((x, y) => x + y, 0), mean = (a) => sum(a) / Math.max(1, a.length), N = Number(opt('seeds', 100)), FROM = Number(opt('from', 1)), space = { beside: opt('beside', null), wing: Number(opt('wing', 0)) };
/** The middle and the 95 in 100 bounds of with over without, by drawing the fights anew 400 times. */
function ratio(pairs) {
  const of = (ps) => sum(ps.map((p) => p[0])) / sum(ps.map((p) => p[1]));
  let x = 12345;
  const next = () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648;
  const all = Array.from({ length: 400 }, () => of(pairs.map(() => pairs[Math.floor(next() * pairs.length)]))).sort((a, b) => a - b);
  return `${of(pairs).toFixed(2)} (${all[10].toFixed(2)} to ${all[389].toFixed(2)})`;
}
for (const navy of opt('navies', 'hegemony,compact').split(',')) for (const number of opt('sectors', '5,8,12').split(',').map(Number)) for (const gun of opt('guns', 'pulse').split(',')) for (const hands of idle ? ['average'] : opt('hands', 'weak,average,good').split(',')) {
  const pairs = [];
  for (let seed = FROM; pairs.length < N; seed++) {
    const at = wavesWithIt(sectorSim({ ...space, navy, number, seed, destroyers: true }));
    if (at.length) pairs.push({ at, runs: [true, false].map((destroyers) => flySector({ ...space, navy, number, seed, destroyers, hands, gun, idle })) });
  }
  const of = (i, f) => pairs.map((p) => f(p.runs[i], p)), wave = (k) => (r, p) => sum(p.at.map((w) => r.waves[w][k])), share = (i, k) => `${Math.round(100 * mean(of(i, (r) => (k(r) ? 1 : 0))))}%`;
  const won = (r) => r.cleared && !r.died, rate = (i) => ((60 * sum(of(i, (r) => sum(r.waves.map((w) => w.harm))))) / sum(of(i, (r) => r.t))).toFixed(0), two = (k) => pairs.map((p) => p.runs.map((r) => wave(k)(r, p)));
  const up = of(0, (r) => r.up).flat();
  console.log(`${space.beside === 'navy' ? 'both navies' : navy}${space.beside === 'bloom' ? ' and the Bloom' : ''}${space.wing ? `, ${space.wing} beside you,` : ''} sector ${number} ${idle ? 'sits off' : hands} ${gun}: won ${share(0, won)} with, ${share(1, won)} without; lost a minute ${rate(0)}, ${rate(1)}; its wave: ${mean(of(0, wave('time'))).toFixed(0)} s, ${mean(of(1, wave('time'))).toFixed(0)} s, over ${ratio(two('time'))}; harm ${mean(of(0, wave('harm'))).toFixed(0)}, ${mean(of(1, wave('harm'))).toFixed(0)}, over ${ratio(two('harm'))}; it stood ${mean(up).toFixed(0)} s, still there ${share(0, (r) => r.stands)}; not cleared ${share(0, (r) => !r.cleared)}, ${share(1, (r) => !r.cleared)}`);
}
