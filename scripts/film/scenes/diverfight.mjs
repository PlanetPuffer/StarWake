// The diving warship as it is met and fought (src/sim/diverfight.js): at its own work on the horizon, hunting you from under the
// sea, its missiles and its spouts from your seat, the boil and the rise, its broadsides, a gun house shot out, its vents under
// their lids, the steam as they shut, the dive, and its end. For a change to how that fight looks.
//
//   npm run film -- diverfight <out> [--stills]
import { engage, f, nose, point, sim, steer, sw, tough, v, walker } from '../kit.js';

let w, a, hunts; // it, its attacks, and whether it is to turn on you
const mid = () => w.body.flight.position.clone().setY(w.water);
/** A place `out` from its middle, `round` degrees from its bow, `up` over the sea. */
const by = (out, round, up) => { const t = w.place.yaw + (round * Math.PI) / 180, p = mid(); return v(p.x - Math.sin(t) * out, Math.max(w.water, sim.terrain.surfaceAt(p.x - Math.sin(t) * out, p.z - Math.cos(t) * out)) + up, p.z - Math.cos(t) * out); };
/** The warship met on an ocean, woken unless `works`, and nothing else that fights. */
function meet(works = false) {
  walker('ocean', { id: 'diver' });
  w = sim.diver; a = w.attacks;
  for (const e of sim.enemies) if (e.alive && !w.has(e)) e.alive = false;
  sim.spawnTimer = Infinity;
  hunts = !works;
}
/** On, your ship kept `out`, `round`, `up` of it with its nose on it, till `done()`; then on its way at `speed`. */
const held = (out, round, up, done, speed = 30, most = 90) => {
  for (let t = 0; t < most; t += 1 / 60) {
    f.position.copy(by(out, round, up)); point(mid().add(v(0, 14, 0))); f.velocity.set(0, 0, 0);
    if (hunts && w.mode === 'work' && !w.under) w.takes(w.core, 'player'); // only up can it be hit
    if (done()) { f.velocity.copy(nose()).multiplyScalar(speed); return; }
    sw.advance(1 / 60);
  }
  throw new Error(`never came: ${done}`);
};
const fly = (to, ease = 0.06, throttle = 1) => { f.throttle = throttle; sw.input.fire = false; steer(to, ease); };
/** One shot that ends `part`. */
const end = (part) => sim.projectiles.spawn({ pos: part.flight.position.clone().add(v(0, part.radius + 8, 0)), vel: v(0, -300, 0), damage: 1e5, owner: 'player', life: 0.4, radius: 0.8 });

export const SCENES = () => ({
  work: {
    words: 'Out at sea on an ocean planet: a warship busy with its own war', seconds: 5,
    set: () => { meet(true); held(620, 62, 140, () => w.stage === 'open' && w.lids >= 1); },
    fly: () => fly(mid().add(v(0, 70, 0)), 0.02, 0.2),
    eye: (u) => by(250 - 30 * u, 28 + 26 * u, 34 + 16 * u), at: () => mid().add(v(0, 18, 0)),
  },
  dives: {
    words: 'Hit it, and it goes under', seconds: 4.5,
    set: () => { meet(); held(420, 100, 120, () => w.mode === 'fight' && w.stage === 'open' && w.clock > 21.2); },
    fly: () => fly(mid().add(v(0, 90, 0)), 0.03, 0.2),
    eye: (u) => by(225, 66 + 16 * u, 62), at: () => mid().add(v(0, 8, 0)),
  },
  missiles: {
    words: 'White rings on the water: missiles come up through them', seconds: 5, seat: true,
    set: () => { let was = false; meet(); held(330, 70, 120, () => { const lit = w.mode === 'fight' && w.under && w.clock > 1 && a.lit.missiles >= 0, now = lit && !was; was = lit; return now; }); },
    fly: (u) => fly(u < 0.6 ? mid().add(v(0, 40 + 60 * u, 0)) : by(420, 120, 190), 0.03, u < 0.6 ? 0.2 : 1),
  },
  spout: {
    words: 'The sea swells where you are heading: turn away', seconds: 5.5, seat: true,
    set: () => { let had = false; meet(); held(480, 60, 75, () => { had ||= w.mode === 'fight' && w.under && a.spouts.length > 0; return had && a.spouts.length === 0; }, 60); },
    fly: (u) => fly(u < 0.45 ? mid().add(v(0, 70, 0)) : by(300, 95, 90), 0.02, 0.45),
  },
  rises: {
    words: 'The sea boils, and it comes up', seconds: 5.5,
    set: () => { meet(); held(430, 100, 130, () => w.mode === 'fight' && w.stage === 'under' && w.clock > 5.7); },
    fly: () => fly(mid().add(v(0, 90, 0)), 0.03, 0.2),
    eye: (u) => by(235 - 25 * u, 50 + 14 * u, 48 - 10 * u), at: () => mid().add(v(0, 14, 0)),
  },
  guns: {
    words: 'Up, its two gun houses follow you: keep changing your turn', seconds: 4.5, seat: true,
    set: () => { meet(); held(400, 80, 90, () => w.stage === 'guns' && a.lit.shells > 0.8, 60); },
    fly: (u) => fly(u < 0.35 ? mid().add(v(0, 50, 0)) : by(420, 130, 220), 0.05, 0.8),
  },
  house: {
    words: 'Its gun houses can be shot out', seconds: 5, seat: true,
    set: () => { meet(); held(330, 58, 80, () => w.mode === 'fight' && w.stage === 'guns' && w.clock > 8 && !w.under, 40); tough(w.houses[0], 1); },
    fly: (u) => { if (w.houses[0].alive) { engage(w.houses[0]); f.throttle = 0.25; if (u > 0.45) end(w.houses[0]); } else fly(by(360, 95, 110), 0.03, 0.4); },
  },
  vents: {
    words: 'The lids lift: its vents are bare. Now', seconds: 6, seat: true,
    set: () => { meet(); held(330, 100, 105, () => w.mode === 'fight' && w.stage === 'open' && w.lids > 0.05, 40); },
    fly: () => { engage(w.core); f.throttle = 0.25; },
  },
  steam: {
    words: 'They come down on the fire: be clear of the steam', seconds: 4.5,
    set: () => { meet(); held(170, 100, 70, () => a.lit.steam > 0.05, 30); },
    fly: () => fly(by(480, 150, 240), 0.06, 1),
    eye: (u) => by(215 - 10 * u, 74 + 10 * u, 60), at: () => mid().add(v(0, 16, 0)),
  },
  end: {
    words: 'Sunk: its back breaks, and the sea takes it', seconds: 11.5,
    set: () => { meet(); held(300, 100, 100, () => w.mode === 'fight' && w.stage === 'open' && w.lids >= 1, 40); w.core.dmg.hull = 6; },
    fly: (u) => { if (w.core.alive) { engage(w.core); f.throttle = 0.2; if (u > 0.05) end(w.core); } else fly(by(620, 130, 260), 0.05); },
    eye: (u) => by(270 - 20 * u, 62 + 24 * u, 66 + 14 * u), at: () => mid().add(v(0, 14, 0)),
  },
});
