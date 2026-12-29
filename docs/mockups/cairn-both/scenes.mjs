// The attack on Cairn in space and on the ground at once, a rough of its design (the home planet's spec, §14): stills of the cruiser from the strip
// and the seat, both navies, by day and night, and the film's scenes, in its order. `npm run film -- docs/mockups/cairn-both/scenes.mjs <out> --only stands,aims,lands,shoot,climb,out,fast,heavy,gun,down --mb 12`
import { attackBase, cam, f, fight, hour, label, nose, overlay, park, point, sim, steer, sw, until, v } from '../../../scripts/film/kit.js';
import { createOverhead } from './overhead.js';

export let sky = null;
export const gunAt = (at) => fight.guns.guns.find((g) => g.at === at);
const NORTH = 2.52;
/** The attack by `by` at `at` o'clock, `t` seconds in, their cruiser over it. */
export function begin({ by = 'hegemony', at = 12, t = 34, round = NORTH, how = 'full' } = {}) {
  sky?.dispose();
  attackBase({ n: 8, how, by });
  hour(at);
  const start = sim.time;
  until(() => sim.time - start >= t);
  sky = createOverhead(sw.gfx.scene, by === 'compact' ? 'vigil' : 'bombard', { round, night: at < 5.5 || at > 18.5 });
}
/** The wall gun nearest to `p`. */
export const nearGun = (p) => fight.guns.guns.filter((g) => g.ship.alive && g.at.startsWith('w')).sort((a, b) => a.ship.flight.position.distanceTo(p) - b.ship.flight.position.distanceTo(p))[0];
/** The gun the pictures' shot is for: on the wall over the strip, under no dome. */
const mine = () => nearGun(v(-110, 214, 215));
/** Gun `g` broken, and the blast of it. */
export function breaks(g) {
  if (!g.ship.alive) return;
  g.ship.alive = false; g.ship.dmg.hull = 0;
  sw.view.effects.explosion(g.ship.flight.position.clone(), 7);
}
const strip = (by, at, words) => {
  let g, p;
  return {
    words, seconds: 11, fov: 62, rigid: true,
    set: () => { clouds(0); begin({ by, at }); park(v(0, 900, 1900)); g = mine(); p = g.ship.flight.position.clone(); },
    fly: (u) => { park(v(0, 900, 1900)); const t = -9.5 + 11 * u; if (t >= 0) breaks(g); sky.show(t, [p.x, p.y, p.z]); },
    eye: () => v(-120, 226, 372), at: () => v(110, 400, -300),
  };
};
/** White over the picture, as cloud, by `k` (0 to 1). */
let veil = null;
function clouds(k) {
  if (!veil) {
    veil = document.createElement('div');
    veil.style.cssText = 'position:fixed;inset:0;z-index:97;pointer-events:none;background:radial-gradient(circle at 50% 45%,#fff 0%,#e6eef6 55%,#b9cbdd 100%)';
    document.body.append(veil);
  }
  veil.style.opacity = Math.max(0, Math.min(1, k));
}
/** Two of the base's own ships beside you, wherever you go; `rest`: whether the others are to be seen (they hold the ground). */
function pair(rest = true) {
  const up = fight.ships.ships.filter((w) => w.alive && !w.taxi && !w.dock);
  up.forEach((w, i) => {
    if (i > 1) { if (!rest) w.flight.position.copy(f.position).addScaledVector(nose(), -900); return; }
    w.flight.position.copy(f.position).add(v(i ? 17 : -18, i ? 5 : 2, i ? -30 : -22).applyQuaternion(f.quaternion));
    w.flight.quaternion.copy(f.quaternion); w.flight.velocity.copy(f.velocity); w.dmg.hull = w.dmg.hullMax;
  });
}
const own = (scene) => ({ ...scene, set() { clouds(0); scene.set(); } });
const tuple = (p) => [p.x, p.y, p.z];

