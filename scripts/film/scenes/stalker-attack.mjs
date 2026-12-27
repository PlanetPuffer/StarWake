// The stalkers in the attack on your base (src/sim/stalkers.js, src/render/stalkerlook.js), as the fight itself flies them: each navy's out of
// its dropship, walking, crouching and leaping your wall, getting out of its dropship as you shoot that down, shot down in the air, and loose among the guns. For a change to how they come, walk,
// leap or fight. Their models alone: stalkers.mjs.
import { LANDINGS, WAYS } from '../../../src/gen/baseplan.js';
import { attackBase, engage, f, fight, from, keep, nose, park, point, sim, steer, sw, tough, until, v } from '../kit.js';

const EAST = 2; // of WAYS: the one through the fourth section
let one, k;
/** Nobody of theirs but the stalkers. */
const alone = () => { for (const e of sim.enemies) if (!e.friendly && e !== one?.ship && e !== k?.ship && !e.ai?.walker) e.alive = false; };
/** `by`'s attack, with a stalker on its way to the wall. */
const walks = (by, more = {}) => {
  attackBase({ by, ...more }); keep(); k = null;
  const { driven } = fight, on = LANDINGS.find((l) => l.id === WAYS[EAST].from);
  [one] = driven.setDown(on.id, on, driven.load(true), null, EAST);
  tough(one.ship, 30); alone(); park();
};
/** …stopped before it, or `t` seconds of its leap in. */
const wall = (by, before = () => one.leap?.held > 0) => { walks(by); until(before, 90); alone(); };
/** `by`'s dropship that brings one, down on the ground. */
const lands = (by, seed) => {
  attackBase({ by, seed }); keep(); one = null;
  until(() => { for (const { ship } of fight.vehicles) ship.alive = false; k = fight.landings.find((l) => l.ship.lander?.cargo?.all.length === 1); return k?.phase === 'unload'; }, 420);
  one = { ship: k.ship }; alone(); park();
};
/** `by`'s dropship that brings one, `t` seconds into its glide; over the town first, where `over`. */
const comes = (by, t, over = false) => {
  attackBase({ by }); keep(); one = null;
  until(() => { for (const { ship } of fight.vehicles) ship.alive = false; k = fight.landings.find((l) => l.ship.lander?.cargo?.all.length === 1); return k?.phase === 'glide' && k.t >= (over ? 0 : t); }, 420);
  if (over) { k.from.copy(v(k.spot.x, 0, k.spot.z).setLength(Math.hypot(k.spot.x, k.spot.z) - 900)); k.t = t; }
  one = { ship: k.ship }; alone(); park(); sw.advance(0.05);
};
/** It is shot down with you `far` off, and what gets out of it is the one filmed. */
const downed = () => {
  const { ship } = k;
  if (!ship.alive) return;
  ship.dmg.shield = 0; ship.dmg.hull = 1;
  sim.projectiles.spawn({ pos: ship.flight.position.clone().add(v(0, 40, 0)), vel: v(0, -900, 0), damage: 60, life: 1, radius: 2, owner: 'player' });
};
const got = () => { one = fight.vehicles.find((o) => o.walker && o.ship.alive) ?? one; return one; };
/** You fly in to `near` off `to`, your nose eased onto it. */
const seat = (to, near = 150) => {
  seat.to.lerp(to, 0.14);
  const way = seat.was.clone().sub(seat.to);
  seat.was.lerp(seat.to.clone().add(way.setLength(near)).setY(Math.max(212, seat.to.y + 0.28 * near)), 0.03);
  f.position.copy(seat.was); point(seat.to); f.velocity.copy(nose()).multiplyScalar(60);
};
/** Out from where it lands by `u`, away from the wall, `side` along it, `up` over the ground. */
const landing = (u, side, up) => { const { to } = got().fall ?? landing.was ?? { to: k.spot }, a = one.yaw ?? landing.yaw ?? 0; if (one.fall) { landing.was = one.fall; landing.yaw = a; } return v(to.x + Math.sin(a) * u + Math.cos(a) * side, 200 + up, to.z + Math.cos(a) * u - Math.sin(a) * side); };
const about = (x, y, z) => v(x, y, z).applyQuaternion(k.ship.flight.quaternion).add(k.ship.flight.position);
const body = (up = 0) => one.ship.flight.position.clone().add(v(0, up, 0));
/** Out from the wall where it leaps by `u`, `side` along it, `up` over the ground. */
const place = (u, side, up) => { const [x, z] = WAYS[EAST].points[WAYS[EAST].breach], l = one.leap ?? place.was; place.was = l; return v(x + l.ox * u + l.oz * side, 200 + up, z + l.oz * u - l.ox * side); };
const NAME = { hegemony: 'The Hegemony stalker', compact: "The Compact's" };
const out = (by, seed, seconds) => ({
  words: by === 'hegemony' ? 'It comes alone in a dropship, folded up' : "The Compact's walks off the raft", seconds, cut: true, set: () => { place.was = null; lands(by, seed); }, fly: () => { alone(); park(); },
  eye: (u) => about(-58 + 14 * u, 4 + 4 * u, -72 - 10 * u), at: () => { const o = fight.vehicles.find((q) => q.walker); return o ? o.ship.flight.position.clone().lerp(k.ship.flight.position, 0.25) : about(0, -4, -10); },
});

