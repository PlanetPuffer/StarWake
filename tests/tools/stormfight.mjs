// What each of a Storm Fort's attacks takes off a pilot a minute, phase by phase, for a change to its round or its numbers
// (src/sim/stormfortfight.js, stormwall.js). The pilots are tests/fightkit.js's, each fight begun from another side of it and
// another place, so that one lucky line does not decide it.
//
//   node tests/tools/stormfight.mjs [--pilots ace,strafer,far] [--sectors 5,8,12] [--rounds 2]
//
// Hull lost and hull and shield together, then what took it (hull and shield; "shock" a dart's wire, "crash" anything else),
// then how often each thing happened, all a minute. `--rounds`: times over the six seeds.
import { Vector3 } from 'three';
import { averaged } from '../fightkit.js';

const o = { pilots: 'ace,strafer', sectors: '5,8,12', rounds: '2' };
for (let i = 2; i < process.argv.length; i += 2) {
  const name = process.argv[i].slice(2);
  if (!(name in o) || process.argv[i + 1] === undefined) throw new Error(`${process.argv[i]}: --pilots, --sectors or --rounds, and its value`);
  o[name] = process.argv[i + 1];
}
const UP = new Vector3(0, 1, 0), add = (sums, what, n) => { sums[what] = (sums[what] ?? 0) + n; };

/** What took what `player` lost in a step, from what the fort did in it. */
function by({ boss, player }, events, storm, surged) {
  if (surged) return 'surge';
  for (const [what, name] of [['zap', 'wall'], ['speared', 'dart'], ['bolt', 'bolt']]) if (storm.includes(what)) return name;
  if (events.some((e) => e.type === 'ordnanceHit' && e.targetId === player.id)) return 'ball';
  return boss.ai.spears.some((s) => (s.mode === 'in' || s.mode === 'reel') && s.who === player) ? 'shock' : 'crash';
}

for (const pilot of o.pilots.split(',')) for (const sector of o.sectors.split(',')) for (const phase of [1, 2, 3]) {
  const thrown = {}, took = {};
  let fights = 0;
  const setup = (sim, boss) => {
    fights++;
    boss.flight.quaternion.setFromAxisAngle(UP, fights * 1.9);
    sim.player.flight.position.add(new Vector3(37 * fights - 120, 60 * Math.sin(fights * 2.1), 20 * fights));
    boss.ai.wait = 1 + 0.35 * fights;
    const drain = sim.drainEvents.bind(sim), d = sim.player.dmg;
    let had = d.hull + d.shield, struck = false;
    sim.drainEvents = () => {
      const events = drain(), storm = events.filter((e) => e.type === 'storm').map((e) => e.what), lost = had - d.hull - d.shield, hit = boss.ai.surge?.met.has(sim.player.id) ?? false;
      for (const what of storm) add(thrown, what, 1);
      if (lost > 0) add(took, by(sim, events, storm, hit && !struck), lost);
      struck = hit;
      had = d.hull + d.shield;
      return events;
    };
  };
  const all = Array.from({ length: Number(o.rounds) }, () => averaged('stormfort', phase, pilot, setup, Number(sector)));
  const mean = (k) => (all.reduce((n, a) => n + a[k], 0) / all.length).toFixed(0), say = (sums) => Object.entries(sums).map(([k, v]) => `${k} ${(v / fights).toFixed(1)}`).join(' ');
  console.log(`${pilot} sector ${sector} phase ${phase}: hull ${mean('hull')}, in all ${mean('taken')} | ${say(took)} | ${say(thrown)}`);
}
