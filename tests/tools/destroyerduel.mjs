// How long a destroyer lasts against one pilot, alone, from the first hit, and what is shot off it before its end (tests/destroyerduel.js). For a change to its hull, shield or parts.
//   node tests/tools/destroyerduel.mjs [--navies hegemony,compact] [--hands weak,average,good] [--guns pulse,scatter] [--seconds seeker,flak] [--seeds 24] [--from 1] [--sector 8] [--drones 1] [--hull 1.5] [--shield 1] [--hunts 1] [--start 350] [--work 1]
// Each of `--guns` alone, or each of `--seconds` alone, no gun. `--drones 1`: the hands shoot at whatever is nearest, its drones too. `--hull`, `--shield`: its own times these. `--hunts 1`: the hand runs it down and brakes for it, as one
// that does a sector (handskit.js). `--work 1`: what curvekit.js's DESTROYER_WORK is measured by, a whole fight's seconds for 100 of soak: a gunboat's, a frigate's, its navy's cruiser's and its own, and its over their mean;
// it takes --navies, --hands, --seeds, --from, --hunts and --start alone, and the average hand unless told. `--start`: how far off each fight begins.
import { holdSlot } from '../../scripts/test-slots.mjs';
import { duel, workOf } from '../destroyerduel.js';

await holdSlot();
const o = { navies: 'hegemony,compact', hands: 'weak,average,good', guns: 'pulse', seconds: '', seeds: 24, from: 1, sector: 8, drones: 0, hull: 1, shield: 1, hunts: 0, start: 350, work: 0 };
const given = process.argv.slice(2).filter((_, i) => i % 2 === 0).map((a) => a.slice(2)), WORK_TAKES = ['work', 'navies', 'hands', 'seeds', 'from', 'hunts', 'start'];
for (let i = 2; i < process.argv.length; i += 2) o[process.argv[i].slice(2)] = process.argv[i + 1];
if (Number(o.work) && !given.includes('hands')) o.hands = 'average'; // whose time the model tells, and the weak one never brings a gunboat down
const ignored = Number(o.work) ? given.filter((g) => !WORK_TAKES.includes(g)) : [];
if (ignored.length) throw new Error(`--work 1 does not take --${ignored.join(', --')}`);
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, arms = o.seconds ? o.seconds.split(',').map((second) => ({ second })) : o.guns.split(',').map((gun) => ({ gun }));
console.log(`sector ${o.sector}, seeds ${o.from} to ${Number(o.from) + Number(o.seeds) - 1}${Number(o.drones) ? ', drones shot at too' : ''}`);
const seeds = Array.from({ length: Number(o.seeds) }, (_, i) => Number(o.from) + i), hunts = Boolean(Number(o.hunts)), start = Number(o.start);
for (const navy of Number(o.work) ? o.navies.split(',') : []) for (const hands of o.hands.split(',')) {
  const { takes, factor } = workOf(navy, seeds, { hands, hunts, start });
  console.log(`${navy} ${hands}: seconds for 100 of soak: ${Object.entries(takes).map(([role, s]) => `${role} ${s.toFixed(2)}`).join(', ')}; its work ${factor.toFixed(2)} of what it says`);
}
for (const navy of Number(o.work) ? [] : o.navies.split(',')) for (const arm of arms) for (const hands of o.hands.split(',')) {
  const rs = seeds.map((seed) => duel({ navy, hands, hunts, start, ...arm, seed, sector: Number(o.sector), drones: Boolean(Number(o.drones)), hull: Number(o.hull), shield: Number(o.shield) }));
  const took = rs.map((r) => r.took).sort((a, b) => a - b), lost = (does) => rs.filter((r) => r.off.includes(does)).length, parts = ['gun', 'dish', 'rack', 'engine', 'plate'].filter(lost).map((d) => `${d} ${lost(d)}`);
  console.log(`${`${navy} ${arm.gun ?? arm.second} ${hands}`.padEnd(30)} ${mean(took).toFixed(1).padStart(6)} s, middle ${took[took.length >> 1].toFixed(1)} (${took[0].toFixed(1)} to ${took.at(-1).toFixed(1)}), ${rs.filter((r) => r.down).length} of ${rs.length} down; fights it lost any part in ${rs.filter((r) => r.off.length).length} (${parts.join(', ')}); harm a minute ${((60 * mean(rs.map((r) => r.lost))) / mean(rs.map((r) => r.t))).toFixed(0)}`);
}
