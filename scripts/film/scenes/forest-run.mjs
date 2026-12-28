// The forest in a run: a sector's own planet from space, the way down through its clouds, low over the wood to a site, the site fought from your seat, a convoy on its
// road through the trees, and a great walker over them.
//
//   npm run film -- forest-run <out> [--stills] [--only down,walker]
import { chase, engage, eye, f, nose, planet, point, sector, sim, steer, sw, taken, v, walker } from '../kit.js';
import { top } from './planet-life.mjs';

const SEED = 56; // a sector whose draw is a forest: ringed, a river, the elder
const rolls = (e) => sim.convoy?.ships.includes(e) || e === sim.convoy?.gun;
const ground = () => sim.enemies.filter((e) => e.alive && e.grounded && !e.hidden && !rolls(e));
/** Its targets that stand under no shield dome. */
const open = () => ground().filter((e) => e.required && !sim.domes.some((d) => d.center.distanceTo(e.flight.position) < d.radius));
const nearest = (list) => list.reduce((a, b) => (!a || b.flight.position.distanceTo(f.position) < a.flight.position.distanceTo(f.position) ? b : a), null);
const ball = () => v(...sim.plan.planets[sim.plan.descent].pos);
/** The sector's own space, its way down open, `off` of its planet's radii from the planet's middle and under way to it. */
const orbit = (off) => {
  sector(9, { planet: true, spaceWaves: 0, boss: null, sectorSeed: SEED });
  const p = sim.plan.planets[sim.plan.descent], sun = v(...sim.plan.star.pos).sub(ball()).normalize();
  if (p.type !== 'forest') throw new Error(`a ${p.type} planet`);
  const from = f.position.clone().sub(ball()).normalize().add(sun).normalize(); // its lit side before you
  f.position.copy(ball()).addScaledVector(from, p.radius * off);
  point(ball());
  f.velocity.copy(nose()).multiplyScalar(80);
  sw.advance(1 / 60);
};
/** The highest of ground and wood on your way for the next second and a half. */
const ahead = () => { let y = -Infinity; for (let t = 0; t <= 1.5; t += 0.15) y = Math.max(y, top(f.position.x + f.velocity.x * t, f.position.z + f.velocity.z * t)); return y; };
/** On to (x, z) by your own stick, `up` over what stands before you. */
const low = (x, z, up, ease = 0.08) => { const way = v(x - f.position.x, 0, z - f.position.z).normalize(); steer(f.position.clone().addScaledVector(way, 200).setY(ahead() + up), ease); };
/** Your ship `far` from (x, z), whence the least stands between, `up` over it, its nose on it. */
const before = (x, z, far, up) => {
  let best = null;
  for (let k = 0; k < 24; k++) { const a = (k / 24) * 2 * Math.PI; let high = -Infinity; for (let d = 40; d <= far; d += 25) high = Math.max(high, top(x + Math.cos(a) * d, z + Math.sin(a) * d)); if (!best || high < best.high) best = { a, high }; }
  f.position.set(x + Math.cos(best.a) * far, 0, z + Math.sin(best.a) * far);
  f.position.y = Math.max(top(f.position.x, f.position.z), best.high) + up;
  point(v(x, top(x, z), z));
  f.velocity.copy(nose()).multiplyScalar(60);
  sw.advance(1 / 60);
};
const settle = (seconds) => { f.position.set(0, 800, 0); for (let t = 0; t < seconds; t += 0.05) { f.position.set(0, 800, 0); f.velocity.set(0, 0, 0); sw.advance(0.05); } };
const middle = () => { const all = ground().filter((e) => e.required); return nearest(all).flight.position; };
let seat = null, mark = null, foe = null, out = false, way = null;

export const SCENES = {
  space: { words: 'From sector 3 a sector\'s planet may be a forest', seconds: 6, seat: true,
    set() { orbit(2.3); },
    fly() { f.throttle = 0.7; steer(ball(), 0.05); } },
  down: { words: 'Down through its clouds', seconds: 9, seat: true,
    set() { orbit(1.32); },
    fly() {
      if (sw.sim !== sim) taken();
      f.throttle = 1;
      if (!sim.terrain) steer(ball(), 0.05);
      else { const on = f.position.clone().addScaledVector(nose().setY(0).normalize(), 900); low(on.x, on.z, 60, 0.07); }
    } },
  low: { words: 'Low over the wood to the first site', seconds: 7, seat: true,
    set() { planet('forest', { sectorSeed: SEED }); settle(1); const at = middle(); before(at.x, at.z, 900, 25); mark = at.clone(); },
    fly() { f.throttle = 0.8; low(mark.x, mark.z, 22); } },
  fight: { words: 'Its targets stand in clearings', seconds: 10, seat: true,
    set() { planet('forest', { sectorSeed: SEED }); settle(2); foe = nearest(open()); before(foe.flight.position.x, foe.flight.position.z, 520, 70); out = false; },
    fly() { // in on one, over it and out, and in on the next
      const p = foe.flight.position, d = p.distanceTo(f.position);
      if (out ? d > 330 : !foe.alive || d < 130 || f.position.y < ahead() + 12) { out = !out; if (!out) foe = nearest(open()) ?? foe; else way = f.position.clone().addScaledVector(nose().setY(0).normalize(), 2000); }
      if (!out) engage(foe); else { sw.input.fire = false; f.throttle = 1; low(way.x, way.z, 90, 0.12); }
    } },
  convoy: { words: 'A convoy on its road through the wood', seconds: 6,
    set() {
      planet('forest', { sectorSeed: 194 }); settle(2);
      const e = sim.convoy.ships.find((o) => o.alive);
      mark = e; chase(e, 260);
      const p = e.flight.position, w = e.flight.velocity.clone().setY(0).normalize();
      seat = p.clone().addScaledVector(w, 95).add(v(-w.z * 34, 0, w.x * 34)); // by the road, and they go past
      seat.y = sim.terrain.surfaceAt(seat.x, seat.z) + 16;
    },
    fly() { f.throttle = 0.5; low(mark.flight.position.x, mark.flight.position.z, 60, 0.05); },
    eye: () => seat, at: () => mark.flight.position, rigid: true },
  walker: { words: 'And from sector 5 a great walker may walk over it', seconds: 9, seat: true,
    set() {
      walker('forest', { id: 'siege', sectorSeed: 221 }); settle(2);
      const p = sim.walker.gait.pos;
      before(p[0], p[2], 620, 45);
    },
    fly(u) { const p = sim.walker.gait.pos, at = v(p[0], p[1], p[2]); f.throttle = 0.35; if (f.position.y < ahead() + 20) low(p[0], p[2], 45, 0.1); else steer(at, 0.08); sw.input.fire = u > 0.45; } },
};
