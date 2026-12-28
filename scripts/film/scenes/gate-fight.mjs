// The Gate's first three stages as a pilot fights them (part 1 of the whole last fight): asleep, its stage 1 attacks, the change, stage
// 2's, the change, stage 3's, and a horn shot off it that flies home. From your seat, but for two short looks from aside at shapes a seat
// cannot show. No helper marks: its scenes are gate-attacks.mjs's, flown closer and firing.
//
//   npm run film -- gate-fight <out>
// gate-heart.mjs makes stages 4 and 5 by what is here.
import { Quaternion, Vector3 } from 'three';
import { STRAY } from '../../../src/sim/gatestray.js';
import { aside, b, put, act, seat, way } from './gate-attacks.mjs';
import { boss, f, inShip, nose, overlay, point, sim, steer, sw } from '../kit.js';

let n = 0, hull = null, name = '', horn, part, title = null;
const _to = new Vector3(), _side = new Vector3();

/** The attack's name, small at the top; on the first scene, the part's card. */
function caption() {
  const g = [...document.querySelectorAll('body > canvas')].at(-1).getContext('2d');
  const write = (text, x, y, size, align, weight = 600) => {
    g.font = `${weight} ${size}px system-ui,sans-serif`; g.textAlign = align; g.setLineDash([]); g.lineJoin = 'round';
    g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.7)'; g.strokeText(text, x, y);
    g.fillStyle = '#fff'; g.fillText(text, x, y);
  };
  if (name) write(name, 640, 80, 19, 'center');
  if (title && n < 150) {
    write(title, 1254, 654, 30, 'right', 700);
    write('From the real game', 1254, 686, 21, 'right', 400);
  }
}
/** `scene`, its hull's bar going from `from` to `to` of a whole one, `what` named over it. */
export const fought = (what, [from, to], scene, card = null) => ({
  ...scene, words: '',
  set() { scene.set(); n = 0; name = what; title = card; hull = sim.boss.dmg; hull.hull = from * hull.hullMax; overlay(caption); },
  fly(u) { scene.fly(u); hull.hull = (from + (to - from) * u) * hull.hullMax; n++; },
});
/** You make for it and about it, never straight, and fire when your nose is on it. */
export function press(near = 620) {
  const at = sim.boss.flight.position, off = at.distanceTo(f.position);
  _side.set(1, 0, 0).applyQuaternion(f.quaternion).multiplyScalar(110 * Math.sin(n / 34));
  _side.y += 60 * Math.sin(n / 23);
  steer(_to.copy(at).add(_side), 0.05);
  f.throttle = off > near ? 0.75 : off > 0.6 * near ? 0.35 : 0.15;
}
export const gun = () => { sw.input.fire = nose().angleTo(_to.copy(sim.boss.flight.position).sub(f.position)) < 0.16; };
/** From your seat: out of its way while it is at you, and at it for the rest. */
export const taken = (what, stage, seconds, more, near) => {
  const s = seat(what, stage, '', seconds, more);
  return { ...s, fly: () => { s.fly(); if (!way) press(near); gun(); } };
};
/** From aside, no marks. */
export const wide = (what, stage, seconds, view, more) => aside(what, stage, '', seconds, view, more);
/** It in stage `stage`, `far` ahead, nothing coming yet. */
export function there(stage, far) {
  inShip('wayfarer', { primary: 'pulse' });
  boss('greatgate', { n: 12, ahead: far, sectorSeed: 6562 });
  sim.phase = 'boss';
  for (const rock of sim.asteroids) rock.pos.y -= 9000;
  const all = sw.gfx.scene.children[0].children, i = all.findIndex((o) => o.isHemisphereLight);
  for (const o of all.slice(i + 1, i + 4)) o.visible = false;
  for (const e of [sim.boss, ...sim.boss.parts]) e.arrival = 0;
  if (stage > 1) sim.wearGate(stage, true);
  sim.boss.ai.rest = 1e9;
  point(sim.boss.flight.position);
  sim.boss.flight.quaternion.copy(f.quaternion).multiply(new Quaternion(0, 1, 0, 0));
  f.velocity.copy(nose()).multiplyScalar(70);
  sw.advance(0.5);
}
export const only = () => { for (const e of sim.enemies) if (e !== sim.boss && e.mount?.host !== sim.boss) e.alive = false; sim.boss.ai.rest = 1e9; };
/** It asleep, and you coming up to it. */
const asleep = { seconds: 4.4, seat: true, set: () => there(1, 2700), fly: () => { only(); steer(sim.boss.flight.position, 0.1); f.throttle = 0.9; sw.input.fire = n > 215; } };
/** It changing to stage `to`, `into` seconds gone. */
export const change = (to, seconds, into, far) => ({
  seconds, seat: true,
  set: () => {
    there(to - 1, far);
    sim.wearGate(to);
    for (let t = 0; t < into; t += 1 / 30) { only(); sw.advance(1 / 30); }
  },
  fly: () => { only(); press(far - 150); gun(); },
});
/** You in the middle of the rope, on the far side of its waist, so that the beams go by round you. */
const within = (scene) => ({ ...scene, set() {
  scene.set();
  f.position.copy(put([0, 0, -act.fire.deep - 560]));
  f.velocity.set(0, 0, 0);
  point(b.flight.position);
  sw.advance(1 / 60);
}, fly() { b.ai.rest = 9; steer(_to.copy(b.flight.position).addScaledVector(_side.set(1, 0, 0).applyQuaternion(f.quaternion), 90 * Math.sin(n / 30)), 0.08); f.throttle = 0.1; gun(); } });

