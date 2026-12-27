// The Crescent's two later ways (src/sim/crescentbrood.js, crescentcharge.js): a pack of its own out of its stern with nothing to
// haul, met at the gate; then its charge, the turn, the peaks lighting, both beams and the ship behind them, broken aside from,
// the opening it leaves, and once with a peak shot off.
//
//   npm run film -- crescent-charge <out>
import { engage, f, nose, point, sim, slow, steer, sw, v } from '../kit.js';
import { c, clear, frames, its, put, stage } from './crescent.mjs';

const only = () => { clear(); for (const e of sim.enemies) if (e.alive && e.woken && !e.borne) e.alive = false; };
/** Alone with it, its lines empty, neither a pack nor a charge under way. */
function bare() {
  stage(3);
  for (const l of c.lines) if (l.wreck) l.wreck.husk.alive = false;
  c.pack.next = c.charge.next = c.thorns.next = Infinity;
}
/** Its gate about to open on a pack. */
const stirs = () => { c.pack.next = 0; c.pack.idle = 99; };
let spot = null, side = null, ahead = null, gone = 0;
const still = () => { f.position.copy(spot); f.velocity.set(0, 0, 0); point(c.flight.position); };
/** It has turned on you, held at `p` of its frame, and is `t` s into `phase`. */
function comes(p, phase, t = 0) {
  spot = its(...p);
  c.charge.next = 0;
  frames(30, () => { still(); only(); return c.charge.phase === phase && c.charge.t >= t; });
  still();
  side = v(1, 0, 0).applyQuaternion(c.flight.quaternion);
  ahead = v(0, 0, 1).applyQuaternion(c.flight.quaternion); // from you to it
  gone = 0;
}
/** Off its peak `n`, on the engine's own damage. */
const off = (name) => { const p = c.parts.find((q) => q.of === name); sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(p.mount.up, 20), vel: p.mount.up.clone().multiplyScalar(-400), damage: 1e5, owner: 'player', life: 1, radius: 0.6 }); frames(0.3, () => { only(); return false; }); };
const held = () => { sw.input.fire = false; sw.input.boost = false; f.throttle = 0; still(); only(); };
/** Aside from it on a boost once it is `t` s into its run, quartering past it with it in sight, then round to look at it lie spent. */
function aside(t, way = 1) {
  only();
  const s = c.charge;
  if (!gone && !(s.phase === 'run' && s.t >= t)) return void still();
  gone += 1 / 60;
  const by = c.flight.position.clone().sub(f.position), past = by.dot(ahead) < 60, go = side.clone().multiplyScalar(way * 0.86).addScaledVector(ahead, 0.5);
  f.throttle = past ? 0.1 : 1;
  sw.input.boost = !past;
  steer(past ? its(0, 0, 120) : f.position.clone().addScaledVector(go, 150).addScaledVector(by.clone().normalize(), 230), past ? 0.08 : 0.12);
  f.velocity.copy(go).multiplyScalar(past ? Math.max(20, f.velocity.length() * 0.97) : Math.min(150, 40 + gone * 220));
}

export const SCENES = {
  pack: {
    seconds: 6.5, words: 'No wrecks near it: it breeds its own',
    set() { bare(); stirs(); frames(1, () => c.pack.t >= 0); },
    fly: only, eye: (u) => its(-150 - 50 * u, 70 + 20 * u, 330 + 90 * u), at: (u) => its(0, 0, 150 + 130 * u), rigid: true,
  },
  gate: {
    seconds: 7, seat: true, words: 'Meet them at the gate',
    set() { bare(); stirs(); frames(1.4, () => false); put([-70, 60, 460], its(0, 0, 200), 20); },
    fly() {
      only();
      const e = c.pack.born.map((b) => b.ship).find((x) => x.alive);
      if (e) engage(e); else { sw.input.fire = false; steer(its(0, 0, 180), 0.05); }
      f.throttle = 0.1;
    },
  },
  turn: {
    seconds: 5.5, words: 'Then it turns on you',
    set() { bare(); comes([-560, 40, -40], 'turn', 0.4); },
    fly: held, eye: (u) => spot.clone().lerp(c.flight.position, 0.32).add(v(0, 70 - 20 * u, 0)), at: () => c.flight.position,
  },
  peaks: {
    seconds: 3.4, words: 'Its horns light from root to peak',
    set() { bare(); comes([-620, 30, -60], 'wind', 0.02); slow(0.6); },
    fly: held, eye: () => its(-190, 30, -360), at: () => its(0, 10, -70), rigid: true,
  },
  seat: {
    seconds: 9.5, seat: true, words: 'Two beams, one point, and the ship behind them: break aside',
    set() { bare(); comes([-760, 20, -40], 'wind', 0.1); },
    fly: () => aside(0.6),
  },
  run: {
    seconds: 5.2, words: 'The beams turn only as it does',
    set() { bare(); comes([-720, 20, -40], 'wind', 1.5); },
    fly: () => aside(0.7, -1), eye: () => spot.clone().addScaledVector(side, 330).add(v(0, 170, 0)), at: () => its(0, 0, -260),
  },
  spent: {
    seconds: 7.5, seat: true, words: 'Spent: its flanks and its gate stand open, and your fire does double',
    set() { bare(); comes([-620, 20, -40], 'run', 0.6); spot.addScaledVector(side, 110); frames(12, () => { still(); only(); return c.charge.phase === 'spent' && c.charge.t > 0.7; }); put([210, 60, 210], its(10, 30, 60), 20); },
    fly() { only(); const w = c.vital.find((p) => p.alive); steer(w.flight.position, 0.3); f.throttle = 0; sw.input.fire = nose().angleTo(w.flight.position.clone().sub(f.position)) < 0.08; },
  },
  one: {
    seconds: 7, seat: true, words: 'A peak shot off is a beam less',
    set() { bare(); off('peak-1'); comes([-700, 20, -40], 'wind', 0.7); },
    fly: () => aside(0.5, -1),
  },
};
