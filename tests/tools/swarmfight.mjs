// The Swarm's fight by scripted hands: what each of its shapes lands on a pilot who heeds it and one who does not, what a
// whole minute of it lands phase by phase, and how long the fight lasts against the boss survey's loadouts
// (tests/bosstimekit.js), in open space, wingless.
//   node tests/tools/swarmfight.mjs [landed|minute|lasts|seen] [--sectors 5,8,12] [--seeds n] [--loadout stock,rail]
//                                  [--set '{"ram":{"damage":8}}'] [--boss carrier,prism,…] [--way surprise|four|three]
// `landed`: hull and shield lost a time the shape is flown (from its first drone leaving to its end).
// `minute`: the same a minute of whatever it chooses to fly, the half minute from the start and from each command drone's
// fall (with the drones that come to ram), the pilot not firing. `--boss`: other bosses the same way, a phase each.
// `seen`: a fight flown with the ship's own hull by the boss tests' pilot, `--share` of every hit landing (0.6: hands that dodge some): how long, who won,
// the seconds each command drone took, and how often each attack was met. `--loadout`: rail and pulse, half and stock unless told.
// Pilots (tests/swarmkit.js): `still` sits where it is and `straight` holds its course at full throttle; `round` circles it, never dodging; `heeds` answers each shape: across a
// wall's way while it lights, weaving round a ring or a Defend, across the dive's line with boost as missiles come, aside
// from the spear, away from the drill, and out of the cage's opening; it boosts those on its hull off.
import { Vector3 } from 'three';
import * as world from '../../src/sim/world.js';
import { SWARM } from '../../src/sim/droneswarm.js';
import * as boss from '../../src/sim/boss.js';
import * as ai from '../../src/sim/ai.js';
import * as run from '../../src/sim/run.js';
import * as loadout from '../../src/sim/loadout.js';
import * as progress from '../../src/sim/progress.js';
import * as guns from '../../src/sim/guns.js';
import * as flight from '../../src/sim/flight.js';
import * as tuning from '../../src/sim/tuning.js';
import * as stages from '../../src/sim/stages.js';
import { LIGHTER, LOADOUTS, bossFights } from '../bosstimekit.js';
import { DT } from '../simkit.js';
import { HANDS, STAGE, byStage, flown, swarmSim } from '../swarmkit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const opt = (name, otherwise) => { const i = args.indexOf(`--${name}`); return i < 0 ? otherwise : args[i + 1]; };
const what = args[0] && !args[0].startsWith('--') ? args[0] : 'all';
for (const [key, values] of Object.entries(JSON.parse(opt('set', '{}')))) Object.assign(SWARM[key], values); // try a number before the source is changed
const SECTORS = opt('sectors', '5,8,12').split(',').map(Number), SEEDS = Number(opt('seeds', 4));
const WAY = opt('way', 'surprise'); // which of its ways the fight goes (droneswarm.js WAYS)
const ONLY = opt('loadout', '') ? opt('loadout', '').split(',') : null;

/** Hull and shield lost to one `shape` by `hands`, flown three times over from one start. */
function lands(shape, hands, seed, sector) {
  const sim = swarmSim(seed, sector), s = sim.swarm, to = new Vector3();
  let lost = 0;
  for (let k = 0; k < 3; k++) {
    s.begin(shape, shape === 'defend' ? s.commands[k] : null);
    for (let t = 0; t < 16 && s.shape === shape; t += DT) lost += flown(sim, hands, to);
  }
  return lost / 3;
}