/** `scene`, you `k` times as far from it as it left you, in the same direction: far enough to see its arms whole as they come. */
const backed = (scene, k) => ({ ...scene, set() {
  scene.set();
  f.position.sub(b.flight.position).multiplyScalar(k).add(b.flight.position);
  point(b.flight.position);
  sw.advance(1 / 60);
} });

/** It stands, rolling, its face to you, and you close on one of its horns. */
function atHorn() {
  there(3, 1500);
  const i = sim.boss.parts.findIndex((p) => p.role === 'gatehorn'), face = nose().negate();
  part = sim.boss.parts[i];
  horn = sim.boss.ai.gaps[i];
  sim.boss.flight.velocity.setScalar(0);
  sim.boss.ai.fly.hold = { way: face, face, pace: 0, spin: 0.25 };
  sw.advance(0.5);
  _side.copy(part.flight.position).sub(sim.boss.flight.position).multiplyScalar(0.35);
  f.position.copy(part.flight.position).addScaledVector(face, 1700).add(_side);
  f.velocity.set(0, 0, 0);
  point(part.flight.position);
  part.dmg.hull = 0.01;
}
/** A shot of yours at the horn that does not miss. */
const shoot = () => sim.projectiles.spawn({ pos: part.flight.position.clone().addScaledVector(nose(), -60), vel: nose().multiplyScalar(600), damage: 1e5, owner: 'player', life: 1, radius: 30 });
/** Your guns take a horn off it. */
const off = { seconds: 2.1, seat: true, set: atHorn, fly: () => {
  only();
  if (part.alive) steer(part.flight.position, 0.3); else steer(_to.copy(sim.boss.flight.position).lerp(part.flight.position, 0.5), 0.04);
  f.throttle = 0.2;
  sw.input.fire = part.alive && n > 20;
  if (part.alive && n === 50) shoot();
} };
/** …and it lights its engines and flies home. */
const home = { seconds: 4.2, seat: true,
  set: () => {
    atHorn();
    shoot();
    if (!horn) throw new Error('no horn off it');
    for (let k = 0; k < 400 && (horn.stray?.t ?? 1e9) < STRAY.drifts - 0.6; k++) { only(); steer(_to.copy(sim.boss.flight.position).lerp(horn.stray.at, 0.5), 0.2); sw.advance(1 / 30); }
  },
  fly: () => {
    only();
    steer(_to.copy(sim.boss.flight.position).lerp(horn.stray?.at ?? sim.boss.flight.position, 0.5), 0.05);
    f.throttle = 0.35;
    gun();
  },
};
export const SCENES = {
  asleep: fought('', [1, 0.99], asleep, 'Part 1 of 5: the Gate'),
  wall: fought('The wall', [0.98, 0.95], taken('wall', 1, 4, { later: 0.1, lean: 1.2 })),
  pinwheel: fought('The pinwheel', [0.95, 0.94], backed(taken('pinwheel', 1, 2.6, { later: 1.6, from: 2.6, till: 4.2, lean: 0.8 }), 1.7)),
  pinwheelwide: fought('The pinwheel', [0.94, 0.92], wide('pinwheel', 1, 1.8, () => [[500, 2100, -1100 * act.side], [0, 100, 0], [0, 0, -act.side]], { later: 1.9 })),
  lidwide: fought('The lid', [0.92, 0.91], wide('lid', 1, 1.6, [[1650, 0, -1150], [0, 0, -560], [0, 0, 1]], { far: 720, later: 3 })),
  lid: fought('The lid', [0.91, 0.87], taken('lid', 1, 2.8, { far: 720, from: 3, later: 2.2, till: 4.2, boost: true, ease: 2, lean: 0.4 })),
  wakes: fought('', [0.86, 0.85], change(2, 3.8, 1.5, 1500)),
  hollow: fought('The barrel', [0.84, 0.81], taken('barrel', 2, 3.2, { form: 'hollow', later: 1.2, from: 0.1, lean: 0.9 })),
  filled: fought('The barrel, filled', [0.81, 0.77], taken('barrel', 2, 3.6, { form: 'filled', far: 1200, from: 1.3, later: 2, till: 3.6, boost: true, ease: 2, lean: 0.4 })),
  oldwar: fought('The old war', [0.77, 0.72], taken('oldwar', 2, 3.2, { later: 1.2 })),
  slot: fought('The slot', [0.72, 0.68], taken('slot', 2, 3, { later: 0.6, lean: 1.6 })),
  door: fought('The door', [0.68, 0.63], taken('door', 2, 3.4, { far: 1000, later: 0.5, lean: 1.2 })),
  unfolds: fought('', [0.62, 0.61], change(3, 3.8, 2, 1300)),
  cuts: fought('The cuts', [0.6, 0.55], taken('cuts', 3, 3.8, { far: 1140, later: 0.3, from: 0.4, lean: 1.2 }, 800)),
  cartwheel: fought('The cartwheel', [0.55, 0.5], taken('cartwheel', 3, 3.5, { far: 1500, later: 0.6, from: 0.3, lean: 1.2 }, 900)),
  ropewide: fought('The rope', [0.5, 0.49], wide('rope', 3, 1.8, [[-1900, -1000, -2700], [0, 0, -800]], { far: 1170, later: 1.6, from: 0.5 })),
  rope: fought('The rope', [0.49, 0.45], within(seat('rope', 3, '', 3.2, { far: 1170, later: 1.2, from: null }))),
  off: fought('', [0.45, 0.42], off),
  home: fought('', [0.42, 0.38], home),
};
