// Whether each of the Devilfish's attacks has its way out, and how near the edge its figures are: taken at a pilot from every side, one
// who holds their course and one who takes the way out (tests/raykit.js WAYS_OUT, no boost). For a change to a figure of `RAY`.
//
//   node tests/tools/devilfishways.mjs <attack> ['{"fix":0.8,"speed":520}' ...]
//
// A row for each set of figures (none: as they are): of 24 cases, how many who hold their course are hit, how many who take the way out
// are (the hull that cost them, on average), and which cases those are (side/throttle).
import { RAY, SIDES, attacked, ray } from '../raykit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const [what, ...sets] = process.argv.slice(2), was = { ...RAY[what] };
for (const set of sets.length ? sets : ['{}']) {
  Object.assign(RAY[what], was, JSON.parse(set));
  let hit = 0, out = 0, n = 0, lost = 0, never = 0, twice = 0;
  const where = [];
  for (const base of [5, 15]) SIDES.forEach((at, i) => { for (const throttle of [0, 0.7]) {
    const go = (o, stage) => attacked(ray({ at, stage, seed: base + i }), what, { throttle, out: o, extra: what === 'horns' ? { holds: false } : {} });
    const st = what === 'wrap' ? 3 : RAY[what].stage;
    const a = go(false, st), b = go(true, st), c = RAY[what].stage === 1 && what !== 'horns' ? go(true, 3) : b;
    n++; hit += a.landed; never += a.began === null; twice += a.hits > 1; out += b.landed || c.landed; lost += Math.max(b.lost, c.lost); if (b.landed || c.landed) where.push(`${i}/${throttle}`);
  } });
  console.log(what, set, `held hit ${hit}/${n}, out hit ${out}/${n} (${(lost / n).toFixed(0)})`, never ? `never ${never}` : '', twice ? `twice ${twice}` : '', where.join(' '));
}
