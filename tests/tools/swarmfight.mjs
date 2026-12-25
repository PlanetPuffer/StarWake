// The Swarm's fight by scripted hands: what each of its shapes lands on a pilot who heeds it and one who does not, what a
// whole minute of it lands phase by phase, and how long the fight lasts against the boss survey's loadouts
// (tests/bosstimekit.js), in open space, wingless.
//   node tests/tools/swarmfight.mjs [landed|minute|lasts] [--sectors 5,8,12] [--seeds n] [--loadout stock,rail]
// `landed`: hull and shield lost a time the shape is flown (from its first drone leaving to its end).
// `minute`: the same a minute of whatever it chooses to fly, with three, two and one command drones, the pilot not firing.
// Pilots: `still` sits where it is and `straight` holds its course at full throttle; `round` circles it, never dodging; `heeds` answers each shape: across a
// wall's way while it lights, weaving round a ring or a Defend, across the dive's line with boost as missiles come, aside
// from the spear, and out of the cage's opening.
import { Vector3 } from 'three';
import * as world from '../../src/sim/world.js';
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
import { DT, arena, controls } from '../simkit.js';

const args = process.argv.slice(2);
const opt = (name, otherwise) => { const i = args.indexOf(`--${name}`); return i < 0 ? otherwise : args[i + 1]; };
const what = args[0] && !args[0].startsWith('--') ? args[0] : 'all';
const SECTORS = opt('sectors', '5,8,12').split(',').map(Number), SEEDS = Number(opt('seeds', 4));
const UP = new Vector3(0, 1, 0), ONLY = opt('loadout', '') ? opt('loadout', '').split(',') : null;

/** Round `centre` (into `to`), steering back onto a ring `out` from it. */
function roundIt(sim, centre, out, to) {
  const off = sim.player.flight.position.clone().sub(centre), d = off.length() || 1;
  return to.copy(off).cross(UP).normalize().addScaledVector(off.divideScalar(d), (out - d) / 100);
}

/** The nearest enemy missile homing on the player within `reach`, or null. */
function missileNear(sim, reach) {
  let near = null, best = reach;
  sim.ordnance.forEachActive((o) => {
    if (o.kind !== 'missile' || o.target !== sim.player) return;
    const d = o.pos.distanceTo(sim.player.flight.position);
    if (d < best) [near, best] = [o, d];
  });
  return near;
}

/** Where `hands` point and whether they boost, this step. */
const HANDS = {
  still: () => ({ throttle: 0 }),
  straight: () => ({ throttle: 1 }),
  round: (sim, s, to) => ({ aimDir: roundIt(sim, s.bound, 220, to).normalize(), throttle: 1 }),
  heeds(sim, s, to) {
    const f = sim.player.flight;
    if (s.shape === 'wall') return { aimDir: to.copy(s.right), throttle: 1, boost: s.tell.some((v) => v > 0) }; // across its way
    if (s.shape === 'spear') return { aimDir: to.copy(s.right), throttle: 1, boost: s.act === 'hold' }; // aside
    if (s.shape === 'cage') return { aimDir: to.copy(s.at).addScaledVector(s.gap, s.radius + 60).sub(f.position).normalize(), throttle: 1, boost: s.act === 'hold' }; // out of the opening
    const missile = missileNear(sim, 90);
    if (missile) { // across its line, the way it is already off it, and boost
      const off = f.position.clone().sub(missile.pos), along = missile.vel.clone().normalize();
      off.addScaledVector(along, -off.dot(along));
      if (off.lengthSq() < 1) off.crossVectors(along, UP);
      return { aimDir: to.copy(off).normalize(), throttle: 1, boost: true };
    }
    to.copy(f.position).sub(s.at).cross(UP).normalize(); // round it, weaving up and down
    to.y += Math.sin(sim.time * 2.4) * 0.8;
    return { aimDir: to.normalize(), throttle: 1, boost: s.shape !== 'run' && Math.sin(sim.time * 1.7) > 0 }; // a late break beats a missile: boost kept for it
  },
};

/** A Swarm arrived, 450 ahead, in sector `sector`. */
function swarmSim(seed, sector) {
  const sim = arena({}, {}, seed);
  sim.invincible = false;
  sim.difficulty = run.difficulty(sector);
  sim.sector = sim.curve = sector;
  sim.spawnBoss(new Vector3(0, 0, -450), 'droneswarm');
  while (sim.boss.arrival > 0) sim.step(DT, controls(sim));
  return sim;
}

/** Step `sim` once with `hands`, the player's hull never running out; what was lost. */
function flown(sim, hands, to) {
  const p = sim.player;
  Object.assign(p.dmg, { hull: 1e6, hullMax: 1e6, shield: 0, shieldMax: 0 });
  sim.step(DT, controls(sim, HANDS[hands](sim, sim.swarm, to)));
  sim.drainEvents();
  return 1e6 - p.dmg.hull;
}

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

/** Hull and shield lost to two minutes in `phase` (as many command drones down as it has lost), halved. */
function minute(phase, hands, seed, sector) {
  const sim = swarmSim(seed, sector), to = new Vector3();
  sim.stageBoss(phase);
  let lost = 0;
  for (let t = 0; t < 10; t += DT) flown(sim, hands, to); // past what it opens with
  for (let t = 0; t < 120; t += DT) lost += flown(sim, hands, to);
  return lost / 2;
}

const mean = (fn) => { let sum = 0; for (let seed = 1; seed <= SEEDS; seed++) sum += fn(seed); return sum / SEEDS; };
if (what === 'landed' || what === 'all') {
  console.log('landed a shape (hull and shield), mean of', SEEDS, 'seeds; a stock ship has 100 hull and 100 shield');
  for (const sector of SECTORS) {
    for (const shape of ['wall', 'guns', 'run', 'spear', 'cage', 'defend']) {
      console.log(`sector ${sector} ${shape.padEnd(6)} ${Object.keys(HANDS).map((hands) => `${hands} ${mean((seed) => lands(shape, hands, seed, sector)).toFixed(0)}`).join('   ')}`);
    }
  }
}
if (what === 'minute' || what === 'all') {
  console.log('a minute (hull and shield) with three, two and one command drones, mean of', SEEDS, 'seeds');
  for (const sector of SECTORS) {
    for (const hands of Object.keys(HANDS)) {
      const by = [1, 2, 3].map((phase) => mean((seed) => minute(phase, hands, seed, sector)));
      console.log(`sector ${sector} ${hands.padEnd(6)} ${by.map((v) => v.toFixed(0).padStart(5)).join('')}   mean ${((by[0] + by[1] + by[2]) / 3).toFixed(0)}`);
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
      for (let seed = 1; seed <= SEEDS; seed++) times.push(fights.fight('droneswarm', name, { sector, seed, limit: 420, ...kit }).time ?? Infinity);
      times.sort((x, y) => x - y);
      console.log(`sector ${sector} ${name.padEnd(13)} middle ${times[times.length >> 1].toFixed(0)}   of ${times.map((t) => t.toFixed(0)).join(' ')}`);
    }
  }
}
