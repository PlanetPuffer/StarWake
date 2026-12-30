// The Bloom's raid on Cairn in space (src/sim/spacepods.js) and on the ground (baseroster.js BLOOM_FLIES, basefight.js): pods coming in on their green lines,
// one shot apart, one getting through; then its flyers over its soldiers, a striker after a gun, your guns answering, the last pod. Staged: the camera is
// placed, what is filmed is made stouter or held, flyers are put where they are seen, and your ship is flown by the scene. For a change to the Bloom's raids.
//
//   npm run film -- bloom-raids <out> --sound [--stills]
import { attackBase, cam, f, fight, hour, inShip, keep, nose, past, point, say, sim, slow, steer, sw, tough, until, v } from '../kit.js';
import { CAIRN } from '../../../src/sim/basespace.js';

const FLYERS = ['striker', 'gunner', 'shutter'];
let pod, mark, spot, way, cast, pack, last, gun;
const living = () => pack?.bells.filter((b) => b.ship.alive) ?? [];
const middle = () => {
  const all = living();
  if (all.length) last.copy(all.reduce((sum, b) => sum.add(b.ship.flight.position), v(0, 0, 0)).divideScalar(all.length));
  return last;
};
const raid = (kind, seed = 4242) => {
  inShip('wayfarer', { side: 'compact', secondaries: ['seeker'] });
  attackBase({ size: 'raid', by: 'bloom', kind, n: 8, seed });
  if (kind === 'ground') hour(12);
  sw.input.fire = false; sw.input.secondary = false;
};
const crossing = () => fight.landings.filter((k) => k.phase === 'crosses' && k.ship.alive);
const only = (keepers) => { for (const e of sim.enemies) if (e.alive && !e.friendly && !e.mount && FLYERS.concat('skimmer', 'leech', 'needlefin', 'veilwing', 'barbshell').includes(e.role) && !keepers.includes(e)) e.alive = false; };
/** `p`, and `r` right, `u` up, `w` on from it, as seen looking level along `to`. */
const by = (p, to, r, u, w) => p.clone().add(v(to.x * w - to.z * r, u, to.z * w + to.x * r));
const level = (from, to) => v(to.x - from.x, 0, to.z - from.z).normalize();

/** A pod's own flight, seen from off its side. */
const aside = (k, back, side, up) => {
  const p = k.ship.flight.position, ahead = k.at.clone().sub(k.start).normalize(), across = ahead.clone().cross(p.clone().normalize()).normalize();
  return p.clone().addScaledVector(ahead, back).addScaledVector(across, side).addScaledVector(p.clone().normalize(), up);
};

const look = (from, to) => f.quaternion.clone().setFromRotationMatrix(new cam.matrix.constructor().lookAt(from, to, v(0, 1, 0)));
/** The three held in a row over the pack, each turned a little toward the camera, bobbing. */
function hang() {
  cast.forEach((e, i) => {
    const at = by(spot, way, (i - 1) * 20, 22 + (i === 1 ? 5 : 0) + Math.sin(sim.time * 1.7 + i * 2), 6);
    e.flight.position.copy(at);
    e.flight.velocity.set(0, 0, 0);
    e.flight.quaternion.copy(look(at, by(at, way, -14 * (i - 1) + 9, -2, -20)));
  });
}

