// What hurts you in the attack on your base, for one hand: the harm a minute by who did it, that of the last 15 s of those shot down and who hit them last, and how each fight ended. Beside tests/tools/basefight.mjs, which says how often it is won.
//
//   node tests/tools/baseharm.mjs <bloom|navy> <weak|average|good> <raid|assault|siege> <sector> <seeds, 1-12> [ground|space|both]
//
// The usual base of that sector. A role marked `(brood)` was borne by the Crescent, `(woken)` woken by it; `gone`: the one who fired is no more; `none`: nobody's shot (a crash, fire, the ground), and near the great ship `by its hull`.
import { flyBaseFight } from '../basepilots.js';
import { usualAt } from '../basefightkit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

const [by, hands, size, at, range, kind = 'space'] = process.argv.slice(2), sector = Number(at), [from, to] = (range ?? '').split('-').map(Number);
if (!['bloom', 'navy'].includes(by) || !['weak', 'average', 'good'].includes(hands) || !['raid', 'assault', 'siege'].includes(size) || !(sector >= 5) || !(to >= from) || !['ground', 'space', 'both'].includes(kind)) throw new Error('usage: node tests/tools/baseharm.mjs <bloom|navy> <weak|average|good> <raid|assault|siege> <sector> <seeds, 1-12> [ground|space|both]');
await holdSlot();

const all = {}, last = {}, final = {}, ends = [];
let minutes = 0, dead = 0;
/** Who has just hurt you in `sim`. */
function whoHurt(sim) {
  const { at: when, by: id } = sim.hurtYou, now = when >= sim.time - 0.03, e = now ? sim.enemies.find((o) => o.id === id) : null, ship = sim.crescent;
  if (e) return `${e.role}${ship?.raiders.includes(e) ? ' (woken)' : ship?.pack.born.some((b) => b.ship === e) ? ' (brood)' : ''}`;
  if (now) return 'gone';
  const great = sim.baseFight.cruiser;
  return great?.alive && great.flight.position.distanceTo(sim.player.flight.position) < great.radius ? 'by its hull' : 'none';
}
for (let seed = from; seed <= to; seed++) {
  let had = null;
  const took = [], fight = flyBaseFight({ base: usualAt(sector), hands, size, sector, seed, kind, comes: by === 'navy' ? null : by, watch(sim) {
    const { hull, shield } = sim.player.dmg, now = hull + shield;
    if (had !== null && now < had - 1e-6) took.push([sim.time, whoHurt(sim), had - now]);
    had = now;
  } });
  for (const [t, who, harm] of took) {
    all[who] = (all[who] ?? 0) + harm;
    if (fight.died && t > took.at(-1)[0] - 15) last[who] = (last[who] ?? 0) + harm;
  }
  minutes += fight.seconds / 60;
  if (fight.died && took.length) final[took.at(-1)[1]] = (final[took.at(-1)[1]] ?? 0) + 1;
  dead += Number(fight.died);
  ends.push(`${seed}: ${fight.won ? 'won' : fight.died ? 'shot down' : 'fell'} ${Math.round(fight.seconds)} s`);
}
const told = (sums, n) => Object.entries(sums).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([who, harm]) => `${who} ${(harm / n).toFixed(1)}`).join(', ');
console.log(`${by} ${size}, ${hands}, sector ${sector}, ${kind}: won ${ends.filter((e) => e.includes('won')).length} of ${ends.length}`);
console.log(`    a minute (${(Object.values(all).reduce((a, b) => a + b, 0) / minutes).toFixed(0)}): ${told(all, minutes)}`);
if (dead) console.log(`    the last 15 s of the ${dead} shot down: ${told(last, dead)}; the last hit by: ${Object.entries(final).map(([who, n]) => `${who} ${n}`).join(', ')}`);
console.log(`    ${ends.join(', ')}`);
