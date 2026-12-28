// The great rockets and the arc guns of both navies in the war on the strip (sim/vehicles.js): the rails up and both rockets going, a pair shot on
// its rails, one that comes for you turned inside, an arc along a knot, one at you, and an arc gun broken from behind. You fly for the Compact.
//
//   npm run film -- ground-rockets <out folder> [--stills]
import { eye, f, groundWar, inShip, nose, point, ride, sim, sw, tough, v } from '../kit.js';

const SEEDS = { greatrockets: 4242, arcgun: 5 }; // battles that have one of each army, early
let fight, field, who = null, spot = null, path = null;
const over = (u, w, up = 0) => { const x = field.at.x(u, w), z = field.at.z(u, w); return v(x, sim.terrain.surfaceAt(x, z) + up, z); };
const away = () => { f.position.copy(over(-300, 0, 500)); f.velocity.set(0, 0, 0); sw.input.fire = false; };
/** On for `most` seconds or till `done()`, every frame drawn, you out of their way. */
function on(most, done = () => false) { for (let t = 0; t < most && !done(); t += 1 / 60) { away(); sw.advance(1 / 60); } }
/** The battle of `sectorSeed`, `been` seconds old. */
function war(been, sectorSeed) {
  inShip('wayfarer', { side: 'compact', secondaries: ['seeker', 'seeker'] });
  groundWar('push', { n: 8, sectorSeed });
  fight = sim.groundFight;
  field = fight.field;
  sim.invincible = true;
  on(been);
}
/** Army `a`'s first `kind` that `fits`, waited for, in the battle of `seed`; else it is said. After a change to how armies fight another seed may be wanted. */
function find(kind, a, fits, seed = SEEDS[kind]) {
  war(10, seed);
  who = null;
  on(260, () => (who = fight.armies[a].driven.list.find((x) => x.kind === kind && x.ship.alive && fits(x)) ?? null));
  if (!who) throw new Error(`no ${kind} of army ${a} does so`);
  tough(who.ship, 20);
}
/** The place `far` before it (behind it under nought), `up` over it and `off` to its side, never in the ground. */
const by = (far, up, off) => { const p = who.ship.flight.position, s = Math.sin(who.yaw), c = Math.cos(who.yaw), x = p.x - s * far + c * off, z = p.z - c * far - s * off; return v(x, Math.max(p.y + up, sim.terrain.surfaceAt(x, z) + 5), z); };
const near = (words, seconds, kind, a, fits, at, up = 6, fov = 45) => ({ words, seconds, fov, rigid: true, set: () => find(kind, a, fits), fly: away, eye: () => by(...at), at: () => who.ship.flight.position.clone().add(v(0, up, 0)) });
const rising = (x) => x.salvo.mode === 'set' && x.salvo.up < 0.05, risen = (from) => (x) => x.salvo.mode === 'set' && x.salvo.up > from, fills = (x) => x.lit > 0 && x.ship.ai.charge < 0.1;
/** Whether arc gun `x` has just begun to fill for a vehicle with others an arc's leap from it, and no wall of light near them. */
function leaps(x) {
  const e = x.foe, p = e?.grounded && fills(x) && e.flight.position;
  return p && !sim.walls.some((w) => w.up && Math.hypot(w.sheet.x - p.x, w.sheet.z - p.z) < 90) && fight.armies.some((a) => a.driven.list.some((o) => o.ship !== e && o.ship.alive && o.ship.side === e.side && o.ship.flight.position.distanceTo(p) < 56));
}
/** An arc gun of army `a` and whom it is about to strike, from `off` to the side of the way between. */
const stroke = (words, seconds, a, off) => ({
  words, seconds, fov: 58, rigid: true, fly: away, eye: () => spot, at: () => path,
  set() {
    find('arcgun', a, leaps);
    const p = who.ship.flight.position, q = who.foe.flight.position, on = q.clone().sub(p).setY(0).normalize();
    tough(who.foe, 20);
    path = p.clone().lerp(q, 0.62);
    spot = path.clone().add(v(-on.z * off, 0, on.x * off));
    spot.y = Math.max(path.y, sim.terrain.surfaceAt(spot.x, spot.z)) + 32;
  },
});
/** The seat's camera behind you again, wherever you were put. */
function settle() {
  const p = f.position.clone(), way = nose().multiplyScalar(55);
  for (let i = 0; i < 40; i++) { f.position.copy(p); f.velocity.copy(way); sw.advance(1 / 60); }
  f.position.copy(p);
}
/** You `at(t)` round it (turn from its front, how far, how high), your guns on it. */
function before(at) {
  const p = who.ship.flight.position.clone(), yaw = who.yaw;
  path = (t) => { const [turn, far, up] = at(t), a = yaw + turn, x = p.x - Math.sin(a) * far, z = p.z - Math.cos(a) * far; return v(x, Math.max(p.y + up, sim.terrain.surfaceAt(x, z) + 14), z); };
  spot = who.ship;
  ride(path, 0);
  point(spot.flight.position);
  settle();
}
const flown = (seconds, from, till) => (u) => {
  f.position.copy(path(u * seconds));
  const p = spot.flight.position;
  point(v(p.x, p.y + (who.salvo?.up !== undefined ? 6 + 9 * who.salvo.up : 5), p.z)); // (at the rockets, which rise)
  sw.input.fire = u > from && u < till;
};
let rocket = null, last = 0;