export const SCENES = {
  'hegemony-out': out('hegemony', 4242, 5.9),
  'compact-out': out('compact', 4242, 5.5),
  walk: { words: 'It walks to your wall', seconds: 3.5, cut: true, set: () => { walks('hegemony'); until(() => one.next > 20, 60); alone(); }, fly: () => { alone(); park(); }, eye: (u) => body().add(v(6 - 8 * u, 5, 30)), at: () => body(1) },
  outside: { words: 'It crouches, its jets light: hit it now', seconds: 5.2, cut: true, set: () => wall('hegemony', () => one.leap), fly: () => { alone(); park(); }, eye: (u) => place(66 - 8 * u, 40, 13 + 14 * u), at: () => body(2) },
  inside: { words: 'Over the wall', seconds: 6, cut: true, set: () => wall('compact', () => one.leap?.held > 1.9), fly: () => { alone(); park(); }, eye: (u) => place(-64, 26 - 6 * u, 8), at: () => body(3) },
  bail: {
    words: 'Shoot its dropship down, and it gets out', seconds: 9, seat: true,
    set: () => { comes('hegemony', 8.5); const { position: p } = k.ship.flight; from(p, 150, 18, 95); seat.was = f.position.clone(); seat.to = p.clone(); for (let i = 0; i < 12; i++) { seat(p); sw.advance(0.05); } },
    fly: (u) => { alone(); if (u > 0.16) downed(); got(); seat(body(), u > 0.16 ? 46 : 150); sw.input.fire = u > 0.02 && u < 0.16; },
  },
  springs: {
    words: 'Near the wall it lands, and springs straight over', seconds: 8.5, cut: true, set: () => { landing.was = null; comes('compact', 9.4, true); downed(); until(() => got().walker, 1); tough(one.ship, 30); alone(); },
    fly: () => { alone(); park(); got(); }, eye: (u) => landing(-86 + 10 * u, 58 - 8 * u, 20), at: () => body(2),
  },
  air: {
    words: 'In the air your guns for ships can hit it, and so can you', seconds: 5, hud: 'comms', cut: true, set: () => { wall('compact', () => one.leap?.held > 1.3); one.ship.dmg.hull = one.ship.dmg.hullMax /= 30; from(body(), 150, 45, 50); point(body(4)); },
    fly: () => { alone(); if (one.ship.alive && one.walker.air) { engage(one.ship); if (one.leap?.t > 2) { const at = f.position.clone(); sim.projectiles.spawn({ pos: at, vel: body().sub(at).setLength(900), damage: 1e4, life: 1, radius: 2, owner: 'player' }); } } else if (one.ship.alive) { f.velocity.set(0, 0, 0); point(body(8)); } },
    eye: () => body().lerp(f.position, 0.45).add(v(0, 12, 0)).add(place(0, 30, 0).sub(place(0, 0, 0))), at: () => body(2),
  },
  legs: {
    words: 'Shoot its legs off: with two gone it lies there and burns', seconds: 6, cut: true, set: () => { walks('hegemony'); until(() => one.next > 24, 60); alone(); one.ship.dmg.hull = one.ship.dmg.hullMax /= 30; },
    fly: (u) => {
      alone(); park();
      const n = u > 0.55 ? 0 : u > 0.15 ? 2 : -1, { off } = one.walker;
      if (n < 0 || off.has(n)) return;
      const { foot } = one.rig.legs[n], q = one.ship.flight.quaternion, way = v(-Math.sign(foot[0]), 0, 0).applyQuaternion(q), at = v(foot[0] * 0.8, 0.5, foot[2] * 0.8).applyQuaternion(q).add(body()).addScaledVector(way, -4);
      sim.projectiles.spawn({ pos: at, vel: way.multiplyScalar(500), damage: 0.12 * one.ship.dmg.hullMax, life: 0.2, radius: 0.5, owner: 'player' });
    },
    eye: (u) => { const q = one.ship.flight.quaternion; return body().add(v(30, 9, -14 + 6 * u).applyQuaternion(q)); }, at: () => body(),
  },
  loose: { words: 'Loose inside, it goes for your guns, then the tower', seconds: 4.9, cut: true, set: () => { wall('hegemony', () => one.walker.air); until(() => !one.leap && one.next > one.lane.breach + 7, 40); alone(); }, fly: () => { alone(); park(); }, eye: (u) => body().add(v(44 - 14 * u, 17, 38 - 16 * u)), at: () => body(-1).lerp(v(0, 199, 0), 0.08) },
};
