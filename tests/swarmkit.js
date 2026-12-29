// The Swarm flown by scripted hands, for its tool (tests/tools/swarmfight.mjs) and its tests: the pilots, the arrival and
// what a stage of the fight lands.
import { Vector3 } from 'three';
import * as run from '../src/sim/run.js';
import { DT, arena, controls } from './simkit.js';

const UP = new Vector3(0, 1, 0);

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
export const HANDS = {
  still: () => ({ throttle: 0 }),
  straight: () => ({ throttle: 1 }),
  round: (sim, s, to) => ({ aimDir: roundIt(sim, s?.bound ?? sim.boss.flight.position, 220, to).normalize(), throttle: 1 }),
  heeds(sim, s, to) {
    const f = sim.player.flight, coming = missileNear(sim, 90) ?? rammerNear(sim, s, 170);
    const flying = s.pair ? [s, s.second] : [s];
    const spear = flying.find((x) => x.shape === 'spear'), wall = flying.find((x) => x.shape === 'wall');
    if (s.shape === 'cage') return { aimDir: to.copy(s.at).addScaledVector(s.gap, s.radius + 60).sub(f.position).normalize(), throttle: 1, boost: s.act === 'hold' }; // out of the opening
    if (spear && spear.act === 'hold') return { aimDir: to.copy(spear.right), throttle: 1, boost: true }; // aside
    if (s.dragOn(sim.player) < 1) return { aimDir: to.copy(f.velocity).normalize(), throttle: 1, boost: true }; // off your hull with them
    const drill = flying.find((x) => x.shape === 'drill');
    if (drill && drill.act === 'hold') return { aimDir: to.copy(f.position).sub(drill.at).normalize(), throttle: 1, boost: drill.at.distanceTo(f.position) < 130 }; // clear of it, before it is on you
    if (coming) { // across its line, the way it is already off it, and boost
      const off = f.position.clone().sub(coming.pos), along = coming.vel.clone().normalize();
      off.addScaledVector(along, -off.dot(along));
      if (off.lengthSq() < 1) off.crossVectors(along, UP);
      return { aimDir: to.copy(off).normalize(), throttle: 1, boost: true };
    }
    if (wall) return { aimDir: to.copy(wall.right), throttle: 1, boost: s.tell.some((v) => v > 0) }; // across its way
    if (spear) return { aimDir: to.copy(spear.right), throttle: 1, boost: false };
    to.copy(f.position).sub(s.at).cross(UP).normalize(); // round it, weaving up and down
    to.y += Math.sin(sim.time * 2.4) * 0.8;
    return { aimDir: to.normalize(), throttle: 1, boost: s.shape !== 'run' && Math.sin(sim.time * 1.7) > 0 }; // a late break beats a missile: boost kept for it
  },
};

/** The nearest drone diving at the player within `reach`, as its place and speed, or null. */
function rammerNear(sim, s, reach) {
  let near = null, best = reach;
  for (let i = 0; i < s.N; i++) {
    if (s.state[i] !== 4 || s.dive[i] <= 0) continue;
    const pos = new Vector3(s.px[i], s.py[i], s.pz[i]), d = pos.distanceTo(sim.player.flight.position);
    if (d < best) [near, best] = [{ pos, vel: new Vector3(s.vx[i], s.vy[i], s.vz[i]) }, d];
  }
  return near;
}

/** Boss `role` arrived 450 ahead in sector `sector`: a Swarm, its launch ship gone, if not told. */
export function swarmSim(seed, sector, role = 'droneswarm') {
  const sim = arena({}, {}, seed);
  sim.invincible = false;
  sim.difficulty = run.difficulty(sector);
  sim.sector = sim.curve = sector;
  sim.spawnBoss(new Vector3(0, 0, -450), role);
  while (sim.boss.arrival > 0 || sim.swarm?.launch) sim.step(DT, controls(sim));
  return sim;
}

/** Step `sim` once with `hands`, the player's hull never running out; what was lost. */
export function flown(sim, hands, to) {
  const p = sim.player;
  Object.assign(p.dmg, { hull: 1e6, hullMax: 1e6, shield: 0, shieldMax: 0 });
  sim.step(DT, controls(sim, HANDS[hands](sim, sim.swarm, to)));
  sim.drainEvents();
  return 1e6 - p.dmg.hull;
}

/**
 * Hull and shield a minute lost in each stage of one fight: `STAGE` seconds with three command drones, then as long with
 * two, then with one (about what a stage of a fight lasts), the pilot not firing, the drones that come to ram with each.
 * Another boss `role`, to set beside it: as long in each of its three phases (`heeds` answers only a Swarm).
 */
export const STAGE = 25;
export function byStage(hands, seed, sector, role = 'droneswarm') {
  const sim = swarmSim(seed, sector, role), to = new Vector3(), lost = [0, 0, 0];
  for (let t = 0; t < 3; t += DT) flown(sim, hands, to); // it arrives
  for (let k = 0; k < 3; k++) {
    if (k && !sim.swarm) sim.stageBoss(k + 1);
    else if (k) sim.swarm.commands[k - 1].ship.alive = false; // down, its wing left flying: the debug stage would take the wing too
    for (let t = 0; t < STAGE; t += DT) lost[k] += flown(sim, hands, to);
  }
  return lost.map((x) => (x * 60) / STAGE);
}