const mean = (fn) => { let sum = 0; for (let seed = 1; seed <= SEEDS; seed++) sum += fn(seed); return sum / SEEDS; };
if (what === 'landed' || what === 'all') {
  console.log('landed a shape (hull and shield), mean of', SEEDS, 'seeds; a stock ship has 100 hull and 100 shield');
  for (const sector of SECTORS) {
    for (const shape of ['wall', 'guns', 'run', 'spear', 'cage', 'drill', 'defend']) {
      console.log(`sector ${sector} ${shape.padEnd(6)} ${Object.keys(HANDS).map((hands) => `${hands} ${mean((seed) => lands(shape, hands, seed, sector)).toFixed(0)}`).join('   ')}`);
    }
  }
}
if (what === 'minute' || what === 'all') {
  console.log('a minute (hull and shield) with three, two and one command drones (another boss: its three phases),', STAGE, 's of each, mean of', SEEDS, 'seeds');
  for (const role of opt('boss', 'droneswarm').split(',')) for (const sector of SECTORS) {
    for (const name of Object.keys(HANDS)) {
      if (name === 'heeds' && role !== 'droneswarm') continue;
      const runs = Array.from({ length: SEEDS }, (_, k) => byStage(name, 101 + k, sector, role));
      const by = [0, 1, 2].map((stage) => runs.reduce((a, r) => a + r[stage], 0) / SEEDS);
      console.log(`${role} sector ${sector} ${name.padEnd(8)} ${by.map((v) => v.toFixed(0).padStart(5)).join('')}   mean ${((by[0] + by[1] + by[2]) / 3).toFixed(0)}`);
    }
  }
}
if (what === 'lasts' || what === 'all') {
  const fights = bossFights({ world, boss, ai, run, loadout, progress, guns, flight, tuning, stages });
  console.log('seconds it lasts (null: still up at the limit)');
  for (const sector of SECTORS) {
    for (const [name, kit] of Object.entries({ ...LOADOUTS, ...LIGHTER })) {
      if (ONLY && !ONLY.includes(name)) continue;
      const times = [];
      for (let seed = 1; seed <= SEEDS; seed++) times.push(fights.fight('droneswarm', name, { sector, seed, limit: 420, way: WAY, ...kit }).time ?? Infinity);
      times.sort((x, y) => x - y);
      console.log(`sector ${sector} ${name.padEnd(13)} middle ${times[times.length >> 1].toFixed(0)}   of ${times.map((t) => t.toFixed(0)).join(' ')}`);
    }
  }
}
if (what === 'seen') {
  const fights = bossFights({ world, boss, ai, run, loadout, progress, guns, flight, tuning, stages }), share = Number(opt('share', 0.6));
  for (const sector of SECTORS) for (const name of ONLY ?? ['rail', 'pulse', 'half', 'stock']) {
    const met = {}, spans = [0, 0, 0, 0], times = [];
    let won = 0;
    for (let seed = 1; seed <= SEEDS; seed++) {
      const called = new Map();
      let peeled = 0, was = 0;
      const meet = (what) => { met[what] = (met[what] ?? 0) + 1; };
      const watch = (sim, _, t) => {
        const s = sim.swarm;
        if (!s) return;
        for (const F of s.pair ? [s, s.second] : [s]) if (called.get(F) !== F.called && F.called >= 0) { called.set(F, F.called); meet(F.shape); }
        const few = s.clamps.drones.length;
        if (few > 0 && peeled === 0) meet('clamps');
        peeled = few;
        spans[Math.min(3, s.commands.filter((c) => c.fell).length)] += t - was;
        was = t;
      };
      const r = fights.fight('droneswarm', name, { sector, seed, limit: 420, share, mortal: true, watch, way: WAY });
      if (Number.isFinite(r.time)) { won++; times.push(r.time); }
    }
    times.sort((x, y) => x - y);
    console.log(`sector ${sector} ${name.padEnd(8)} won ${won} of ${SEEDS}, middle ${times.length ? times[times.length >> 1].toFixed(0) : '-'} s; by command drones down ${spans.map((v) => (v / SEEDS).toFixed(0)).join(' ')} s; met a fight: ${Object.entries(met).map(([k, n]) => `${k} ${(n / SEEDS).toFixed(1)}`).join(', ')}`);
  }
}