// ---------- over the ground ----------
/** The marker over a gun, close by, the gun under its light and the cruiser over all. */
const [CX, CZ] = [342, -118], CFAR = Math.hypot(CX, CZ), CW = [CX / CFAR, CZ / CFAR]; // the rocket carrier's spot, outside the wall
const carrier = () => gunAt('o2');
const behindCarrier = (p, far, aside, high) => v(p.x + CW[0] * far - CW[1] * aside, p.y + high, p.z + CW[1] * far + CW[0] * aside);
const mark = (by, at, words) => {
  let p;
  return own({
    words, seconds: 5, fov: 74, rigid: true,
    set: () => {
      begin({ by, at, round: Math.atan2(-CX, -CZ) - 0.4 }); park(v(0, 900, 1900)); p = carrier().ship.flight.position.clone();
      overlay(() => { if (sky.marker.visible) label('Its marker', tuple(sky.marker.position.clone().add(v(0, 13, 0)))); label('Your rocket carrier', [p.x, p.y - 7, p.z]); });
    },
    fly: (u) => { park(v(0, 900, 1900)); sky.show(-11.5 + 9 * u, tuple(p), { hangs: 40 }); },
    eye: (u) => behindCarrier(p, 54, 24 - 10 * u, 9 + 4 * u), at: () => v(p.x, p.y + 20, p.z),
  });
};
/** The same place as the shot lands. */
const falls = (by, at, words) => {
  let p, g;
  return own({
    words, seconds: 4.5, fov: 66, rigid: true,
    set: () => { begin({ by, at, round: Math.atan2(-CX, -CZ) - 0.4 }); park(v(0, 900, 1900)); g = carrier(); p = g.ship.flight.position.clone(); },
    fly: (u) => { park(v(0, 900, 1900)); const t = -2 + 4.5 * u; if (t >= 0) breaks(g); sky.show(t, tuple(p), { hangs: 40 }); },
    eye: () => behindCarrier(p, 104, -34, 20), at: () => v(p.x, p.y + 34, p.z),
  });
};
/** From your seat: you turn on the marker, shoot it down, and nothing falls. */
const spoil = (by, at, words) => {
  let g, p, m, shot = null;
  return own({
    words, seconds: 5, seat: true, top: 66,
    set: () => {
      shot = null; begin({ by, at }); g = mine(); p = g.ship.flight.position.clone(); m = v(p.x, p.y + 95, p.z);
      f.position.set(p.x - 95, p.y + 62, p.z + 190); point(m); f.velocity.copy(nose()).multiplyScalar(40);
    },
    fly: (u) => {
      f.throttle = 0.12; steer(m, 0.3); sw.input.fire = shot === null && u > 0.12;
      if (u > 0.62 && shot === null) { shot = 0; sw.view.effects.explosion(m.clone(), 5); sw.view.effects.explosion(m.clone().add(v(3, -4, 2)), 2); } else if (shot !== null) shot += 1 / 60;
      sky.show(-8 + 5 * u, tuple(p), { spoiled: shot });
    },
  });
};
// ---------- in space ----------
const OUT = () => v(0.26, 0.836, 0.483), CAIRN = () => v(-93.6, -301, -173.9);
const turnTo = (to, from = f.position) => f.quaternion.clone().setFromRotationMatrix(new cam.matrix.constructor().lookAt(from, to, OUT()));
const bear = (to, ease) => sw.aim.reset(f.quaternion.clone().slerp(turnTo(to), ease));
/** In space over Cairn, `t` seconds in, you held where you come out. */
function above(t, done = () => true) {
  sky?.dispose(); sky = null;
  attackBase({ n: 8, how: 'full', kind: 'space', by: 'hegemony' });
  const held = f.position.clone();
  for (let n = 0; sim.time < t || !done(); n++) {
    if (n > 7200) throw new Error('never came');
    sw.input.fire = false; f.position.copy(held); f.velocity.setLength(1);
    if (fight.cruiser?.alive) for (const e of [fight.cruiser, ...fight.cruiser.parts]) if (e.dmg) e.dmg.hull = e.dmg.hullMax;
    sw.advance(1 / 30);
  }
}
/** `list`, `[role, name, x, y, z]`, of theirs flying past near by together, each kept to its place in the group, with its name under it. */
const past = (words, seconds, list, { over = 0, near = 46, under = 4 } = {}) => {
  let ships, way, side, start, spin;
  const middle = (u) => start.clone().addScaledVector(way, 34 * seconds * u);
  return own({
    words, seconds, fov: 56, rigid: true, up: OUT,
    set: () => {
      above(12); f.position.addScaledVector(OUT(), 700); // (you out of their sight)
      way = CAIRN().multiplyScalar(-1).cross(OUT()).normalize(); if (way.lengthSq() < 0.5) way = v(1, 0, 0).cross(OUT()).normalize();
      way = v(0.8, 0.1, 0.6).addScaledVector(OUT(), -v(0.8, 0.1, 0.6).dot(OUT())).normalize(); side = v(0, 0, 0).crossVectors(way, OUT());
      start = v(0, 0, 0).addScaledVector(OUT(), 60 + over).addScaledVector(way, -80); spin = turnTo(start.clone().add(way), start);
      ships = list.map(([role, name, x, y, z]) => ({ e: sim.spawnEnemy(role, start.clone().addScaledVector(OUT(), 500), undefined, 5, { side: 'hegemony' }), name, at: [x, y, z] }));
      overlay(() => { for (const { e, name } of ships) label(name, tuple(e.flight.position.clone().addScaledVector(OUT(), -under)), '#ffd2a0'); });
    },
    fly: (u) => {
      ships.forEach(({ e, at: [x, y, z] }, i) => {
        const sway = Math.sin(u * 5 + i * 1.7);
        e.flight.position.copy(middle(u)).addScaledVector(way, -z).addScaledVector(side, x).addScaledVector(OUT(), y + 1.6 * sway);
        e.flight.quaternion.copy(spin).multiply(f.quaternion.clone().setFromAxisAngle(v(0, 0, 1), 0.16 * sway));
        e.flight.velocity.copy(way).multiplyScalar(34); e.flight.throttle = 1; e.dmg.hull = e.dmg.hullMax;
      });
    },
    eye: (u) => middle(u).addScaledVector(way, near * (0.75 - 0.5 * u)).addScaledVector(side, near * (0.75 - 0.1 * u)).addScaledVector(OUT(), near * 0.22), at: (u) => middle(u).addScaledVector(way, -2),
  });
};
let foe = null, was = null;

