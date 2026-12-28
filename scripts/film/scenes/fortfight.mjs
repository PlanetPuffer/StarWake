// The sky fortress as it is met and fought (src/sim/fortfight.js), from your seat: at its work over a city, woken, its fighters out of
// its jaws, its flak's ring, its rockets from over it and its beam from under it, a fan shot out; then over the gas giant the second
// fan, its core and its end. For a change to how that fight looks.
//
//   npm run film -- fortfight <out> [--stills]
import { fillTerritory } from '../../../src/sim/territory.js';
import { engage, eye, f, nose, point, sim, steer, sw, v, walker } from '../kit.js';

let w, a, struck, seat;
const mid = () => w.body.flight.position;
const on = (x, y, z) => w.out([x, y, z], v(0, 0, 0));
/** A place `out` from its middle, `round` degrees from its bow (left first), `up` over that, clear of the ground. */
const by = (out, round, up) => { const t = w.place.yaw + (round * Math.PI) / 180, p = mid(), x = p.x - Math.sin(t) * out, z = p.z - Math.cos(t) * out; return v(x, Math.max(p.y + up, sim.terrain.surfaceAt(x, z) + 30), z); };
/** The fortress met over `biome`, `side`'s, and nothing else that fights but what it launches. */
function meet(biome, side) {
  walker(biome, { id: 'fort', territory: fillTerritory('rival1', side === 'compact' ? 'hegemony' : 'compact', side) });
  w = sim.fort; a = w.attacks; struck = false;
  if (w.side !== side) throw new Error(`${w.side}'s, not ${side}'s`);
  for (const e of sim.enemies) if (e.alive && !w.has(e)) e.alive = false;
  sim.spawnTimer = Infinity;
}
/** Of its attacks only `names` are let begin. */
const only = (...names) => { for (const k of Object.keys(a.lit)) if (a.lit[k] < 0 && !names.includes(k)) a.rests[k] = Math.max(a.rests[k], 1); };
/** No hit throws your ship about, and none brings it down. */
const steady = () => { f.spin.set(0, 0, 0); f.knock = 0; const d = sim.player.dmg; d.hull = Math.max(d.hull, d.hullMax * 0.6); };
/** On, your ship kept `out`, `round`, `up` of it, its nose at `high` over its middle, its fight on if `wakes`, till `done()`. */
const held = (out, round, up, done, { high = 0, speed = 30, names = [], wakes = true, most = 90 } = {}) => {
  for (let t = 0; t < most; t += 1 / 60) {
    f.position.copy(by(out, round, up)); point(mid().clone().add(v(0, high, 0))); f.velocity.copy(nose()).multiplyScalar(speed);
    if (wakes && w.mode === 'work') w.takes(w.core, 'player');
    only(...names); steady();
    if (done()) return;
    sw.advance(1 / 60);
  }
  throw new Error(`never came: ${done}`);
};
const fly = (to, ease = 0.06, throttle = 0.6) => { f.throttle = throttle; sw.input.fire = false; steer(to, ease); };
/** A place `off` to the right of it as you see it, `up` over its middle: what you turn away to. */
const aside = (off, up) => { const d = mid().clone().sub(f.position).setY(0).normalize(); return mid().clone().add(v(-d.z * off, up, d.x * off)); };
/** A shot of yours that ends `part`, once a scene. */
const end = (part) => { if (struck) return; struck = true; const way = v(0, part === w.core ? -1 : 1, 0); sim.projectiles.spawn({ pos: part.flight.position.clone().addScaledVector(way, part.radius + 20), vel: way.multiplyScalar(-300), damage: 1e5, owner: 'player', life: 0.4, radius: 0.8 }); };
/** Fan `i` gone before a scene begins. */
const gone = (...fans) => { for (const i of fans) w.down(Object.assign(w.fans[i], { alive: false }), 'player'); };