export const SCENES = {
  rails: near('Great rockets: four seconds for their rails to rise', 8, 'greatrockets', 1, rising, [52, 14, 46], 9, 52),
  lands: { words: 'Each to where the most stand', seconds: 7, fov: 55, rigid: true, set: () => { find('greatrockets', 0, risen(0.9)); }, fly: away, eye: () => by(-70, 34, 40), at: () => { const p = who.ship.flight.position, m = who.mark ?? p; return p.clone().lerp(m, 0.5).add(v(0, 20, 0)); } },
  shot: { words: 'Shoot them on their rails', seconds: 6, seat: true, set: () => { find('greatrockets', 1, rising); tough(who.ship, 1); before((t) => [-0.7, 150 - 9 * t, 45]); }, fly: flown(6, 0.05, 1) },
  yours: {
    words: 'Hurt it, and its second is for you. Turn inside it', seconds: 5.5, seat: true,
    set() {
      find('greatrockets', 1, risen(0.93));
      who.owed = 1e4;
      before((t) => [0.25, 380 - 6 * t, 120]);
      for (let t = 0; t < 9 && !rocket; t += 1 / 60) { ride(path, t); sw.advance(1 / 60); sim.ordnance.forEachActive((o) => { if (o.skin > 0 && o.target === sim.player) rocket = o; }); }
      if (!rocket) throw new Error('none came for you');
      point(rocket.pos);
      settle();
    },
    fly(u) { // toward it, then hard round inside its turn
      const t = u * 5.5, dt = Math.max(0, t - last), hard = t > 1.1 && t < 4.2;
      last = t;
      sw.input.fire = false;
      const d = nose(), side = v(-d.z, 0, d.x).normalize();
      if (hard) d.addScaledVector(side, 1.5 * dt).normalize();
      f.position.addScaledVector(d, 62 * dt);
      point(f.position.clone().addScaledVector(d, 100));
    },
  },
  arc: stroke('An arc gun fills its horns, strikes one, and on to those beside', 5, 0, 98),
  theirs: stroke('Theirs', 4, 1, 98),
  near: { words: 'Nearer to one than 160 and it is for you', seconds: 4.5, seat: true, set: () => { find('arcgun', 1, (x) => x.lit === 0 && x.wait < 0.3); before((t) => [0.35, 125 - 4 * t, 48]); who.wait = who.lit = 0; }, fly: flown(4.5, 2, 1) },
  back: { words: 'Its coils stand open on its back: twice the damage', seconds: 6, seat: true, set: () => { find('arcgun', 1, (x) => x.ship.ai.charge > 0 || x.lit > 0); tough(who.ship, 1 / 60); before((t) => [Math.PI, 115 - 8 * t, 42]); }, fly: flown(6, 0.1, 1) },
};