export const SCENES = {
  bombardday: strip('hegemony', 11, 'The Bombard over Cairn, from the strip'),
  bombardnight: strip('hegemony', 23, 'The Bombard by night'),
  vigilday: strip('compact', 11, 'The Vigil over Cairn, from the strip'),
  vigilnight: strip('compact', 23, 'The Vigil by night'),
  markday: mark('hegemony', 11, 'Its marker hangs over the gun it will hit'),
  marknight: mark('compact', 23, 'The Compact\'s marker, by night'),
  seatday: spoil('hegemony', 11, 'From your seat'),
  seatnight: spoil('compact', 23, 'From your seat, by night'),

  // The film, in this order.
  stands: own({
    words: 'You fight on the ground. Their cruiser stands over Cairn', seconds: 5, seat: true, top: 66,
    set: () => { begin({ t: 66 }); f.position.set(-150, 246, 500); point(v(330, 380, -420)); f.velocity.copy(nose()).multiplyScalar(60); was = mine().ship.flight.position.clone(); },
    fly: (u) => { f.throttle = 0.5; steer(v(330 + 60 * u, 400, -420), 0.05); sw.input.fire = u > 0.3 && u < 0.7; sky.show(-13.5 + 5 * u, tuple(was)); },
  }),
  aims: mark('hegemony', 12, 'It marks what it will hit next, seconds ahead'),
  lands: falls('hegemony', 12, 'Leave it, and the shot comes down'),
  shoot: spoil('hegemony', 12, 'Shoot the marker down, and that shot is lost'),
  climb: own({
    words: 'Or climb, at any time. Two of your ships come; the rest hold the ground', seconds: 3.5, seat: true, top: 66,
    set: () => { begin({ t: 46 }); was = mine().ship.flight.position.clone(); f.position.set(60, 330, 420); point(sky.cruiser.object.position); f.velocity.copy(nose()).multiplyScalar(120); },
    fly: (u) => { f.throttle = 1; sw.input.fire = false; steer(sky.cruiser.object.position, 0.1); f.velocity.copy(nose()).multiplyScalar(120 + 60 * u); sky.show(-9 + 3.5 * u, tuple(was)); clouds((u - 0.66) / 0.3); pair(); },
  }),
  out: own({
    words: 'Above, their force is waiting', seconds: 4.5, seat: true,
    set: () => {
      above(13); f.quaternion.copy(turnTo(v(0, 0, 0).addScaledVector(OUT(), 60))); sw.aim.reset(f.quaternion);
      const at = (r, x, y, z) => sim.spawnEnemy(r, f.position.clone().add(v(x, y, -z).applyQuaternion(f.quaternion)), f.quaternion.clone().multiply(f.quaternion.clone().setFromAxisAngle(v(0, 1, 0), 2.6)), 5, { side: 'hegemony' });
      for (const [r, x, y, z] of [['gunboat', -34, 14, 150], ['dart', 18, 8, 105], ['dart', 34, 15, 120], ['frigate', 58, 24, 185], ['strafer', -14, -8, 95], ['rammer', -62, 5, 135], ['tether', 14, 36, 220]]) at(r, x, y, z);
      clouds(1);
    },
    fly: (u) => { clouds(1 - u / 0.22); bear(v(0, 0, 0).addScaledVector(OUT(), 90), 0.02); f.throttle = 0.35; sw.input.fire = u > 0.35; pair(false); },
  }),
  fast: past('With it come their fighters', 4.2, [['dart', 'Dart', 1, 5, -5], ['strafer', 'Strafer', 14, -5, 9], ['rammer', 'Rammer', -10, -6, 4], ['buzzsaw', 'Buzzsaw', -6, 11, 20], ['sniper', 'Sniper', -26, 5, 28], ['dart', 'Dart', -30, -4, -12]], { near: 27, under: 3 }),
  heavy: past('And the heavy ones: gunboats, frigates, Tethers', 4.2, [['gunboat', 'Gunboat', 10, 2, -10], ['frigate', 'Missile frigate', -24, -10, -20], ['tether', 'Tether', -10, 15, 34], ['minelayer', 'Minelayer', 22, -12, 24]], { over: 40, near: 58, under: 9 }),
  gun: own({
    words: 'Break its gun, and no more shots fall on Cairn', seconds: 5, seat: true,
    set: () => {
      above(60, () => fight.cruiser?.volley && fight.cruiser.wait < 5); foe = fight.cruiser.parts.find((p) => p.role === 'breech');
      const p = foe.flight.position, back = v(0, 0, 0).sub(p).addScaledVector(OUT(), v(0, 0, 0).sub(p).dot(OUT()) * -1).normalize();
      f.position.copy(p).addScaledVector(back, 250).addScaledVector(OUT(), 120).add(v(0, 0, 0).crossVectors(back, OUT()).multiplyScalar(230)); f.quaternion.copy(turnTo(p)); sw.aim.reset(f.quaternion); f.velocity.copy(nose()).multiplyScalar(45);
    },
    fly: (u) => { const p = foe.flight.position; bear(p, 0.16); f.throttle = 0.3; sw.input.fire = foe.alive && u > 0.08; if (u > 0.55 && foe.alive) foe.dmg.hull = Math.min(foe.dmg.hull, 1); pair(false); },
  }),
  down: own({
    words: 'Then down again. What you left there went on without you', seconds: 4.5, seat: true,
    set: () => {
      begin({ t: 75, round: 3.5 }); was = carrier().ship.flight.position.clone(); breaks(carrier()); breaks(gunAt('w2')); sky.cruiser.hurt('breech');
      f.position.set(560, 520, 420); point(was); f.velocity.copy(nose()).multiplyScalar(90); clouds(1);
    },
    fly: (u) => { clouds(1 - u / 0.2); f.throttle = 0.7; sw.input.fire = false; steer(v(was.x - 60, was.y + 25, was.z - 20), 0.06); sky.show(7 + 4.5 * u, tuple(was)); pair(); },
  }),
};
