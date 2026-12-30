// The Bloom's raid on your base (src/sim/basepods.js, packs.js): the lines of fire high up, a pod shot apart as it falls, one landing and opening, its
// pack coming on against the base's guns, you shooting it, a missile into it, and the last soldier. Staged: the camera is placed, what is filmed is
// made stouter or the guns held, and your ship is flown by the scene. For a change to the Bloom's pods or soldiers.
import { attackBase, eye, f, fight, hour, keep, nose, past, point, say, sim, steer, sw, tough, until, v, from, inShip } from '../kit.js';

let pod, pack, mark, way, last, spot, stout, near;
const AWAY = [-500, 700, 900];
/** A raid as it comes, you in your ship. */
const raid = () => {
  inShip('wayfarer', { side: 'compact', secondaries: ['seeker'] });
  attackBase({ size: 'raid', by: 'bloom' });
  hour(12);
  stout = new WeakSet();
};
const living = () => pack?.bells.filter((b) => b.ship.alive) ?? [];
/** The middle of the pack's living soldiers, or where it last was. */
const middle = () => {
  const all = living();
  if (all.length) last.copy(all.reduce((sum, b) => sum.add(b.ship.flight.position), v(0, 0, 0)).divideScalar(all.length));
  return last;
};
/** `far` out from `p` away from the world's middle, turned by `turn`, `up` over it, and over the ground and the hills between. */
const beside = (p, far, up, turn = 0) => {
  const a = Math.atan2(p.x, p.z) + turn, out = v(p.x + Math.sin(a) * far, p.y + up, p.z + Math.cos(a) * far);
  for (let k = 0; k <= 0.9; k += 0.1) {
    const x = out.x + (p.x - out.x) * k, z = out.z + (p.z - out.z) * k, over = sim.terrain.surfaceAt(x, z) + 3 - (out.y + (p.y - out.y) * k);
    if (over > 0) out.y += over / (1 - k);
  }
  return out;
};
/** Each soldier of the pack stouter, once: it lasts for the picture. */
const hold = (n = 40) => { for (const b of living()) if (!stout.has(b)) { stout.add(b); tough(b.ship, n); b.ship.dmg.shield = 0; } };
/** The first pack out whole and at its work, the guns held till then. */
const atWork = (done = () => living().some((b) => b.on?.job)) => {
  raid(); keep();
  until(() => { pack = fight.packs[0]; hold(); return pack && pack.all && done(); }, 200);
  last = v(0, 0, 0); middle();
};
const wake = () => { for (const g of fight.guns.guns) g.ship.stun = 0; };
/** What the pack shoots at, or the tower. */
const aim = () => living().find((b) => b.on?.e.alive)?.on.e.flight.position ?? v(0, last.y, 0);
/** Your ship put `far` from `p` toward the side away from the middle, `up` over it, nose on it. */
const come = (p, far, up, off) => { from(p, far, up, off); f.velocity.copy(nose()).multiplyScalar(30); };

