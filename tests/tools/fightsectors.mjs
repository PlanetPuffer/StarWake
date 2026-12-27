// What a boss's fight pilots (tests/fightkit.js) lose to it a minute, phase by phase, at sectors of your choosing:
// the strafer who never dodges, the far one at 500 and the ace who reads every tell, each in a stock ship with a hull
// that never runs out. For a change to a boss's attacks, at the sectors its spec names. Those pilots keep 400 and 500
// off, so what waits closer in never meets them: a pilot named `ring:150` circles
// that far out, never dodging, and `ring:150:heed` boosts while a mine is after it.
//
//   node tests/tools/fightsectors.mjs [<boss>] [--sectors 6,10,14] [--pilots strafer,far,ace,ring:150] [--root <checkout>]
//
// An Organ's sound is told apart: the hull it took, and how many of those meant for them struck.
//
// `--root` is another checkout (its `tests/fightkit.js` flies its own `src`), to compare before and after. About two
// minutes a sector.
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Vector3 } from 'three';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2), opts = {};
let boss = 'ovarch';
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--')) opts[args[i].slice(2)] = args[++i];
  else boss = args[i];
}
const root = resolve(opts.root ?? join(import.meta.dirname, '../..'));
const load = (path) => import(pathToFileURL(join(root, path)));
const { averaged } = await load('tests/fightkit.js');
const { difficulty } = await load('src/sim/run.js');
const { controls } = await load('tests/simkit.js');
const AXIS = new Vector3(0.3, 1, 0.2).normalize();
/** The pilot `name` asks for: a ring's (see the header), or one of fightkit.js's by name. */
function pilotOf(name) {
  const [kind, out, heed] = name.split(':');
  if (kind !== 'ring') return name;
  return {
    loadout: {},
    fly(sim, boss) {
      const off = sim.player.flight.position.clone().sub(boss.flight.position), d = off.length();
      off.divideScalar(d);
      const aimDir = new Vector3().crossVectors(AXIS, off).normalize().addScaledVector(off, (Number(out) - d) / 100).normalize();
      let after = false;
      sim.ordnance.forEachActive((o) => { if (o.kind === 'mine' && o.target === sim.player) after = true; });
      return controls(sim, { aimDir, throttle: 1, boost: heed === 'heed' && after });
    },
  };
}
const sectors = (opts.sectors ?? '6,10,14').split(',').map(Number), pilots = (opts.pilots ?? 'strafer,far,ace').split(',');

console.log(`${boss}, a minute a phase: hull lost (damage taken)`);
for (const sector of sectors) {
  for (const pilot of pilots) {
    const runs = [1, 2, 3].map((phase) => averaged(boss, phase, pilotOf(pilot), (sim) => { sim.difficulty = difficulty(sector); sim.curve = sector; }, sector)); // a checkout from before `sector` has the scale alone
    const cells = runs.map((r) => `${r.hull.toFixed(0).padStart(4)} (${r.taken.toFixed(0)})`);
    if (boss === 'organ') cells.push(`sound ${runs.map((r) => `${r.bitten.toFixed(0)} (${r.sounded.toFixed(1)} of ${r.sounds.toFixed(1)})`).join(' ')}`);
    const mean = runs.reduce((n, r) => n + r.hull, 0) / runs.length;
    console.log(`sector ${String(sector).padStart(2)}  ${pilot.padEnd(13)}  ${cells.join('  ')}   mean ${mean.toFixed(0)}`);
  }
}