export const SCENES = {
  lanes: {
    seconds: 8, cut: true, rigid: true, fov: 55,
    set: () => {
      raid('space');
      until(() => crossing().length >= 2 && crossing()[0].gone > 0.3 * crossing()[0].long, 120);
      pod = crossing()[0];
      say('The Bloom comes in from space. Each pod draws a thin green line');
    },
    fly: () => {
      // You hang under the camera's line, nose on the pods.
      const p = pod.ship.flight.position, ahead = pod.at.clone().sub(pod.start).normalize();
      f.position.copy(p).addScaledVector(ahead, 130).add(p.clone().normalize().multiplyScalar(-6));
      f.velocity.copy(pod.ship.flight.velocity); f.throttle = 0.6;
      point(p);
    },
    eye: (u) => aside(pod, 55 - 10 * u, -95 + 15 * u, 16),
    at: () => pod.ship.flight.position.clone(),
  },
  apart: {
    seconds: 8, cut: true, rigid: true, fov: 54,
    set: () => {
      raid('space');
      until(() => crossing().length && crossing()[0].gone > 0.35 * crossing()[0].long, 120);
      pod = crossing()[0];
      for (const k of crossing().slice(1)) k.ship.dmg.hull = k.ship.dmg.hullMax = 1e6;
      tough(pod.ship, 1.5);
      last = pod.ship.flight.position.clone();
      say('Shoot a pod and its shell comes apart');
      mark = null;
    },
    fly: (u) => {
      if (!pod.ship.alive) { slow(0.5); sw.input.fire = false; f.velocity.set(0, 0, 0); f.throttle = 0; return; } // (you stay where you were)
      last.copy(pod.ship.flight.position);
      f.position.copy(aside(pod, 46, -(20 - 8 * u), 2));
      f.velocity.copy(pod.ship.flight.velocity); f.throttle = 0.5;
      point(last);
      sw.input.fire = u > 0.4;
    },
    eye: () => { if (pod.ship.alive) mark = aside(pod, 62, -44, 12); return mark; },
    at: () => last.clone(),
  },
  through: {
    seconds: 10, cut: true, rigid: true, fov: 50,
    set: () => {
      raid('space');
      until(() => fight.landings.filter((k) => k.phase === 'past').length >= 1 && crossing().length && crossing()[0].gone > 0.8 * crossing()[0].long, 200);
      pod = crossing()[0];
      for (const k of crossing()) k.ship.dmg.hull = k.ship.dmg.hullMax = 1e6;
      spot = pod.at.clone().add(v(150, 110, 260));
      last = pod.ship.flight.position.clone().lerp(CAIRN, 0.45);
      say('One that gets down burns on to Cairn');
    },
    fly: (u) => {
      f.position.copy(spot).add(v(0, 300, 500)); f.velocity.set(0, 0, 0); sw.input.fire = false;
      last.lerp(pod.ship.alive ? pod.ship.flight.position.clone().lerp(CAIRN, 0.45) : CAIRN, 0.04);
      if (u > 0.55) say('Every second one breaks something there');
    },
    eye: (u) => spot.clone().lerp(CAIRN.clone().add(v(80, 110, 170)), Math.max(0, u - 0.3) * 0.8),
    at: () => last.clone(),
  },
  flyers: {
    seconds: 8, cut: true, rigid: true, fov: 46,
    set: () => {
      raid('ground'); keep();
      until(() => { pack = fight.packs[0]; for (const b of living()) if (b.ship.dmg.hull < b.ship.dmg.hullMax) b.ship.dmg.hull = b.ship.dmg.hullMax; return pack && pack.all && living().some((b) => b.on?.job); }, 200);
      last = v(0, 0, 0); middle();
      way = level(last, v(0, last.y, 0));
      spot = last.clone();
      cast = FLYERS.map((role) => sim.spawnEnemy(role, by(spot, way, 0, 40, 0), f.quaternion.clone(), undefined, {}));
      for (const e of cast) tough(e, 30);
      only(cast);
      hang();
      say('Over Cairn: the striker, the gunner and the shutter, above its soldiers');
    },
    fly: () => {
      for (const b of living()) b.ship.dmg.hull = b.ship.dmg.hullMax;
      only(cast);
      hang();
      f.position.set(-500, 700, 900); sw.input.fire = false;
    },
    eye: (u) => by(spot, way, 7 - 14 * u, 7, -46),
    at: () => spot.clone().add(v(0, 12, 0)),
  },
  striker: {
    seconds: 9, cut: true, rigid: true, fov: 46,
    set: () => {
      // One sent at the guns (of a raid's jobs, the Bloom's even ones) that is a striker: which comes first is the seed's.
      const after = (e) => e.alive && e.raid && !e.raid.far && e.raid.job % 2 === 0;
      for (let seed = 4242; ; seed++) {
        raid('ground', seed); keep();
        until(() => fight.fliers.some(after), 200);
        mark = fight.fliers.find((e) => after(e) && e.role === 'striker');
        if (mark) break;
        if (seed > 4260) throw new Error('no striker sent at the guns');
      }
      tough(mark, 30);
      // As it comes into its shot's reach of the gun nearest it.
      const near = () => fight.guns.guns.map((g) => g.ship).filter((g) => g.alive).reduce((a, b) => (a.flight.position.distanceTo(mark.flight.position) < b.flight.position.distanceTo(mark.flight.position) ? a : b));
      until(() => near().flight.position.distanceTo(mark.flight.position) < 230, 60);
      gun = near();
      say('A striker goes for your guns');
    },
    fly: () => { f.position.set(-500, 700, 900); sw.input.fire = false; },
    eye: () => past(mark.flight.position, gun.flight.position, 24, 9, 8),
    at: () => mark.flight.position.clone().lerp(gun.flight.position, 0.3),
  },
  answer: {
    seconds: 8, cut: true, rigid: true, fov: 46,
    set: () => {
      raid('ground'); keep();
      until(() => { pack = fight.packs[0]; for (const b of living()) b.ship.dmg.hull = b.ship.dmg.hullMax; return pack && pack.all && living().some((b) => b.on?.job); }, 200);
      for (const g of fight.guns.guns) g.ship.stun = 0;
      last = v(0, 0, 0); middle(); mark = last.clone();
      way = level(last, v(0, last.y, 0));
      say('Your guns answer');
    },
    fly: () => { middle(); mark.lerp(last, 0.05); f.position.set(-500, 700, 900); sw.input.fire = false; },
    eye: (u) => by(mark, way, 34 - 12 * u, 24, -52),
    at: () => mark.clone().add(v(0, 3, 0)).addScaledVector(way, 8),
  },
  last: {
    seconds: 8, cut: true, rigid: true, fov: 45,
    set: () => {
      raid('ground');
      until(() => fight.landings.length >= 6 && fight.landings.at(-1).phase === 'falls' && fight.landings.at(-1).t > 0.4, 300);
      pod = fight.landings.at(-1);
      for (const k of fight.landings) if (k !== pod) k.ship.alive = false;
      for (const p of fight.packs) for (const b of p.bells) b.ship.alive = false;
      way = pod.at.clone().setY(0).normalize();
      last = pod.ship.flight.position.clone();
      say('Catch the last pod as it falls');
    },
    fly: (u) => {
      if (pod.ship.alive) last.copy(pod.ship.flight.position); else last.y = Math.max(sim.terrain.surfaceAt(last.x, last.z) + 14, last.y - 0.75); // (down with its pieces)
      const side = v(-way.z, 0, way.x);
      if (pod.ship.alive) {
        f.position.copy(last).addScaledVector(way, 58).addScaledVector(side, 20 - 12 * u).add(v(0, 3, 0));
        f.velocity.copy(pod.ship.flight.velocity); f.throttle = 0.5;
        point(last);
      } else { f.throttle = 0.3; steer(f.position.clone().add(nose()).add(v(0, 0.3, 0)), 0.02); }
      sw.input.fire = pod.ship.alive && u > 0.15;
    },
    eye: (u) => last.clone().addScaledVector(way, 92 - 6 * u).add(v(-way.z * 30, 10, way.x * 30)),
    at: () => last.clone(),
  },
};
