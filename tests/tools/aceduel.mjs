// The bounty ace (docs/superpowers/specs/2026-12-21-bounty-ace-design.md) in the rivals' duel (tests/rivalkit.js), by
// sector, for tuning its numbers in under a minute; tests/aces.test.js holds the terms and stays the authority.
//
//   node tests/tools/aceduel.mjs [sectors] [--seeds N] [--level 1|3|5] [--still] [--away] [--sector]
//   e.g. node tests/tools/aceduel.mjs 4,8,12,15
//
// Each row: the ace's hull, the median, 10th and 90th percentile seconds to down it alone (cut at 120 s), how many of the
// seeds passed 60 and 90 s, and what it lands a second (over 8 seeds, at its sector's damage). --level flies a lighter
// pilot against it (rivalkit.js duel): 1 with nothing upgraded, 3 half upgraded, 5 (the default) the reference pilot.
// --still flies it without its dodge; --away adds what it lands while the pilot flies on, neither turning to it nor
// firing (as when busy with its wave: it never dodges then). --sector adds the ace's work (its hull and shield
// against the reference pilot's gun, a bulwark's lift left out) and what it lands beside its sector's plain waves, as
// the curve model has them (tests/curvekit.js cost; no boss, no territory).
import { aceOf, duel } from '../rivalkit.js';
import { cost, groupCost, pilot, sectorWaves } from '../curvekit.js';
import { difficulty, waveCount } from '../../src/sim/run.js';
import { aceHull } from '../../src/sim/world.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const option = (name, or) => (args.includes(name) ? Number(args[args.indexOf(name) + 1]) : or);
const seeds = Array.from({ length: option('--seeds', 48) }, (_, i) => i + 1);
const sectors = (args[0] && !args[0].startsWith('--') ? args[0] : '2,3,4,8,12,15').split(',').map(Number);
const dodge = !args.includes('--still'), level = option('--level', 5);
for (const n of sectors) {
  const kills = seeds.map((s) => duel(aceOf(n, s), { seed: s, seconds: 120, dodge, level }).kill ?? Infinity).sort((a, b) => a - b);
  const lands = seeds.slice(0, 8).map((s) => duel(aceOf(n, s), { seed: s, seconds: 60, deep: true, dodge, level }).dealt);
  const landed = lands.reduce((a, b) => a + b, 0) / lands.length;
  const over = (cap) => kills.filter((k) => k > cap).length;
  const at = (q) => kills[Math.floor(kills.length * q)].toFixed(1);
  console.log(`sector ${n} ${aceOf(n, 1).role}: median ${at(0.5)} s (p10 ${at(0.1)}, p90 ${at(0.9)}, past 60 s ${over(60)}, 90 s ${over(90)} of ${seeds.length}), lands ${landed.toFixed(1)} a second`);
  if (args.includes('--away')) {
    const away = seeds.slice(0, 8).map((s) => duel(aceOf(n, s), { seed: s, seconds: 60, deep: true, dodge, level, aim: false }).dealt);
    console.log(`  left alone it lands ${(away.reduce((a, b) => a + b, 0) / away.length).toFixed(1)} a second`);
  }
  if (!args.includes('--sector')) continue;
  const you = pilot(5, 5, null, 'rail'), waves = sectorWaves(n, { kind: you.kind }), { work, threat } = cost(n, you, { waves });
  const { role } = aceOf(n, 1), its = groupCost({ role, count: 1, side: 'rogue' }, you.kind).soak * aceHull(role, n) * difficulty(n).hull;
  const wave = work / waveCount(n), pct = (a, b) => `${((100 * a) / b).toFixed(0)}%`;
  console.log(`  its work ${its.toFixed(0)}, ${pct(its, wave)} of a wave's ${wave.toFixed(0)} and ${pct(its, work)} of the sector's waves' ${work.toFixed(0)}; its ${landed.toFixed(1)} a second ${pct(landed, threat)} of a full field's ${threat.toFixed(1)}`);
}
