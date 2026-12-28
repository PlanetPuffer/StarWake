// The war on the ground and the one over it, one battle (src/sim/groundwar.js, src/sim/warair.js): down out of the haze through the fight for the sky, you in it,
// one of theirs going down burning, a bombing run of theirs on your tanks and one of yours on their post, then low over the armies. From end to end, so its scenes come in this order.
// Staged: the moment each scene begins at; those you shoot at have a quarter of their hull, the raider and the bombers followed eight times theirs; `falls` is shot down for you; the two lots that bring the
// bombers go at once, and nobody shoots at you while you fly behind them. All they do is the game's own.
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
/** Your nose toward `to`, level, by `ease`: what a camera on its tail would show. */
function gaze(to, ease) {
  const was = f.quaternion.clone();
  point(to);
  f.quaternion.copy(was.slerp(f.quaternion, ease));
  sw.aim.reset(f.quaternion);
}
/** After one of theirs, then the next nearest ahead of you: drawn after it a little, so that it is seen. */
function dogfight() {
  const p = f.position, near = (e) => e.flight.position.distanceTo(p) * (2.2 - ahead(e)) + (inField(e) ? 0 : 400) + (e.role === 'gunboat' || e.role === 'frigate' ? 150 : 0);
  if (!prey?.alive) prey = alive(air.theirs).sort((a, b) => near(a) - near(b))[0] ?? null;
  sw.input.fire = false; f.throttle = 0.6;
  if (!prey) { gaze(over(front, 0, 100), 0.04); return; }
  if (!worn.has(prey)) { worn.add(prey); tough(prey, 0.3); }
  trail(prey, 48, 10, 0.06);
  gaze(led(prey), 0.1);
  sw.input.fire = nose().angleTo(led(prey).sub(p)) < 0.07 && prey.flight.position.distanceTo(p) < 260;
}
/** Where to shoot to meet `e`. */
const led = (e) => e.flight.position.clone().addScaledVector(e.flight.velocity.clone().sub(f.velocity), e.flight.position.distanceTo(f.position) / 420);
/** Where one shot down at `p`, flying at `s`, is `t` seconds on (render/fallen.js). */
const curve = (p, s, t) => p.clone().addScaledVector(s, t).add(v(0, -11 * t * t, 0));

/** The way over the strip from [u, w, up] to another, eased in height, at `t` of `all` seconds. */
const along = (a, b, all) => (t) => { const k = t / all; return over(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k).setY(over(front, 0).y + a[2] + (b[2] - a[2]) * k * k * (3 - 2 * k)); };
const flown = (seconds) => (u) => ride(path, u * seconds);
/** Across, where they are at it on the ground: the exchange nearest to `w`, or `w`. */
const hot = (w = 0) => [...fight.exchanges].sort((a, b) => Math.abs(a.across - w) - Math.abs(b.across - w))[0]?.across ?? w;
const tanks = () => fight.armies[1].driven.list.filter((x) => x.ship.alive && x.kind !== 'flaktank').map((x) => x.ship);
/** At the nearest of their vehicles ahead of you, low, and on to the next; up a little with none there or the ground near. */
function strafe() {
  const p = f.position;
  if (!prey?.alive || ahead(prey) < 0.5 || prey.flight.position.distanceTo(p) < 85) prey = tanks().filter((e) => ahead(e) > 0.75 && e.flight.position.distanceTo(p) > 120).sort((a, b) => a.flight.position.distanceTo(p) - b.flight.position.distanceTo(p))[0] ?? null;
  if (prey && !worn.has(prey)) { worn.add(prey); tough(prey, 0.25); }
  f.throttle = 0.4;
  if (prey && high(p) > 30) { engage(prey); return; }
  sw.input.fire = false;
  steer(p.clone().addScaledVector(nose().setY(0).normalize(), 100).add(v(0, 25, 0)), 0.12);
}
/** Your seat behind `e`, `back` and `up` off it, drawn after it. */
function trail(e, back, up, ease = 0.06, aside = 8) {
  const p = e.flight.position, w = e.flight.velocity.clone().setY(0).normalize(), to = p.clone().addScaledVector(w, -back).add(v(-w.z * aside, up, w.x * aside));
  to.y = Math.max(to.y, over(field.at.u(to.x, to.z), field.at.v(to.x, to.z)).y + 26);
  const was = f.position.clone();
  f.position.add(to.sub(was).multiplyScalar(ease).clampLength(0, 3));
  f.velocity.copy(f.position).sub(was).multiplyScalar(60).clampLength(0, 120);
}

