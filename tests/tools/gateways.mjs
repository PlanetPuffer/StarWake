// Whether each of the Gate's attacks has its way out for every stock ship, and how near the edge its figures are: taken at a pilot from every
// side, one who flies on and one who takes the way out (tests/gateways.js WAYS_OUT, no boost). For a change to a figure of an attack or its fire.
//
//   node tests/tools/gateways.mjs <attack> [--late 0.3] [--ships mattock,wayfarer|all] [--stage n] [--boost] [--form hollow|filled]
//
// A row for each ship: of 12 cases, how many who fly on are hit (what it takes of them, on average), how many who take the way out are, and which cases those are (side/throttle).
import { ATTACKS, SHIPS, SIDES, attacked, gate } from '../gateways.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const [what, ...rest] = process.argv.slice(2), option = (name, or) => (rest.includes(name) ? rest[rest.indexOf(name) + 1] : or);
const row = ATTACKS[what], stage = Number(option('--stage', row.likes.findIndex((l) => l > 0) + 1)), late = Number(option('--late', 0.3)), ships = option('--ships', 'mattock,wayfarer');
for (const ship of ships === 'all' ? Object.keys(SHIPS) : ships.split(',')) {
  let n = 0, hit = 0, took = 0, out = 0, never = 0, sooner = Infinity;
  const where = [];
  SIDES.forEach((side, i) => { for (const throttle of [0, 1]) {
    const go = (o) => attacked(gate({ at: side.clone().multiplyScalar(((row.near ?? 900) + (row.far ?? 1300)) / 2), stage, ship, seed: 5 + i }), what, { throttle, out: o, late, form: option('--form', null), boost: rest.includes('--boost') }), a = go(false), b = go(true);
    n++;
    never += a.began === null || b.began === null;
    hit += a.landed;
    took += a.lost;
    out += b.landed;
    sooner = Math.min(sooner, a.warned ?? Infinity);
    if (b.landed || !a.landed) where.push(`${i}/${throttle}${a.landed ? '' : ' missed'}${b.landed ? ` ${(100 * b.lost).toFixed(0)}` : ''}`);
  } });
  console.log(`${what} ${ship.padEnd(11)} flies on: hit ${hit}/${n}, ${(100 * took / n).toFixed(0)}%, soonest ${sooner.toFixed(2)} s; way out: hit ${out}/${n}`, never ? `never came ${never}` : '', where.join(', '));
}