export const SCENES = {
  sky: {
    seconds: 6, cut: true, rigid: true,
    // All of them wide, then the first one near.
    get fov() { return near ? 20 : 30; },
    set: () => {
      raid();
      until(() => fight.landings.length >= 3 && fight.landings[0].t > 6.5, 120);
      pod = fight.landings[0];
      spot = beside(pod.at.clone(), 150, 14, 0.5);
      near = false;
      say('The Bloom comes down on Cairn');
    },
    eye: (u) => { near = u > 0.55; return spot; },
    at: () => (near ? pod.ship.flight.position.clone().lerp(pod.at, 0.1) : fight.landings.slice(0, 3).reduce((sum, k) => sum.add(k.ship.flight.position.clone().lerp(k.at, 0.35)), v(0, 0, 0)).divideScalar(3)),
  },
  apart: {
    seconds: 6, cut: true, rigid: true, fov: 45,
    set: () => {
      raid();
      until(() => fight.landings[0]?.phase === 'falls', 120);
      pod = fight.landings[0];
      way = pod.at.clone().setY(0).normalize();
      last = pod.ship.flight.position.clone();
      say('Shoot a pod as it falls');
    },
    fly: (u) => {
      if (pod.ship.alive) last.copy(pod.ship.flight.position);
      const side = v(-way.z, 0, way.x);
      f.position.copy(last).addScaledVector(way, 62).addScaledVector(side, 24 - 30 * u).add(v(0, 4, 0));
      f.velocity.copy(pod.ship.flight.velocity);
      f.throttle = 0.5;
      point(last);
      sw.input.fire = pod.ship.alive && u > 0.12;
    },
    eye: (u) => last.clone().addScaledVector(way, 92 - 6 * u).add(v(-way.z * 26, 12, way.x * 26)),
    at: () => last.clone(),
  },
  lands: {
    seconds: 13, cut: true, rigid: true, fov: 40,
    set: () => {
      raid(); keep();
      until(() => fight.landings[1]?.phase === 'falls' && fight.landings[1].t > 3.4, 120);
      pod = fight.landings[1];
      pack = null;
      last = pod.at.clone();
      mark = pod.at.clone().add(v(0, 4, 0));
      say('A pod drills in and opens');
    },
    fly: (u) => {
      pack = pod.pack;
      if (pod.ship.alive) pod.ship.dmg.hull = pod.ship.dmg.hullMax;
      hold();
      if (u > 0.6) say('Its soldiers float off in a loose pack');
      f.position.set(...AWAY); sw.input.fire = false;
      const want = living().length ? middle().clone().lerp(pod.at, 0.45) : pod.at.clone();
      mark.lerp(want.add(v(0, 4, 0)), 0.04);
    },
    eye: (u) => beside(mark, 46 + 10 * u, 17, 0.9 - 0.5 * u),
    at: () => mark.clone(),
  },
  fights: {
    seconds: 10, cut: true, rigid: true, fov: 42,
    set: () => { atWork(); wake(); mark = middle().clone(); say('The pack shoots its way in. The guns answer'); },
    fly: () => { hold(); f.position.set(...AWAY); sw.input.fire = false; mark.lerp(middle(), 0.05); },
    eye: (u) => { const to = aim(), a = Math.atan2(mark.x - to.x, mark.z - to.z) - 0.8 + 0.35 * u; return v(mark.x + Math.sin(a) * 40, mark.y + 20, mark.z + Math.cos(a) * 40); },
    at: () => mark.clone().lerp(aim(), 0.2),
  },
  strafe: {
    seconds: 8, cut: true, rigid: true, fov: 40,
    set: () => {
      atWork(); hold(); mark = middle().clone();
      for (const b of living()) b.ship.dmg.hull = b.ship.dmg.hullMax = 24;
      come(mark, 105, 40, 26);
      say('Strafe them from the air');
    },
    fly: () => {
      const b = living()[0];
      const to = b?.ship.flight.position ?? mark;
      mark.lerp(to, 0.15);
      const d = f.position.distanceTo(mark);
      f.throttle = d < 75 ? 0 : 0.2;
      if (d < 55) f.velocity.multiplyScalar(0.93);
      steer(mark, 0.4);
      sw.input.fire = Boolean(b) && d < 130;
    },
    eye: () => past(mark, f.position, 34, 15, 12),
    at: () => mark.clone(),
  },
  missile: {
    seconds: 6, cut: true, rigid: true, fov: 40,
    set: () => {
      atWork(); hold(); mark = middle().clone();
      for (const b of living()) b.ship.dmg.hull = b.ship.dmg.hullMax = 12;
      come(mark, 120, 45, -50);
      say('Or send a missile');
    },
    fly: (u) => {
      if (living().length) mark.lerp(living()[0].ship.flight.position, 0.1);
      f.throttle = 0; f.velocity.set(0, 0, 0);
      point(mark);
      sw.input.fire = false;
      sw.input.secondary = u > 0.15 && u < 0.45;
    },
    eye: (u) => past(mark, f.position, 36 - 4 * u, 19, -12),
    at: () => mark.clone().add(v(0, 5, 0)),
  },
  last: {
    seconds: 7, cut: true, rigid: true, fov: 40,
    set: () => {
      atWork(); hold();
      const [one, ...rest] = living();
      for (const b of rest) b.ship.alive = false;
      for (const other of fight.packs) if (other !== pack) for (const b of other.bells) b.ship.alive = false;
      for (const k of fight.landings) k.ship.alive = false;
      for (const e of sim.enemies) if (e.alive && !e.friendly && e !== one.ship && e.role === 'skimmer') e.alive = false;
      one.ship.dmg.hull = one.ship.dmg.hullMax = 45;
      mark = middle().clone();
      sw.input.secondary = false;
      come(mark, 95, 30, 22);
      say('One left');
    },
    fly: (u) => {
      const b = living()[0];
      if (b) mark.copy(b.ship.flight.position); else say('The last one gone');
      f.throttle = 0.12;
      steer(b ? mark : mark.clone().add(v(0, 45, 0)), b ? 0.3 : 0.03);
      sw.input.fire = Boolean(b) && u > 0.35;
    },
    eye: (u) => beside(mark, 34 - 6 * u, 11, 0.8),
    at: () => mark.clone(),
  },
};
