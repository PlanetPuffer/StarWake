// Where the tanks' shells of a battle on the ground (src/sim/groundwar.js) end that were meant for a shield vehicle: at its wall of light, in a hull past it, or in the earth, a battle; for a change to a hull, a wall or how they aim.
//
//   node tests/tools/warshells.mjs [--seeds 1-16] [--seconds 200] [--side compact] [--sector 5] [--marks 2]
//
// `up` / `down`: whether the wall stood as the shell ended. With it up all but one or two in twenty should end at it: that so many did not is how a hull that reached its own wall was found (section 7d of the design). `--marks`: as in warform.mjs.
import { warSim } from '../groundwarkit.js';
import { DT, controls } from '../simkit.js';

const arg = (name, usual) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? usual : process.argv[i + 1]; };
const [from, to = from] = arg('seeds', '1-16').split('-').map(Number), seconds = Number(arg('seconds', 200)), side = arg('side', 'compact'), sector = Number(arg('sector', 5)), marks = Number(arg('marks', 2));
const ENDS = 9, ends = [new Map(), new Map()]; // an event so near where a shell was last seen (units) is its end

for (let seed = from; seed <= to; seed++) {
  const sim = warSim({ seed, role: 'push', side, sector }), { armies, field: { at } } = sim.groundFight, flying = new Map(), known = new Map();
  const u = (v) => at.u(v.ship.flight.position.x, v.ship.flight.position.z);
  sim.invincible = true;
  const end = ({ p, aim }, events) => {
    const meant = aim && known.get(aim.id);
    if (meant?.v.kind !== 'shield') return;
    let best = null, least = ENDS;
    for (const e of events) if (/^(wallHit|hit|shellLands)$/.test(e.type) && e.pos.distanceTo(p) < least) [best, least] = [e, e.pos.distanceTo(p)];
    const says = `${meant.v.wall.up ? 'up  ' : 'down'} ${{ wallHit: 'at the wall', hit: 'in a hull', shellLands: 'in the earth' }[best?.type] ?? 'nowhere seen'}`;
    ends[meant.k].set(says, (ends[meant.k].get(says) ?? 0) + 1);
  };
  for (let i = 0; i < seconds / DT; i++) {
    if (marks && i % 30 === 0) armies[1].driven.list.filter((o) => o.ship.alive).sort((p, q) => u(p) - u(q)).slice(0, marks).forEach((v) => sim.groundFight.mark(v.ship));
    armies.forEach((a, k) => { for (const v of a.driven.list) known.set(v.ship.id, { v, k }); });
    sim.step(DT, controls(sim));
    const events = sim.drainEvents(), seen = new Set();
    sim.projectiles.forEachActive((o) => {
      if (!o.kind.startsWith('cannon ')) return;
      seen.add(o);
      const was = flying.get(o);
      if (was && was.source === o.source && was.p.distanceTo(o.pos) < 10) return void was.p.copy(o.pos);
      if (was) end(was, events);
      flying.set(o, { source: o.source, p: o.pos.clone(), aim: known.get(o.source)?.v.aim?.e ?? null });
    });
    for (const [o, was] of flying) if (!seen.has(o)) { end(was, events); flying.delete(o); }
  }
}
ends.forEach((of, k) => { console.log(k ? 'at theirs' : 'at yours'); for (const [says, n] of [...of].sort((a, b) => b[1] - a[1])) console.log(`  ${(n / (to - from + 1)).toFixed(2).padStart(6)}  ${says}`); });
