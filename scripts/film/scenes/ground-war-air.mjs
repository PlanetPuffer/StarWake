// The air over two armies (src/sim/warair.js): a lot of theirs out of the haze, the fight for the sky at mid height, one going down burning into the field,
// theirs on your tanks, and two strafers of yours that bomb a post. One battle from end to end, so its scenes come in this order.
// Staged: the moment each scene begins at; those you shoot at have a quarter of their hull, the raider and the bombers followed eight times theirs; `falls` is shot down for you; the two lots that bring the
// bombers go at once. All they do is the game's own.
//
//   npm run film -- ground-war-air <out folder> [--stills]
import { V, engage, eye, f, groundWar, nose, point, ride, sim, steer, sw, tough, v } from '../kit.js';

let fight, field, air, front, prey, one, path, spot, from, went, t0;
const worn = new Set();
const over = (u, w, up = 0) => { const x = field.at.x(u, w), z = field.at.z(u, w); return v(x, sim.terrain.surfaceAt(x, z) + up, z); };
const middle = () => (fight.armies[0].fore + 1200 - fight.armies[1].fore) / 2;
const high = (p) => p.y - sim.terrain.surfaceAt(p.x, p.z);
const alive = (list) => list.filter((e) => e.alive);
/** On till `done()` or for `most` seconds, every frame drawn, you high over your own end of it. */
function on(most, done = () => false) {
  for (let t = 0; t < most && !done(); t += 1 / 60) { f.position.copy(over(middle() - 420, 0, 260)); f.velocity.set(0, 0, 0); sw.input.fire = false; sw.advance(1 / 60); }
  front = middle();
}
function war() {
  if (!sim?.groundFight?.places) { groundWar('push', { n: 5 }); fight = sim.groundFight; ({ field, air } = fight); on(14); }
  front = middle();
}
/** The seat's camera behind you again before the scene begins. */
function settle(speed = 60) {
  const p = f.position.clone(), way = nose().multiplyScalar(speed);
  for (let i = 0; i < 40; i++) { f.position.copy(p); f.velocity.copy(way); sw.advance(1 / 60); }
  f.position.copy(p);
}
const shoot = (e) => sim.projectiles.spawn({ pos: e.flight.position.clone().add(v(0, 10, 0)), vel: v(0, -900, 0), damage: 1e6, owner: 'player', life: 0.05, radius: 3 });
const ahead = (e) => e.flight.position.clone().sub(f.position).normalize().dot(nose());
/** At whichever of theirs flies nearest your nose, one after another, never far from the front. */
function dogfight() {
  const p = f.position, home = over(front, 0, 100), near = (e) => (e.flight.position.distanceTo(p) + 1.6 * e.flight.position.distanceTo(home)) * (2.2 - ahead(e));
  if (!prey?.alive || prey.flight.position.distanceTo(p) > 420) prey = alive(air.theirs).sort((a, b) => near(a) - near(b))[0] ?? null;
  if (prey && !worn.has(prey)) { worn.add(prey); tough(prey, 0.25); }
  if (prey && high(p) > 34 && prey.flight.position.distanceTo(p) > 40 && p.distanceTo(home) < 420) { engage(prey); return; }
  sw.input.fire = false; f.throttle = 0.6;
  steer(high(p) < 60 ? p.clone().addScaledVector(nose().setY(0).normalize(), 100).add(v(0, 45, 0)) : home, 0.1);
}
/** Where one shot down at `p`, flying at `s`, is `t` seconds on (render/fallen.js). */
const curve = (p, s, t) => p.clone().addScaledVector(s, t).add(v(0, -11 * t * t, 0));

