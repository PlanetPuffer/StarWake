// How long a destroyer lasts against one pilot, alone, from the first hit, and what is shot off it before its end (tests/destroyerduel.js). For a change to its hull, shield or parts.
//   node tests/tools/destroyerduel.mjs [--navies hegemony,compact] [--hands weak,average,good] [--guns pulse,scatter] [--seconds seeker,flak] [--seeds 24] [--from 1] [--sector 8] [--drones 1] [--hull 1.5] [--shield 1]
//     [--gear half|full] (all of a whole ship, tests/gearkit.js) [--unheld 1] (its hull as if it never hardened)
// Each of `--guns` alone, or each of `--seconds` alone, no gun. `--drones 1`: the hands shoot at whatever is nearest, its drones too. `--hull`, `--shield`: its own times these.
import { holdSlot } from '../../scripts/test-slots.mjs';
import { duel } from '../destroyerduel.js';
import { unheld } from '../gearkit.js';

await holdSlot();
const o = { navies: 'hegemony,compact', hands: 'weak,average,good', guns: 'pulse', seconds: '', seeds: 24, from: 1, sector: 8, drones: 0, hull: 1, shield: 1 };
for (let i = 2; i < process.argv.length; i += 2) o[process.argv[i].slice(2)] = process.argv[i + 1];
if (Number(o.unheld)) unheld();
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, arms = o.seconds ? o.seconds.split(',').map((second) => ({ second })) : o.guns.split(',').map((gun) => ({ gun }));
console.log(`sector ${o.sector}, seeds ${o.from} to ${Number(o.from) + Number(o.seeds) - 1}${Number(o.drones) ? ', drones shot at too' : ''}`);
for (const navy of o.navies.split(',')) for (const arm of arms) for (const hands of o.hands.split(',')) {
  const rs = Array.from({ length: Number(o.seeds) }, (_, i) => duel({ navy, hands, ...arm, seed: Number(o.from) + i, sector: Number(o.sector), drones: Boolean(Number(o.drones)), gear: o.gear, hull: Number(o.hull), shield: Number(o.shield) }));
  const took = rs.map((r) => r.took).sort((a, b) => a - b), lost = (does) => rs.filter((r) => r.off.includes(does)).length, parts = ['gun', 'dish', 'rack', 'engine', 'plate'].filter(lost).map((d) => `${d} ${lost(d)}`);
  console.log(`${`${navy} ${o.gear ?? arm.gun ?? arm.second} ${hands}`.padEnd(30)} ${mean(took).toFixed(1).padStart(6)} s, middle ${took[took.length >> 1].toFixed(1)} (${took[0].toFixed(1)} to ${took.at(-1).toFixed(1)}), ${rs.filter((r) => r.down).length} of ${rs.length} down; fights it lost any part in ${rs.filter((r) => r.off.length).length} (${parts.join(', ')}); harm a minute ${((60 * mean(rs.map((r) => r.lost))) / mean(rs.map((r) => r.t))).toFixed(0)}`);
}
