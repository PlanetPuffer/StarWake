// What the scenes of a great walker's fight are set up with (scenes/siegefight.mjs, keepfight.mjs, gantryfight.mjs): a walker met, woken and
// hurt, and your ship set against it.
import { f, nose, point, sim, steer, sw, v, walker } from './kit.js';

/** The walker met, and its attacks. */
export let w, a;
export const mid = () => v(...w.gait.pos), ground = (x, z) => sim.terrain.surfaceAt(x, z);
/** A place `out` from its middle, `round` degrees from its front, `up` over the ground there. */
export const by = (out, round, up) => { const t = w.gait.yaw + (round * Math.PI) / 180, x = w.gait.pos[0] - Math.sin(t) * out, z = w.gait.pos[2] - Math.cos(t) * out; return v(x, ground(x, z) + up, z); };
/** `p`, at least `up` over the ground. */
export const lift = (p, up) => { p.y = Math.max(p.y, ground(p.x, p.z) + up); return p; };
/** Your ship at rest `out`, `round` and `up` from it, its nose on it. */
export const stand = (out, round, up) => { f.position.copy(by(out, round, up)); point(mid()); f.velocity.copy(nose()).multiplyScalar(5); };
/** On, your ship held where it is, till `done()`. */
export const held = (done, most = 90) => {
  const at = f.position.clone(), q = f.quaternion.clone();
  for (let t = 0; t < most; t += 1 / 60) {
    if (done()) return;
    f.position.copy(at); f.quaternion.copy(q); f.velocity.set(0, 0, 0);
    sw.advance(1 / 60);
  }
  throw new Error(`never came: ${done}`);
};
/** Its knees `gone` shot out, as they go. */
export const lame = (...gone) => { for (const k of gone) if (w.knees[k].alive) { w.knees[k].alive = false; w.down(w.knees[k], 'player'); } };
/** Its guns `gone` (their numbers, from 0) shot out. */
export const unarm = (...gone) => { for (const k of gone) if (w.guns[k].alive) { w.guns[k].alive = false; w.down(w.guns[k], 'player'); } };
/** Walker `id` on `biome`, `gone` of its knees and `out` of its guns gone, woken unless `works`, and nothing else that fights. */
export function meet(biome, { id = 'siege', works = false, gone = [], out = [] } = {}) {
  walker(biome, { id });
  w = sim.walker; a = w.attacks;
  for (const e of sim.enemies) if (e.alive && !w.has(e)) e.alive = false;
  sim.spawnTimer = Infinity;
  if (!works) w.takes(w.core, 'player');
  unarm(...out);
  lame(...gone);
}
/** Straight on at `to`, the turn eased. */
export const fly = (to, ease = 0.06, throttle = 1) => { f.throttle = throttle; sw.input.fire = false; steer(to, ease); };
