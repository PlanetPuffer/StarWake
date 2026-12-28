// How often one of the Devilfish's attacks lands on hands that dodge, taken again and again in real fights, and where you were as it missed:
// over or under it, aside, short of it or past it. For an attack that hardly ever comes, or a change to a figure of `RAY`.
//
//   node tests/tools/devilfishmiss.mjs <horns|shears|...> ['{"follows":45}' ...] [--hands average,good] [--stages 1,2,3] [--seeds 12] [--from 1] [--sector 10] [--seconds 75]
//
// A row for each set of figures (none: as they are), hands and stage: how many came at you, how many landed (of those they saw coming, and of those they
// did not), and as its horns are shut (the shears: as they cross) the middle one of: how far off you were, up or down of it, aside and ahead, in its own frame;
// the pace you left it up or down at (of its horns the first snap; `landed` counts them all); and of the misses how many were clear of it up or down, aside, too far ahead, or by it already.
import { Quaternion, Vector3 } from 'three';
import { flyBoss } from '../bossquarrykit.js';
import { heeder } from '../raypilots.js';
import { RAY } from '../../src/sim/devilfishattacks.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2), option = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const [what] = args, sets = args.filter((a) => a.startsWith('{')), spec = RAY[what], was = { ...spec }, stages = option('--stages', '1,2,3').split(',').map(Number).filter((s) => s >= spec.stage);
const seeds = Number(option('--seeds', 12)), from = Number(option('--from', 1)), number = Number(option('--sector', 10)), seconds = Number(option('--seconds', 75));
const middle = (list) => (list.length ? [...list].sort((a, b) => a - b)[list.length >> 1].toFixed(0) : '-'), share = (list, f = (a) => a.hit) => `${list.length ? ((100 * list.filter(f).length) / list.length).toFixed(0) : '-'}%`;
for (const set of sets.length ? sets : ['{}']) for (const hands of option('--hands', 'average,good').split(',')) for (const stage of stages) {
  Object.assign(spec, was, JSON.parse(set));
  const all = [];
  let flown = 0, taken = 0;
  for (let seed = from; seed < from + seeds; seed++) {
    let act = null, one = null, fly = null;
    const hold = (n) => (fly = heeder(hands)(n));
    const { flown: t, taken: took } = flyBoss({ boss: 'devilfish', number, wing: 0, mates: 0, tier: 'regular', hands: hold, seed, roster: seed, seconds, level: hands === 'good' ? 5 : 3, watch(sim, events) {
      const b = sim.boss, me = sim.player.flight;
      if (!b?.alive) return;
      const { ai } = b;
      [b.phase, b.dmg.hull, ai.wrapped, ai.owes] = [stage, b.dmg.hullMax * [1, 0.55, 0.25][stage - 1], true, false];
      for (const p of b.parts) p.dmg.hull = p.dmg.hullMax;
      if (!ai.act) ai.next = what;
      if (ai.act !== act && ai.act?.what === what && ai.act.mode !== 'set') all.push(one = { hit: false, saw: null, off: b.flight.position.distanceTo(me.position) });
      if (ai.act?.mode !== 'set') act = ai.act;
      if (one && events.some((e) => e.type === 'ray' && !e.mate && ((e.what === 'hit' && e.of === what) || (what === 'horns' && e.what === 'held')))) one.hit = true;
      if (one && act?.what === what && act.mode === 'do') one.saw ??= fly.notes();
      if (one && !one.at && act?.what === what && act.mode === 'do' && act.t >= (spec.shuts ?? 0)) {
        one.at = me.position.clone().sub(b.flight.position).applyQuaternion(new Quaternion().copy(b.flight.quaternion).conjugate());
        if (act.ghost) one.off2 = Math.abs(me.position.y - act.ghost.position.y);
        one.up = Math.abs(new Vector3().copy(me.velocity).sub(b.flight.velocity).y);
      }
    } });
    flown += t; taken += took;
  }
  const missed = all.filter((a) => !a.hit && a.at), why = (f) => share(missed, f), far = (a) => (spec.ahead ?? spec.reach) + 6;
  console.log(`${hands} stage ${stage} ${set}: ${all.length} came, ${share(all)} landed (seen ${share(all.filter((a) => a.saw))}, unseen ${share(all.filter((a) => !a.saw))}); begun ${middle(all.map((a) => a.off))} off, ${(60 * taken / flown).toFixed(0)} taken a minute\n    missed: ${middle(missed.map((a) => Math.abs(a.at.y)))} up or down, ${middle(missed.map((a) => Math.abs(a.at.x)))} aside, ${middle(missed.map((a) => -a.at.z))} ahead, ${middle(missed.map((a) => a.off2))} over or under its aim, leaving at ${middle(missed.map((a) => a.up))}; clear of it by height ${why((a) => Math.abs(a.at.y) > (spec.thick ?? spec.width) + 6)}, aside ${why((a) => Math.abs(a.at.x) > (spec.half ?? 300) + 6)}, too far ahead ${why((a) => -a.at.z > far(a))}, by it already ${why((a) => a.at.z > -20)}`);
}