export const SCENES = {
  lot: {
    words: 'Out of the haze: a lot of theirs', seconds: 7, fov: 55, rigid: true,
    set: () => {
      war();
      const seen = new Set(air.theirs);
      on(70, () => air.theirs.some((e) => !seen.has(e)));
      one = air.theirs.find((e) => !seen.has(e)) ?? air.theirs[0];
      on(1.5);
      eye.copy(one.flight.position).add(v(0, 12, 0));
    },
    fly: () => { f.position.copy(over(front - 420, 0, 260)); },
    eye: (u) => { // beside its lead and a little ahead, then let go by
      const p = one.flight.position, w = one.flight.velocity.clone().setY(0).normalize();
      return eye.clone().lerp(p.clone().addScaledVector(w, 34 - 70 * u).add(v(-w.z * 30, 11, w.x * 30)), 0.12);
    },
    at: () => one.flight.position.clone().addScaledVector(one.flight.velocity.clone().setY(0).normalize(), 6),
  },
  fight: {
    words: 'The fight for the sky', seconds: 13, seat: true,
    set: () => { war(); prey = null; settle(60); }, fly: dogfight,
  },
  falls: {
    words: 'Whoever is shot down falls', seconds: 6, fov: 55, rigid: true,
    set: () => {
      war();
      const fit = (e) => e.role !== 'gunboat' && high(e.flight.position) > 85 && high(e.flight.position) < 190 && e.flight.velocity.length() > 40 && Math.abs(field.at.v(e.flight.position.x, e.flight.position.z)) < 190;
      on(60, () => air.theirs.some((e) => e.alive && fit(e)));
      one = air.theirs.find((e) => e.alive && fit(e)) ?? air.theirs[0];
      from = one.flight.position.clone(); went = one.flight.velocity.clone().setY(0); t0 = 0;
      const side = v(-went.z, 0, went.x).normalize(), end = curve(from, went, 3), masts = (p) => Math.min(...fight.places.map((q) => Math.hypot(q.mast.x - p.x, q.mast.z - p.z)));
      spot = [95, -95].map((k) => end.clone().addScaledVector(side, k).addScaledVector(went, 0.5)).sort((a, b) => masts(b) - masts(a))[0]; spot.y = sim.terrain.surfaceAt(spot.x, spot.z) + 40;
      eye.copy(spot);
    },
    fly: (u) => {
      if (u * 6 >= 0.8 && one.alive) { from = one.flight.position.clone(); went = one.flight.velocity.clone(); t0 = u * 6; shoot(one); }
      f.position.copy(over(front - 420, 0, 260));
    },
    eye: () => spot,
    at: (u) => { if (one.alive) return one.flight.position.clone(); const p = curve(from, went, u * 6 - t0); p.y = Math.max(p.y, sim.terrain.surfaceAt(p.x, p.z) + 5); return p.distanceTo(from) > 600 ? from : p; },
  },
  raid: {
    words: 'One lot in two goes for your tanks', seconds: 8, fov: 58, rigid: true,
    set: () => {
      war();
      const at = () => air.theirs.find((e) => e.alive && e.raid && e.raids?.alive && e.ai.quarry === e.raids && e.raids.flight.position.distanceTo(e.flight.position) < 420);
      on(120, () => Boolean(at()));
      one = at() ?? air.theirs[0]; prey = one.raids ?? one; one.dmg.hull = one.dmg.hullMax *= 8;
      eye.copy(one.flight.position).add(v(0, 20, 0));
    },
    fly: () => { f.position.copy(over(front - 420, 0, 260)); },
    eye: () => { // behind the one that goes in, over its shoulder
      const p = one.flight.position, w = one.flight.velocity.clone().setY(0).normalize();
      return eye.clone().lerp(p.clone().addScaledVector(w, -42).add(v(-w.z * 12, 13, w.x * 12)), 0.1);
    },
    at: () => one.flight.position.clone().lerp(prey.flight.position, 0.3),
  },
  run: {
    words: 'Break two lots, and your bombers go in', seconds: 10, fov: 58, rigid: true,
    set: () => {
      war();
      f.position.copy(over(front - 420, 0, 200));
      for (let i = 0; i < 12 && !air.bombers.length; i++) { for (const e of alive(air.theirs)) shoot(e); on(0.4); on(40, () => air.bombers.length > 0 || alive(air.theirs).length > 0); }
      one = air.bombers[0]; spot = one.spot; for (const b of air.bombers) b.ship.dmg.hull = b.ship.dmg.hullMax *= 8;
      eye.copy(one.ship.flight.position).addScaledVector(one.way, -60).add(v(0, 24, 0));
    },
    fly: () => { f.position.copy(over(front - 420, 0, 260)); },
    eye: () => { // behind them, and it stays back as they go up and away
      const p = one.ship.flight.position, k = one.left > 0 ? p.clone().addScaledVector(one.way, -62).add(v(one.way.z * 10, 20, -one.way.x * 10)) : spot.clone().addScaledVector(one.way, -125).add(v(0, 46, 0));
      return eye.clone().lerp(k, one.left > 0 ? 0.14 : 0.05);
    },
    at: () => spot.clone().add(v(0, 4, 0)),
  },
  last: {
    words: 'All of it at once', seconds: 9, seat: true,
    set: () => { war(); on(25, () => alive(air.theirs).length > 3); prey = null; f.position.copy(over(front - 280, 50, 120)); point(over(front, 0, 90)); settle(60); }, fly: dogfight,
  },
};
