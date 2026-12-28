// The shield vehicle in the attacks on your base (src/sim/basefight.js, src/render/walls.js), as the fight itself flies it: each navy's in its dropship and out of it, on its way up with a siege gun behind
// the wall of light, before your wall, turned to you while your guns have what stood behind it, and its wall breaking. For a change to how it comes, drives, stops or looks there. Between two armies: ground-heavy.mjs.
import { LANDINGS, WAYS } from '../../../src/gen/baseplan.js';
import { attackBase, f, fight, hour, keep, nose, park, point, sim, sw, tough, until, v } from '../kit.js';

let sh, gun, k, eye = null; // (gun: the siege gun or flak tank it covers)
const own = (e) => e === sh?.ship || e === gun?.ship || e === k?.ship;
/** Nobody of theirs but those filmed. */
const alone = () => { for (const e of sim.enemies) if (!e.friendly && !own(e)) e.alive = false; };
const find = () => { sh = fight.vehicles.find((o) => o.wall); gun = sh?.covers; };
/** `by`'s attack, its shield vehicle and a siege gun on way `w` (0: any from its ground), driven till `when`. */
const sets = (by, w, when, { tame = true, ...more } = {}) => {
  let cargo = null;
  for (let seed = 4242; !cargo; seed++) { // (which of the two it covers is the squad's)
    attackBase({ by, seed, size: 'siege', ...more });
    for (let n = 0; n < 9 && !cargo; n++) { const c = fight.driven.load(); if (c.all[1]?.kind === 'siegegun' && c.all[0].kind === 'shield') cargo = c; }
  }
  keep(); k = null; eye = null;
  const { driven } = fight, on = LANDINGS.find((l) => l.id === WAYS[w].from);
  [sh, gun] = driven.setDown(on.id, on, cargo, null, w);
  tough(sh.ship, 30); tough(gun.ship, 30);
  if (tame) for (const g of fight.guns.guns) g.ship.stun = 1e4;
  alone(); park(); until(when, 120); alone();
};
/** `by`'s dropship that brings one, down and about to open. */
const lands = (by) => {
  attackBase({ by, size: 'siege' }); keep(); sh = gun = null; eye = null;
  until(() => { for (const { ship } of fight.vehicles) ship.alive = false; for (const l of fight.landings) if (l.out) l.ship.alive = false; k = fight.landings.find((l) => l.ship.alive && l.ship.lander?.cargo?.all[0].kind === 'shield'); return k?.phase === 'unload'; }, 420);
  alone(); park();
};
const about = (x, y, z) => v(x, y, z).applyQuaternion(k.ship.flight.quaternion).add(k.ship.flight.position);
/** From the shield vehicle: `ahead` of it, `side` of it, `up` over it. */
const by = (ahead, side, up) => { const { x, y, z } = sh.ship.flight.position, s = Math.sin(sh.yaw), c = Math.cos(sh.yaw); return v(x - s * ahead + c * side, y + up, z - c * ahead - s * side); };
/** You fly there from `from` toward `to`. */
const seat = (from, to) => { eye = eye ? eye.lerp(from, 0.06) : from.clone(); f.position.copy(eye); point(to); f.velocity.copy(nose()).multiplyScalar(60); };
const stopped = () => sh.next > sh.lane.hold && sh.wall.up;
const still = () => { if (!sh && !k.ship.lander.cargo) find(); alone(); park(); if (sh) { tough(sh.ship, 30); tough(gun.ship, 30); } };
const HOLD = { hegemony: [-84, 24, -52], compact: [-76, 30, -58] };
const out = (side, words) => ({ words, seconds: 7, cut: true, set: () => { lands(side); for (let i = 0; i < 110; i++) { sw.advance(1 / 30); still(); } }, fly: still, eye: (u) => { const [x, y, z] = HOLD[side]; return about(x, y + 4 * u, z - 12 * u); }, at: (u) => about(0, -10, -26 - 14 * u) });
export const SCENES = {
  'hegemony-out': out('hegemony', "With a squad's siege gun or flak tank, in the place of its tanks"),
  'compact-out': out('compact', "The Compact's, let down on its raft"),
  up: { words: 'Up to your wall, its siege gun behind the light', seconds: 5, cut: true, set: () => sets('hegemony', 1, () => sh.next > 16 && sh.wall.up), fly: still, eye: (u) => by(14 - 14 * u, 78, 36 + 4 * u), at: () => by(-10, 6, 4) },
  before: { words: 'From behind it, the gun shells your base', seconds: 5, cut: true, set: () => sets('compact', 1, stopped), fly: still, eye: (u) => by(-92 + 8 * u, -46, 36), at: () => by(30, 4, 4) },
  front: { words: 'From the front it stops all you have, till it bursts', seconds: 5, seat: true, set: () => sets('hegemony', 1, stopped), fly: () => { still(); seat(by(120, 6, 58), by(-10, 0, 4)); sw.input.fire = true; } },
  above: { words: 'From above you hit what is behind it', seconds: 5, seat: true, set: () => sets('hegemony', 1, stopped), fly: (u) => { still(); seat(by(-22 - 10 * u, 50 - 6 * u, 46), gun.ship.flight.position); sw.input.fire = true; } },
  side: { words: 'Hit it from the side: it turns its wall to you', seconds: 5.5, seat: true, set: () => sets('compact', 1, stopped), fly: (u) => { still(); seat(by.fixed ??= by(8, 120, 34), sh.ship.flight.position); sw.input.fire = u > 0.08; } },
  guns: {
    words: 'and your guns have what it stood before', seconds: 5.5, cut: true,
    set: () => { sets('compact', 1, stopped, { tame: false }); gun.ship.dmg.hull = 150; by.from = by(-64, 74, 46); }, eye: () => by.from, at: () => gun.ship.flight.position.clone().lerp(sh.ship.flight.position, 0.4),
    fly: () => { alone(); f.position.copy(by.off ??= by(20, 260, 60)); f.velocity.set(0, 0, 0); tough(sh.ship, 30); Object.assign(sh, { struck: sim.player, since: sim.time + 5 }); gun.ship.spottedAt = sim.time; },
  },
  night: { words: 'By night', seconds: 4.5, cut: true, set: () => { sets('hegemony', 1, () => sh.next > 16 && sh.wall.up); hour(22.5); }, fly: still, eye: (u) => by(26 - 10 * u, 78, 42), at: () => by(-10, 0, 6) },
};
