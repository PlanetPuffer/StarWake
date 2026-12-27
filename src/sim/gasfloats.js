// What floats over a gas giant besides its works, as the world has it (gen/gasfloats.js plans it): each a solid hull that ships
// steer round and shots stop on, as a works is. Those that can be shot down are structures as well (gen/sites.js STRUCTURES),
// whose spheres move with them, so every weapon, blast and score treats them as it does a mast or a tank.
import { Quaternion, Vector3 } from 'three';
import { FLOAT_BALLS, FLOAT_REACH, floatAt, floatSolids, planFloats, sinks } from '../gen/gasfloats.js';
import { UNIT, turnOf } from '../gen/gasworks.js';
import { STRUCTURES } from '../gen/sites.js';
import { hullGap, hullOf } from './boss.js';

const SWAYS = 12; // about as far as any of them sways

const hulls = new Map(); // by kind, its solids: the same for every one
const hullFor = (kind) => hulls.get(kind) ?? hulls.set(kind, hullOf({ solids: floatSolids(kind) })).get(kind);

/** What is solid of what floats, moved by `floatAt`: `f` one of planFloats, `fell` the moment it was shot down (null while it hangs), `sinks` how many seconds later it is gone. */
const solidOf = (f, id) => ({
  id, role: 'float', f, fell: null, sinks: sinks(f), structure: null, alive: true, friendly: false, arrival: 0, radius: FLOAT_REACH[f.kind], plan: { radius: FLOAT_REACH[f.kind] },
  hull: hullFor(f.kind), dmg: null, mount: null, flight: { position: new Vector3(), velocity: new Vector3(), quaternion: new Quaternion() },
});

/**
 * What floats over the gas giant of `seed` round its `works` (planWorks), over the cloud's `level`: `{ all, add(f), step(time, dt) }`, `all` the solid
 * things, each with its `f` and, where it can be shot down, its `structure`. `id()` gives each its own; `stand(kind, f)` makes the
 * world's structure of one (its spheres empty: they are filled here). `only`: these, and none planned.
 */
export function createFloats(seed, works, level, { id, stand, only = null }) {
  const pose = {}, was = new Vector3();
  const all = [];
  /** `f` of planFloats, floating from now on. */
  function add(f) {
    const o = solidOf(f, id());
    if (STRUCTURES[f.kind]) {
      o.structure = stand(f.kind);
      for (const { r } of FLOAT_BALLS[f.kind]) o.structure.spheres.push({ pos: new Vector3(), radius: r * UNIT, hp: o.structure.hp, hpMax: o.structure.hp, alive: true, structure: o.structure });
    }
    all.push(o);
  }
  /** Every one that still hangs, where it is at `time`; one shot down since is solid no more. `dt`: the step it took, 0 as they are made. */
  function step(time, dt) {
    for (const o of all) {
      const { f, flight, structure: s } = o;
      if (o.fell !== null) continue;
      if (s && !s.alive) {
        o.fell = time;
        o.alive = false;
        continue;
      }
      floatAt(f, time, pose);
      was.copy(flight.position);
      flight.position.set(pose.x, level + pose.y, pose.z);
      turnOf(pose, flight.quaternion);
      if (dt > 0) flight.velocity.copy(flight.position).sub(was).divideScalar(dt);
      if (!s) continue;
      const balls = FLOAT_BALLS[f.kind];
      for (let i = 0; i < balls.length; i++) s.spheres[i].pos.fromArray(balls[i].at).multiplyScalar(UNIT).applyQuaternion(flight.quaternion).add(flight.position);
      s.x = flight.position.x;
      s.y = flight.position.y + STRUCTURES[f.kind].foot;
      s.z = flight.position.z;
      s.yaw = pose.yaw;
    }
  }
  (only ?? planFloats(seed, works)).forEach(add);
  step(0, 0);
  return { all, add, step };
}

/** How far `p` is from `o`, or, for one that goes a way, from anywhere on that way. */
export function floatRoom(o, p) {
  if (!o.f.way) return hullGap(o, p) - SWAYS;
  let least = Infinity;
  for (const q of o.f.way.pts) least = Math.min(least, Math.hypot(q.x - p.x, q.z - p.z));
  return least - o.radius;
}
