// The traffic over a city shot down: a busy avenue, a car, a freight liner that burns, breaks in two and comes down among the towers, a missile
// into a lane, the lane shying and staying thin, an airship, and a fight going on among it all.
//
//   npm run film -- city-traffic <out> [--stills] [--only liner,car] [--seed 4242]
import { ahead, engage, f, follow, inShip, nose, planet, point, ride, run, sim, steer, sw, tail, v } from '../kit.js';
import { quiet, top } from './planet-life.mjs';

const where = (c, t = sim.time) => { const p = sim.traffic.whereIs(c, t, {}); return { at: v(p.x, p.y, p.z), way: v(p.ax, p.ay, p.az), size: p.size }; };
const live = (kind) => sim.traffic.craft.filter((c) => c.kind === kind && c.gone === Infinity);
/** Whether nothing solid stands between `a` and `b`. */
const seen = (a, b) => { for (let k = 0; k <= 40; k++) { const p = a.clone().lerp(b, k / 40); if (sim.obstacleGrid.query(p, 4, []).some((s) => s.pos.distanceTo(p) < s.radius + 4) || p.y < sim.terrain.surfaceAt(p.x, p.z) + 4) return false; } return true; };
/** The craft of `kind` and the place to shoot it from, `far` behind it, `up` over and `off` beside, with the most others `near` it. */
function mark(kind, { far, up, off, soon = 1.5, near = 90 }) {
  let best = null;
  const all = [...live('car'), ...live('hauler')].map((c) => where(c, sim.time + soon));
  for (const c of live(kind)) for (const side of [-1, 1]) {
    const { at, way, size } = where(c, sim.time + soon);
    if (size < 0.99 || where(c, sim.time + soon + 3).size < 0.99) continue;
    const from = at.clone().addScaledVector(way, -far).add(v(-way.z * side * off, up, way.x * side * off));
    if (!seen(from, at)) continue;
    const n = all.filter((o) => o.size > 0.5 && o.at.distanceTo(at) < near).length;
    if (!best || n > best.n) best = { c, from, n };
  }
  if (!best) throw new Error(`no ${kind} to be seen`);
  return best;
}
/** Your guns on craft `c`, led, as a pilot holds them there; at rest once it is gone. */
function shoot(c, { throttle = 0.35 } = {}) {
  f.throttle = throttle;
  if (c.gone < Infinity) { sw.input.fire = false; return; }
  const d = where(c).at.distanceTo(f.position), { at } = where(c, sim.time + d / 420);
  steer(at, 0.4);
  sw.input.fire = nose().angleTo(at.sub(f.position)) < 0.03;
}
/** `far` before your nose. */
const before = (far) => f.position.clone().addScaledVector(nose(), far);
const city = (seed) => { inShip('interceptor', { secondaries: ['dumbfire'] }); planet('city', { sectorSeed: seed }); for (let k = 0; k < 40; k++) { quiet(); f.position.set(0, 850, 0); sw.advance(0.05); } };
/** You `far` from the craft of `kind` picked, about to shoot it, seen from your seat. */
const hunt = (words, kind, { seconds, seed, far, up, off, wait = 0.8, more = () => {}, after = () => {} }) => {
  let c;
  return {
    words, seconds, seat: true, hud: false,
    set() {
      city(seed);
      const m = mark(kind, { far, up, off });
      c = m.c;
      f.position.copy(m.from);
      point(where(c).at);
      f.velocity.copy(nose()).multiplyScalar(45);
      more(c);
    },
    fly(u) { quiet(); const t = u * seconds; if (t < wait) { sw.input.fire = false; steer(where(c).at, 0.4); f.throttle = 0.3; } else shoot(c); after(c, t); },
    eye: () => follow(15, 5), at: () => before(90),
  };
};