const inField = (e) => Math.abs(field.at.v(e.flight.position.x, e.flight.position.z)) < 230 && Math.abs(field.at.u(e.flight.position.x, e.flight.position.z) - front) < 330;
/** One of theirs to go after: whoever of the light ones is nearest to the middle of the field, at mid height. */
const chasing = () => alive(air.theirs).filter((e) => e.role !== 'gunboat' && e.role !== 'frigate').sort((a, b) => a.flight.position.distanceTo(over(front, 0, 120)) - b.flight.position.distanceTo(over(front, 0, 120)))[0] ?? air.theirs[0];

/** You on the tail of one of theirs, with more of them about. */
function onto() {
  war(); on(40, () => alive(air.theirs).filter(inField).length > 3); prey = chasing();
  const behind = () => { const p = prey.flight.position; f.position.copy(p).addScaledVector(prey.flight.velocity.clone().setY(0).normalize(), -70).add(v(0, 12, 0)); point(p); };
  behind(); settle(60); behind();
}

export const SCENES = {
  down: {
    words: 'Down through the fight for the sky', seconds: 10, seat: true, hud: false,
    set: () => { // past your navy's gunboat, high up, then down onto the tail of one of theirs
      war();
      const big = () => air.ours.find((e) => e.role === 'gunboat' && e.alive && high(e.flight.position) > 150 && inField(e)), near = () => alive(air.theirs).filter((e) => e.role !== 'gunboat' && high(e.flight.position) > 60 && inField(e));
      on(120, () => big() && near().length > 1);
      one = big() ?? air.ours[0]; prey = near().sort((a, b) => a.flight.position.distanceTo(one.flight.position) - b.flight.position.distanceTo(one.flight.position))[0] ?? air.theirs[0];
      const p = one.flight.position, w = prey.flight.position.clone().sub(p).setY(0).normalize();
      from = p.clone().addScaledVector(w, -120).add(v(-w.z * 34, 34, w.x * 34)); went = p.clone().addScaledVector(w, 40).add(v(-w.z * 26, 8, w.x * 26));
      f.position.copy(from); point(went); settle();
    },
    fly: (u) => {
      const was = f.position.clone();
      if (u < 0.38) { f.position.copy(from).lerp(went, u / 0.38); f.velocity.copy(f.position).sub(was).multiplyScalar(60); gaze(one.flight.position.clone().lerp(prey.flight.position, 0.2 + u), 0.04); return; }
      if (!prey.alive) prey = chasing();
      trail(prey, 40, 11, 0.07); gaze(prey.flight.position, 0.07);
    },
  },
  sky: { words: 'Theirs orange, yours blue', seconds: 6.5, seat: true, set: () => onto(), fly: dogfight },
  another: { words: '', seconds: 5.5, seat: true, set: () => onto(), fly: dogfight },
  falls: {
    words: 'Whoever is shot down falls', seconds: 6, fov: 34, rigid: true,
    set: () => {
      war();
      const fit = (e) => e.role !== 'gunboat' && high(e.flight.position) > 85 && high(e.flight.position) < 140 && e.flight.velocity.y < 6 && e.flight.velocity.length() > 40 && Math.abs(field.at.v(e.flight.position.x, e.flight.position.z)) < 190;
      on(60, () => air.theirs.some((e) => e.alive && fit(e)));
      one = air.theirs.find((e) => e.alive && fit(e)) ?? air.theirs[0];
      from = one.flight.position.clone(); went = one.flight.velocity.clone().setY(0); t0 = 0;
      const end = curve(from, went, 3), stand = fight.places.flatMap((q) => [q.mast, q.from.gun, q.from.bunker]);
      const clear = (p) => Math.min(...stand.flatMap((q) => [0, 0.25, 0.5, 0.75, 1].map((k) => Math.hypot(q.x - p.x - (end.x - p.x) * k, q.z - p.z - (end.z - p.z) * k)))); // (nothing of a post between it and you)
      const eyes = (p) => sim.terrain.surfaceAt(p.x, p.z) + 48, foot = sim.terrain.surfaceAt(end.x, end.z) + 4; // (nor a dune)
      const seen = (p) => Number([0.3, 0.5, 0.7, 0.85].every((k) => sim.terrain.surfaceAt(p.x + (end.x - p.x) * k, p.z + (end.z - p.z) * k) < eyes(p) + (foot - eyes(p)) * k));
      spot = Array.from({ length: 12 }, (_, k) => end.clone().add(v(Math.cos(k * 0.52) * 95, 0, Math.sin(k * 0.52) * 95))).sort((a, b) => seen(b) - seen(a) || clear(b) - clear(a))[0]; spot.y = eyes(spot);
      eye.copy(spot);
    },
    fly: (u) => {
      if (one.alive) { from = one.flight.position.clone(); went = one.flight.velocity.clone(); t0 = u * 6; if (t0 >= 0.5) shoot(one); }
      f.position.copy(over(front - 420, 0, 260));
    },
    eye: () => spot,
    at: (u) => { if (one.alive) return one.flight.position.clone(); let p = from; for (let t = 0; t < u * 6 - t0 && high(p) > 5; t += 1 / 30) p = curve(from, went, t); return p; },
  },
  raid: {
    words: 'Their bombers go for your tanks', seconds: 6.5, fov: 56, rigid: true,
    set: () => {
      war();
      const at = () => air.theirs.find((e) => e.alive && e.raid && e.raids?.alive && e.ai.quarry === e.raids && e.raids.flight.position.distanceTo(e.flight.position) < 340);
      on(120, () => Boolean(at()));
      one = at() ?? air.theirs[0]; prey = one.raids ?? one; one.dmg.hull = one.dmg.hullMax *= 8;
      eye.copy(one.flight.position).add(v(0, 20, 0));
    },
    fly: () => { f.position.copy(over(front - 420, 0, 260)); },
    eye: () => { // behind the one that goes in, over its shoulder, and no lower than where its bombs are seen to come down
      const p = one.flight.position, w = prey.flight.position.clone().sub(p).setY(0).normalize(), to = p.clone().addScaledVector(w, -36).add(v(-w.z * 12, 16, w.x * 12));
      to.y = Math.max(to.y, over(field.at.u(to.x, to.z), field.at.v(to.x, to.z)).y + 30);
      return eye.clone().lerp(to, 0.08);
    },
    at: () => one.flight.position.clone().lerp(prey.flight.position, 0.45),
  },
  run: {
    words: 'Break two lots, and yours go for their post', seconds: 6.5, seat: true, hud: false,
    set: () => {
      war();
      f.position.copy(over(front - 420, 0, 200));
      for (let i = 0; i < 12 && !air.bombers.length; i++) { for (const e of alive(air.theirs)) shoot(e); on(0.4); on(40, () => air.bombers.length > 0 || alive(air.theirs).length > 0); }
      one = air.bombers[0]; spot = one.spot; on(12, () => one.ship.flight.position.distanceTo(spot) < 460); for (const b of air.bombers) b.ship.dmg.hull = b.ship.dmg.hullMax *= 8;
      f.position.copy(one.ship.flight.position).addScaledVector(one.way, -48).add(v(-one.way.z * 34, 22, one.way.x * 34)); point(spot); settle(80);
    },
    fly: () => {
      sim.player.unseen = true;
      if (one.left > 0) trail(one.ship, 48, 20, 0.08, 34);
      else { const was = f.position.clone(); f.position.lerp(spot.clone().addScaledVector(one.way, -150).add(v(0, 48, 0)), 0.02); f.velocity.copy(f.position).sub(was).multiplyScalar(60); }
      gaze(spot.clone().addScaledVector(one.way, 60).add(v(0, 14, 0)), 0.12);
    },
  },
  low: {
    words: 'And low over the armies', seconds: 12, seat: true,
    set: () => { war(); on(25, () => alive(air.theirs).length > 2 && fight.exchanges.length > 1); prey = null; f.position.copy(over(front - 380, hot() - 40, 95)); point(over(front + 40, hot(), 5)); settle(55); sim.invincible = true; },
    fly: strafe,
  },
};