export const SCENES = () => ({
  work: {
    words: 'Over a city: a sky fortress, busy with its own war', seconds: 4.2, seat: true,
    set: () => { meet('city', 'hegemony'); held(560, 42, -30, () => true, { wakes: false }); },
    fly: () => fly(mid().clone().add(v(0, 10, 0)), 0.05, 0.7),
  },
  woken: {
    words: 'Hit it, and it turns on you', seconds: 4, seat: true,
    set: () => { meet('city', 'hegemony'); held(430, 62, 50, () => true, { wakes: false, names: ['guns'] }); },
    fly: () => { steady(); only('guns'); engage(w.fans[2]); f.throttle = 0.35; },
  },
  launches: {
    words: 'Its jaws open, and its fighters come out', seconds: 4.4, seat: true,
    set: () => { meet('city', 'hegemony'); held(400, 24, 6, () => w.launching, { high: -6, speed: 45 }); },
    fly: () => { steady(); only(); fly(on(0, 0, -60), 0.3, 0.35); },
  },
  flak: {
    words: 'A ring in the sky: its flak bursts there. Turn away', seconds: 4.6, seat: true,
    set: () => { meet('city', 'hegemony'); held(560, 70, 70, () => a.lit.flak >= 0, { names: ['flak'], speed: 70 }); },
    fly: (u) => { steady(); only('flak'); fly(u < 0.14 ? mid() : aside(170, 90), 0.05, 1); },
  },
  rockets: {
    words: 'Over it: the lids lift, and rockets come up', seconds: 4.4, seat: true,
    set: () => { meet('city', 'hegemony'); held(380, 55, 230, () => a.lit.rockets > 0.05, { high: 25, names: ['rockets'] }); },
    fly: (u) => { steady(); only('rockets'); fly(u < 0.4 ? on(0, 30, 0) : aside(170, 60), 0.05, 0.5); },
  },
  beam: {
    words: 'Under it: a line, then the beam. Fly on out of it', seconds: 5, seat: true,
    set: () => { meet('city', 'hegemony'); held(300, 75, -165, () => a.lit.beam > 0.1, { high: -80, names: ['beam'], speed: 40 }); },
    fly: (u) => { steady(); only('beam'); fly(u < 0.3 ? on(0, -90, 6) : aside(130, -120), 0.04, 0.6); },
  },
  fan: {
    words: 'It flies on four fans. Shoot out two', seconds: 5, seat: true,
    set: () => { meet('city', 'hegemony'); held(330, 60, 60, () => a.lit.guns < 0, { names: ['guns'] }); w.fans[2].dmg.hull *= 0.75; },
    fly: (u) => { steady(); only('guns'); if (w.fans[2].alive) engage(w.fans[2]); else fly(on(-83, 0, -48), 0.05); f.throttle = 0.3; if (u > 0.55) end(w.fans[2]); },
  },
  falls: {
    words: 'Two gone: it sinks, and fires everything it has', seconds: 5, seat: true,
    set: () => { meet('gas', 'compact'); held(400, 50, 80, () => true); gone(3); held(400, 50, 80, () => a.lit.guns < 0 && a.lit.flak < 0 && a.lit.missiles < 0); w.fans[2].dmg.hull = 5; },
    fly: (u) => { steady(); if (u > 0.05) end(w.fans[2]); fly(on(-20, -20, -20), 0.3, 0.4); },
  },
  core: {
    words: 'Its plates fall open: hit the core from below', seconds: 5.4, seat: true,
    set: () => { meet('gas', 'compact'); held(420, 60, 0, () => true); gone(2, 3); held(300, 60, -135, () => w.place.sunk > 60 && a.lit.guns < 0, { high: -70 }); },
    fly: () => { steady(); only('guns', 'missiles'); engage(w.core); f.throttle = 0.35; },
  },
  end: {
    words: 'It comes apart in the air. Good pay, and never needed', seconds: 7.6,
    set: () => { meet('gas', 'compact'); held(420, 60, 0, () => true); gone(2, 3); held(300, 60, -120, () => w.open && w.place.sunk > 88, { high: -70 }); seat = mid().clone(); eye.copy(by(430, 60, 40)); },
    fly: (u) => { steady(); only(); if (u > 0.05) end(w.core); f.position.copy(eye).add(v(0, -40, 0)); f.velocity.set(0, 0, 0); point(seat); },
    eye: (u) => { const t = 1 + 0.25 * u; return v(seat.x + (by(430, 60, 0).x - seat.x) * t, seat.y + 50 + 40 * u, seat.z + (by(430, 60, 0).z - seat.z) * t); },
    at: (u) => v(seat.x, seat.y - 10 - 90 * u, seat.z),
  },
});