export const SCENES = (options) => {
  const seed = Number(options.seed ?? 4242);
  let watched, stand, foe;
  const busy = {
    words: 'Over a city: hundreds of craft, going about their business', seconds: 6, seat: true, hud: false,
    set() { city(seed); const m = mark('hauler', { far: 120, up: 22, off: 14, near: 220 }); stand = m.from; const { way } = where(m.c); watched = (t) => stand.clone().addScaledVector(way, 34 * t); run(0.1); },
    fly(u) { quiet(); ride(watched, u * 6); }, eye: () => tail(15, 5), at: () => ahead(80),
  };
  const fall = (words, kind, { seconds, far, up, hurt, turn = 0.9 }) => ({
    words, seconds, hud: false,
    set() {
      city(seed);
      const { c } = mark(kind, { far: 120, up: 40, off: 60 });
      watched = c;
      const { at, way } = where(c);
      let best = null;
      for (let a = 0; a < 6.3; a += 0.2) { const p = at.clone().add(v(Math.sin(a) * far, up, Math.cos(a) * far)); if (top(p.x, p.z) + 12 < p.y && seen(p, at) && seen(p, at.clone().addScaledVector(way, 20).setY(sim.terrain.surfaceAt(at.x, at.z) + 45)) && (!best || Math.abs(a - turn) < best.d)) best = { p, d: Math.abs(a - turn) }; }
      if (!best) throw new Error(`nowhere to see the ${kind} fall from`);
      stand = best.p;
      f.position.set(0, 900, 0);
    },
    fly(u) {
      quiet(); f.position.copy(stand).add(v(0, 25, 0)); f.velocity.set(0, 0, 0); sw.input.fire = false;
      const t = u * seconds;
      if (watched.gone === Infinity && t > 0.7) {
        const { at } = where(watched);
        if (Math.floor(t * 12) !== Math.floor((t - 1 / 60) * 12)) { const from = stand.clone().add(v(0, 14, 0)); sim.projectiles.spawn({ pos: from, vel: at.clone().add(v((Math.random() - 0.5) * 24, 0, (Math.random() - 0.5) * 24)).sub(from).setLength(420), damage: hurt, owner: 'player', life: 2, radius: 0.4, source: sim.player.id }); }
      }
    },
    eye: () => stand,
    at() {
      const { fall: d } = watched;
      if (!d) return where(watched).at;
      const t = sim.time - d.from, whole = Math.min(t, d.lasts), p = v(d.x + d.vx * whole, d.y - 0.5 * d.g * whole * whole, d.z + d.vz * whole);
      return t < d.lasts ? p : p.lerp(v(d.halves[0].at.x, d.halves[0].at.y, d.halves[0].at.z), Math.min(1, (t - d.lasts) / d.halves[0].lasts));
    },
  });
  return {
    busy,
    car: hunt('Your guns hit any of them: a car comes apart, and what is left of it falls to the street', 'car', { seconds: 6, seed, far: 95, up: 12, off: 5 }),
    liner: fall('A freight liner takes more: it smokes, noses over, breaks in two and comes down on the city', 'liner', { seconds: 11, far: 95, up: 22, hurt: 14 }),
    missile: hunt('A missile into a lane takes what is by it, and the rest shy away', 'car', {
      seconds: 8, seed, far: 130, up: 16, off: 6, wait: 99,
      after(c, t) { steer(where(c, sim.time + 0.55).at, 0.4); if (t > 1 && t < 1.1 && c.gone === Infinity) { const from = f.position.clone().add(v(0, -2, 0)), to = where(c, sim.time + 0.75).at; sim.ordnance.spawn({ kind: 'missile', pos: from, vel: to.sub(from).setLength(180), damage: 60, life: 4, turnRate: 0, target: null, owner: 'player', source: sim.player.id }); } },
    }),
    airship: fall('An airship', 'airship', { seconds: 9, far: 75, up: 14, hurt: 12, turn: 2.4 }),
    fight: {
      words: 'And in a fight: nothing takes them for a target', seconds: 11, seat: true,
      set() {
        inShip('interceptor'); planet('city', { sectorSeed: seed });
        for (let k = 0; k < 1200 && !(foe = sim.enemies.find((e) => e.alive && !e.grounded && e.flight.position.length() < 900 && !e.arrival)); k++) sw.advance(0.1);
        if (!foe) throw new Error('nobody came to fight');
        const way = foe.flight.velocity.clone().setY(0).normalize();
        f.position.copy(foe.flight.position).addScaledVector(way, -150).add(v(0, 15, 0));
        f.position.y = Math.max(f.position.y, top(f.position.x, f.position.z) + 25);
        point(foe.flight.position);
        f.velocity.copy(nose()).multiplyScalar(70);
      },
      fly() { if (!foe.alive) foe = sim.enemies.filter((e) => e.alive && !e.grounded).sort((a, b) => a.flight.position.distanceTo(f.position) - b.flight.position.distanceTo(f.position))[0] ?? foe; engage(foe); },
      eye: () => follow(15, 5), at: () => before(90),
    },
  };
};
