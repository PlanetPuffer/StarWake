// The command crawlers of two armies (sim/warcrawler.js): both whole with their guard, its flares, its guard's wall coming round to you, its parts shot off one after another,
// its smoke, its end and the wreck; then yours in trouble, with the comms' words. You fly for the Compact.
//
//   npm run film -- ground-crawlers <out folder> [--stills]
import { eye, f, groundWar, inShip, point, ride, sim, sw, tough, v } from '../kit.js';

let c = null, path = null;
const away = () => { f.position.set(0, sim.terrain.surfaceAt(0, 0) + 900, 0); f.velocity.set(0, 0, 0); sw.input.fire = false; };
const on = (most, hold = away) => { for (let t = 0; t < most; t += 1 / 60) { hold(); sw.advance(1 / 60); } };
/** Army `n`'s crawler (0 yours) in its place in the battle that is on, or in a new one `been` seconds old. */
function its(n, been = 1) {
  if (!sim?.groundFight?.crawlers?.length || !sim.groundFight.crawlers[n].ship.alive) {
    inShip('wayfarer', { side: 'compact', secondaries: ['seeker', 'seeker'] });
    groundWar('push', { n: 8 });
    sim.invincible = true;
    on(been);
  }
  c = sim.groundFight.crawlers[n];
  c.ship.dmg.hull = c.ship.dmg.hullMax;
}
const middle = () => c.ship.flight.position;
/** The place `ahead` of its middle, `aside` toward the lanes and `up`, never in the ground. */
function by(ahead, aside, up) {
  const p = v(aside * Math.sign(c.site.v) * (c.a.way > 0 ? -1 : 1), 0, -ahead).applyQuaternion(c.ship.flight.quaternion).setY(0).add(middle());
  p.y = Math.max(middle().y + up, sim.terrain.surfaceAt(p.x, p.z) + 6);
  return p;
}
const part = (name) => c.parts.find((p) => p.of === name);
/** A shot of yours that takes the last of `e`. */
function breaks(e) {
  e.dmg.hull = 0.01;
  sim.projectiles.spawn({ pos: e.flight.position.clone().add(v(0, 40, 0)), vel: v(0, -300, 0), damage: 5, owner: 'player', life: 1, radius: 1 });
}
/** You in the seat `at(t)` (ahead, aside, up) of it, your nose on it, your guns from `from` to `till` of the scene. */
function seat(at) {
  path = (t) => by(...at(t));
  ride(path, 0);
  point(middle());
  for (let i = 0; i < 40; i++) { ride(path, 0); point(middle()); sw.advance(1 / 60); }
}
const flown = (seconds, from = 2, till = 2) => (u) => { ride(path, u * seconds); point(middle().clone().add(v(0, 6, 0))); sw.input.fire = u > from && u < till; c.ship.dmg.hull = c.ship.dmg.hullMax; }; // (it stays whole till its smoke is shown)
const round = (n, words, seconds, [from, to], far, up) => ({
  words, seconds, fov: 46, rigid: true, set: () => its(n), fly: away, // (they are still driving in)
  eye: (u) => { const a = from + (to - from) * u; return by(Math.cos(a) * far, Math.sin(a) * far, up); }, at: () => middle().clone().add(v(0, 8, 0)),
});
let left = [];

