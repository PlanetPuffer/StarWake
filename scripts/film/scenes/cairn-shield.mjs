// The shield vehicle in the attacks on your base (src/sim/basefight.js, src/render/walls.js), as the fight itself flies it: each navy's in its dropship and out of it, on its way up with its tank behind
// the wall of light, before your wall, turned to you while your guns have what stood behind it, and its wall breaking. For a change to how it comes, drives, stops or looks there. Between two armies: ground-heavy.mjs.
import { LANDINGS, WAYS } from '../../../src/gen/baseplan.js';
import { attackBase, f, fight, hour, keep, nose, park, point, sim, sw, tough, until, v } from '../kit.js';

let sh, tank, k, eye = null;
const own = (e) => e === sh?.ship || e === tank?.ship || e === k?.ship;
/** Nobody of theirs but those filmed. */
const alone = () => { for (const e of sim.enemies) if (!e.friendly && !own(e)) e.alive = false; };
const find = () => { sh = fight.vehicles.find((o) => o.wall); tank = fight.vehicles.find((o) => o.squad === sh?.squad && o !== sh); };
/** `by`'s attack, its shield vehicle and tank on way `w` (0: any from its ground), driven till `when`. */
const sets = (by, w, when, { tame = true, ...more } = {}) => {
  attackBase({ by, ...more }); keep(); k = null; eye = null;
  const { driven } = fight, on = LANDINGS.find((l) => l.id === WAYS[w].from);
  let cargo;
  do cargo = driven.load(); while (cargo.all[0].kind !== 'shield');
  [sh, tank] = driven.setDown(on.id, on, cargo, null, w);
  tough(sh.ship, 30); tough(tank.ship, 30);
  if (tame) for (const g of fight.guns.guns) g.ship.stun = 1e4;
  alone(); park(); until(when, 120); alone();
};
/** `by`'s dropship that brings one, down and about to open. */
const lands = (by) => {
  attackBase({ by }); keep(); sh = tank = null; eye = null;
  until(() => { for (const { ship } of fight.vehicles) ship.alive = false; for (const l of fight.landings) if (l.out) l.ship.alive = false; k = fight.landings.find((l) => l.ship.alive && l.ship.lander?.cargo?.all[0].kind === 'shield'); return k?.phase === 'unload'; }, 420);
  alone(); park();
};
const about = (x, y, z) => v(x, y, z).applyQuaternion(k.ship.flight.quaternion).add(k.ship.flight.position);
/** From the shield vehicle: `ahead` of it, `side` of it, `up` over it. */
const by = (ahead, side, up) => { const { x, y, z } = sh.ship.flight.position, s = Math.sin(sh.yaw), c = Math.cos(sh.yaw); return v(x - s * ahead + c * side, y + up, z - c * ahead - s * side); };
/** You fly there from `from` toward `to`. */
const seat = (from, to) => { eye = eye ? eye.lerp(from, 0.06) : from.clone(); f.position.copy(eye); point(to); f.velocity.copy(nose()).multiplyScalar(60); };
const stopped = () => sh.next > sh.lane.hold && sh.wall.up;
const still = () => { if (!sh && !k.ship.lander.cargo) find(); alone(); park(); if (sh) { tough(sh.ship, 30); tough(tank.ship, 30); } };
const HOLD = { hegemony: [-46, 4, -84], compact: [-34, 22, -78] };
const out = (side, words) => ({ words, seconds: 7.5, cut: true, set: () => { lands(side); for (let i = 0; i < 60; i++) { sw.advance(1 / 30); still(); } }, fly: still, eye: (u) => { const [x, y, z] = HOLD[side]; return about(x + 12 * u, y + 6 * u, z - 12 * u); }, at: (u) => about(0, -10, -18 - 14 * u) });
export const SCENES = {
  'hegemony-out': out('hegemony', 'With one tank, in the place of a whole squad'),
  'compact-out': out('compact', "The Compact's, let down on its raft"),
  up: { words: 'Up to your wall, its tank behind the light', seconds: 5, cut: true, set: () => sets('hegemony', 1, () => sh.next > 16 && sh.wall.up), fly: still, eye: (u) => by(62 - 14 * u, 84, 34 + 4 * u), at: () => by(-22, 6, 4) },
  before: { words: 'From there it shells your wall, through the sheet', seconds: 5, cut: true, set: () => sets('compact', 1, stopped), fly: still, eye: (u) => by(-92 + 8 * u, -46, 36), at: () => by(30, 4, 4) },
  front: { words: 'From the front it stops all you have', seconds: 5, seat: true, set: () => sets('hegemony', 1, stopped), fly: () => { still(); seat(by(120, 6, 58), by(-10, 0, 4)); sw.input.fire = true; } },
  above: { words: 'From above you hit what is behind it', seconds: 5, seat: true, set: () => sets('hegemony', 1, stopped), fly: (u) => { still(); seat(by(66 - 30 * u, 48, 112), tank.ship.flight.position); sw.input.fire = true; } },
  side: { words: 'Hit it from the side: it turns its wall to you', seconds: 5.5, seat: true, set: () => sets('compact', 1, stopped), fly: (u) => { still(); seat(by.fixed ??= by(8, 120, 34), sh.ship.flight.position); sw.input.fire = u > 0.08; } },
  guns: {
    words: 'and your guns have the tank it stood before', seconds: 5.5, cut: true,
    set: () => { sets('compact', 1, stopped, { tame: false }); tank.ship.dmg.hull = 150; by.from = by(-64, 74, 46); }, eye: () => by.from, at: () => tank.ship.flight.position.clone().lerp(sh.ship.flight.position, 0.4),
    fly: () => { alone(); f.position.copy(by.off ??= by(20, 260, 60)); f.velocity.set(0, 0, 0); tough(sh.ship, 30); Object.assign(sh, { struck: sim.player, since: sim.time + 5 }); tank.ship.spottedAt = sim.time; },
  },
  night: { words: 'By night', seconds: 4.5, cut: true, set: () => { sets('hegemony', 1, () => sh.next > 22 && sh.wall.up); hour(22.5); }, fly: still, eye: (u) => by(74 - 10 * u, 78, 46), at: () => by(-16, 0, 6) },
};
