// The ground war's vehicles in their colours (its design, section 7e): both armies from low over the front, from as high as you come in, some kinds near by
// and from your seat; then an attack on Cairn by day and by night. For a change to what a vehicle is painted, its bands or what lies under it.
//
//   npm run film -- vehicle-colours <out folder> [--stills] [--sound]
import { attackBase, eye, f, fight, groundWar, hour, inShip, keep, park, point, ride, sim, sw, tough, until, v } from '../kit.js';

const BEFORE = 55; // s they have been at it
let war, field, mid, who, at, path;
const over = (u, w, up = 0) => { const x = field.at.x(u, w), z = field.at.z(u, w); return v(x, sim.terrain.surfaceAt(x, z) + up, z); };
const uw = (p) => [field.at.u(p.x, p.z), field.at.v(p.x, p.z)];
/** You out of their way, above the middle of what is looked at. */
const away = () => park(v(mid?.x ?? 0, 900, mid?.z ?? 0));
function begun() {
  if (sim?.groundFight?.places) return;
  inShip('wayfarer', { side: 'compact', secondaries: ['seeker', 'seeker'] });
  groundWar('push', { n: 8 });
  war = sim.groundFight;
  field = war.field;
  for (let t = 0; t < BEFORE; t += 1 / 60) { away(); sw.advance(1 / 60); }
}
const alive = (k) => war.armies[k].driven.list.filter((x) => x.ship.alive);
/** Where the two armies are nearest each other with most about, waited for: half way between two foes, `[u, w]`. */
function meeting(wants) {
  begun();
  let best = null;
  for (let t = 0; t < 60 && !best; t += 1 / 60) {
    for (const a of alive(0)) for (const b of alive(1)) {
      const m = a.ship.flight.position.clone().lerp(b.ship.flight.position, 0.5), apart = a.ship.flight.position.distanceTo(b.ship.flight.position);
      if (apart > 210) continue;
      const near = [0, 1].map((k) => alive(k).filter((x) => x.ship.flight.position.distanceTo(m) < 240).length);
      if (Math.min(...near) >= wants) best = m;
    }
    away(); sw.advance(1 / 60);
  }
  if (!best) throw new Error(`the armies do not meet, ${wants} a side`);
  mid = best;
  return uw(best);
}
/** The armies from beside their front: `up` over it, `off` from it, along it from one end to the other. */
const front = (words, seconds, { up, off, fov, wants, along = 60, back = 0.35 }) => ({
  words, seconds, fov, rigid: true, cut: true,
  set: () => { at = meeting(wants); eye.copy(over(at[0] - off * back, at[1] - off, up)); },
  fly: away, eye: (u) => { const p = over(at[0] - off * back + along * u, at[1] - off + 20 * u); p.y = Math.max(mid.y + up, p.y + 12); return p; }, at: () => over(at[0] + 14, at[1] + 10, 4),
});
/** One of army `a`'s (null: either's) `kind` that `fits`, near by. */
const near = (words, seconds, a, kind, fits, [back, up, off], high = 5) => {
  const by = (u) => { const p = who.ship.flight.position, s = Math.sin(who.yaw + 0.25 * u), c = Math.cos(who.yaw + 0.25 * u), x = p.x + s * back + c * off, z = p.z + c * back - s * off; return v(x, Math.max(p.y + up, sim.terrain.surfaceAt(x, z) + 6), z); };
  return {
    words, seconds, fov: 45, rigid: true, cut: true,
    set: () => { begun(); who = null; for (let t = 0; t < 160 && !who; t += 1 / 60) { who = (a === null ? [...alive(0), ...alive(1)] : alive(a)).find((x) => x.kind === kind && fits(x)); away(); sw.advance(1 / 60); } if (!who) throw new Error(`no ${kind}`); mid = who.ship.flight.position.clone(); tough(who.ship, 20); eye.copy(by(0)); },
    fly: away, eye: by, at: () => who.ship.flight.position.clone().add(v(0, high, 0)),
  };
};
const drives = (x) => x.ship.flight.velocity.length() > 6;

/** The attack on your base at `h`: its vehicles on their way to the wall. */
const cairn = (words, seconds, h, by) => ({
  words, seconds, fov: 50, rigid: true, cut: true,
  set: () => {
    sw.progress.side = sw.run.side = by === 'hegemony' ? 'compact' : 'hegemony';
    attackBase({ by, n: 12, size: 'siege', how: 'full' });
    keep();
    hour(h);
    const down = () => fight.vehicles.filter((x) => x.ship.alive && fight.landings.every((k) => k.ship.flight.position.distanceTo(x.ship.flight.position) > 75));
    const most = () => { const all = down(); return all.map(({ ship: { flight: { position: p } } }) => [p, all.filter((x) => x.ship.flight.position.distanceTo(p) < 130).reduce((n, x) => n + (['shield', 'greatrockets', 'arcgun'].includes(x.kind) ? 2 : 1), 0)]).sort((a, b) => b[1] - a[1])[0]; };
    until(() => (most()?.[1] ?? 0) >= 4, 600);
    [who] = most(); // (the one with most about it)
    for (const x of fight.vehicles) tough(x.ship, 6);
    hour(h);
    at = v(-who.x, 0, -who.z).normalize(); // toward the town
  },
  fly: () => { sw.input.fire = false; f.position.set(who.x - at.x * 150, who.y + 260, who.z - at.z * 150); f.velocity.set(0, 0, 0); point(v(0, 230, 0)); },
  eye: (u) => v(who.x - at.x * (120 - 25 * u) + at.z * (70 - 60 * u), who.y + 66 - 10 * u, who.z - at.z * (120 - 25 * u) - at.x * (70 - 60 * u)), at: () => v(who.x + at.x * 16, who.y + 4, who.z + at.z * 16),
});

export const SCENES = {
  low: front('Low over the front: each weapon has a colour of its own', 7, { up: 70, off: 95, fov: 60, wants: 4, back: 1.7, along: 70 }),
  arc: near('Violet: an arc gun. Whose it is: the bands', 4, 0, 'arcgun', () => true, [-40, 24, 32], 6),
  high: front('From as high as you come in', 7, { up: 190, off: 420, fov: 40, wants: 4, along: 120 }),
  rockets: near('White with red heads: great rockets', 4, null, 'greatrockets', (x) => drives(x) && x.salvo.mode === 'pack' && x.salvo.timer === 0, [40, 26, 34]),
  seat: {
    words: 'From your seat', seconds: 6, seat: true, hud: false, cut: true,
    set: () => {
      const [u, w] = meeting(3), y = mid.y;
      path = (t) => over(u - 400 + 50 * t, w - 40 + 4 * t).setY(y + 215 - 21 * t);
      ride(path, 0); point(over(u + 40, w)); for (let i = 0; i < 40; i++) { ride(path, 0); sw.advance(1 / 60); }
    },
    fly: (u) => ride(path, 6 * u),
  },
  day: cairn('At Cairn, by day', 7, 12, 'hegemony'),
  night: cairn('And at midnight', 7, 0, 'hegemony'),
};