export const SCENES = {
  theirs: round(1, 'From sector 8 each army has a command crawler, and four to guard it', 6, [0.25, 1.15], 175, 62),
  yours: round(0, 'Yours: the Citadel', 6, [0.3, 1.2], 190, 66),
  flares: {
    words: 'Two missiles on their way, and it throws flares. Then none for 12 seconds', seconds: 5.5, seat: true,
    set() {
      its(1);
      on(9);
      seat((t) => [-30, 235 - 9 * t, 62]);
      left = [[0.03, -5], [0.05, 0], [0.07, 5], [0.42, -5], [0.44, 0], [0.46, 5]]; // a salvo of three, then a second while it has none
    },
    fly(u) {
      flown(5.5)(u);
      while (left.length && u >= left[0][0]) {
        const pos = v(left.shift()[1], -3, -6).applyQuaternion(f.quaternion).add(f.position);
        sim.ordnance.spawn({ kind: 'missile', pos, vel: middle().clone().add(v(0, 8, 0)).sub(pos).setLength(110), life: 9, damage: 60, blast: 0, turnRate: 2, speed: 110, target: c.ship, targetId: c.ship.id, owner: 'player' });
      }
    },
  },
  wall: {
    words: 'Its guard keeps a wall of light between you and it. Go round, or over', seconds: 6, fov: 50, rigid: true, eye: () => by(150, 95, 105), at: () => by(45, 20, 10),
    set() { its(1); seat(() => [260, 0, 60]); on(3, () => { ride(path, 0); point(middle()); }); path = (t) => by(230 * Math.cos(0.26 * t), 230 * Math.sin(0.26 * t), 55); },
    fly: flown(7, 0.05, 0.95),
  },
  parts: {
    words: 'What guards it can be shot off, in any order', seconds: 7, seat: true,
    set() { its(1); seat((t) => [30 - 6 * t, 150 - 9 * t, 58]); left = ['quick', 'flak', 'flares'].map(part).sort((a, b) => a.of.localeCompare(b.of)); },
    fly(u) { flown(7, 0.05, 0.9)(u); while (left.length && u > 0.2 + 0.25 * (3 - left.length)) breaks(left.shift()); },
  },
  smoke: { words: 'At half its hull it hides in smoke, once', seconds: 4, fov: 50, rigid: true, eye: () => by(110, 170, 85), at: () => middle(), set() { its(1); c.ship.dmg.hull = 0.49 * c.ship.dmg.hullMax; }, fly: away },
  end: {
    words: 'Lost, two of their squads never set out', seconds: 7, fov: 50, rigid: true, eye: (u) => by(80 + 25 * u, 118, 46), at: () => middle().clone().add(v(0, 6, 0)),
    set() { its(1); on(9); left = [c.ship]; }, fly(u) { away(); if (left.length && u > 0.14) breaks(left.shift()); },
  },
  trouble: {
    words: 'Yours in trouble: the comms call you back', seconds: 8, hud: 'comms', fov: 58, rigid: true, eye: () => path[0], at: () => path[1],
    set() {
      its(0);
      sim.groundFight.air.call(sim.groundFight.armies[1], c);
      const comes = () => sim.enemies.find((e) => e.alive && !e.friendly && !e.grounded && !e.mount && e.flight.position.distanceTo(middle()) < 320);
      for (let t = 0; t < 150 && !comes(); t += 1 / 60) { away(); c.ship.dmg.hull = c.ship.dmg.hullMax; sw.advance(1 / 60); } // (till a lot of theirs has come for it)
      const e = comes();
      if (!e) throw new Error('none of theirs came for it');
      const way = e.flight.position.clone().sub(middle()).setY(0).normalize(), at = middle().clone().addScaledVector(way, -150); // (from its other side, so that they are seen to come)
      at.y = Math.max(middle().y + 34, sim.terrain.surfaceAt(at.x, at.z) + 6);
      path = [at, middle().clone().addScaledVector(way, 60).add(v(0, 30, 0))];
      c.ship.dmg.hull = 0.6 * c.ship.dmg.hullMax;
      left = [0.05, 0.12, 0.2, 0.28, 0.36, 0.44, 0.52, 0.6, 0.68, 0.76, 0.84, 0.92];
    },
    fly(u) { // (what lands of theirs in eight seconds of a raid)
      away();
      while (left.length && u > left[0]) {
        left.shift();
        const to = by((left.length % 3) * 26 - 26, 0, 10), from = path[1].clone().sub(path[0]).setY(0).setLength(150).add(to).add(v(0, 110, 0));
        sim.projectiles.spawn({ pos: from, vel: to.sub(from).setLength(260), damage: 0.026 * c.ship.dmg.hullMax, owner: 'enemy', side: sim.groundFight.armies[1].side, life: 2, radius: 1 });
      }
    },
  },
};
