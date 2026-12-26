// A great walker in the picture: its body and its legs (gen/walkers/), each drawn as a warship is (warship.js), stood by its
// gait (gen/walkergait.js). A body and a leg are one draw each, whatever they are fitted with.
import * as THREE from 'three';
import { WALKERS } from '../gen/walkerplan.js';
import { breakKnee, createGait, fell, placeGait, raiseFoot, stepGait } from '../gen/walkergait.js';
import { WALKER_DESIGNS } from '../gen/walkers/index.js';
import { WALKER_PAINTS, UNIT } from '../gen/walkers/shared.js';
import { createWarship } from './warship.js';

const _d = new THREE.Vector3(), _m = new THREE.Matrix4();
const _q = new THREE.Quaternion(), _f = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), UP = new THREE.Vector3(0, 1, 0);
const DRAWN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2); // a foot is drawn with its up along the shin (gen/walkers/shared.js)

/** Leg `ship` stood as `leg` of a gait is: its hip, knee and ankle where they are, its foot flat on its sole. In plain numbers: six of these a frame, and a vector's `dot` or `length` makes a number each time it is not built in. */
function poseLeg(ship, leg) {
  const { hip, knee, ankle, sole } = leg, s = ship.flying.leg, { object } = ship;
  let zx = hip[0] - knee[0], zy = hip[1] - knee[1], zz = hip[2] - knee[2], dx = ankle[0] - knee[0], dy = ankle[1] - knee[1], dz = ankle[2] - knee[2];
  const zl = 1 / Math.sqrt(zx * zx + zy * zy + zz * zz), dl = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);
  zx *= zl; zy *= zl; zz *= zl; dx *= dl; dy *= dl; dz *= dl;
  let xx = zy * dz - zz * dy, xy = zz * dx - zx * dz, xz = zx * dy - zy * dx; // the way the knee's pin lies: the shin folds under, away from the thigh's outer face
  const xl = 1 / Math.sqrt(xx * xx + xy * xy + xz * xz);
  xx *= xl; xy *= xl; xz *= xl;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  _m.set(xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, 0, 0, 0, 1);
  object.quaternion.setFromRotationMatrix(_m);
  object.position.set(hip[0], hip[1], hip[2]);
  const bend = Math.atan2(dx * yx + dy * yy + dz * yz, -(dx * zx + dy * zy + dz * zz)), half = bend / 2;
  s.bend = bend;
  s.strut = leg.strut;
  // The foot in the world, then as the shin sees it, as a turn vector.
  _f.setFromUnitVectors(UP, _d.set(sole[0], sole[1], sole[2])).multiply(_q.set(0, Math.sin(leg.face / 2), 0, Math.cos(leg.face / 2))).multiply(DRAWN);
  _q.set(Math.sin(half), 0, 0, Math.cos(half)).premultiply(object.quaternion).invert().multiply(_f);
  const way = _q.w < 0 ? -1 : 1, { x, y, z } = _q, sin = Math.sqrt(x * x + y * y + z * z), k = way * (sin < 1e-6 ? 2 : (2 * Math.atan2(sin, _q.w * way)) / sin);
  s.foot[0] = x * k; s.foot[1] = y * k; s.foot[2] = z * k;
  ship.pose();
}

/**
 * Walker `id` in `side`'s colours (its own side's if none): `object` holds it, in the world's places. `follow(gait)` stands it
 * as its gait is; `body.fittings` are its dials by name, `body.pose()` once they are set; `loseKnee(i)` leaves the wreck of knee i, its lamp
 * out, and opens a wound in the body; `openUp()` its core bare; `wreck()` all of it burnt out. `near(on)`: drawn whole or cheap.
 * `fires` is what of it burns (warship.js), `update(dt)` each frame.
 */
export function createWalker(id, { side = WALKERS[id].side } = {}) {
  const plan = WALKERS[id], { body: design, leg } = WALKER_DESIGNS[id], paints = WALKER_PAINTS[side];
  const body = createWarship(design, { paints }), legs = plan.legs.hips.map(() => createWarship(leg, { paints }));
  const object = new THREE.Group(), ships = [body, ...legs], fires = [];
  object.name = design.id;
  object.add(...ships.map((s) => s.object));
  let lost = 0;
  const gather = () => { fires.length = 0; for (const s of ships) fires.push(...s.fires); };
  for (const g of plan.guns) if (body.fittings[g.name]) body.fittings[g.name].yaw = g.rest;
  for (const l of legs) { l.flying.leg = { bend: 0, strut: 0, foot: [0, 0, 0] }; l.fittings.knee.heat = 1; }
  body.pose();
  return {
    plan, object, body, legs, fires,
    follow(g) {
      body.object.position.fromArray(g.pos);
      body.object.quaternion.setFromEuler(_e.set(g.pitch, g.yaw, g.roll));
      for (let i = 0; i < legs.length; i++) poseLeg(legs[i], g.legs[i]);
    },
    loseKnee(i) {
      if (legs[i].fittings.knee.gone) return;
      legs[i].hurt('knee');
      const scar = design.scars[lost++];
      if (scar) body.hurt(scar.name);
      gather();
    },
    wreck() {
      for (const f of design.fittings) if (f.wound) body.hurt(f.name);
      for (const f of Object.values(body.fittings)) f.heat = 0;
      for (const l of legs) l.fittings.knee.heat = 0;
      body.pose();
      gather();
    },
    /** Whole again. */
    mend() {
      for (const l of legs) l.mend('knee');
      for (const s of [...design.scars, ...design.fittings.filter((f) => f.wound)]) body.mend(s.name);
      for (const l of legs) l.fittings.knee.heat = 1;
      lost = fires.length = 0;
    },
    near(on) { for (const s of ships) s.near(on); },
    update(dt) { for (const s of ships) s.update(dt); },
    dispose() { for (const s of ships) s.dispose(); object.removeFromParent(); },
  };
}

/**
 * Walker `id` for the studio and its tools (scripts/studio/stage.js): `set(state)` stands it on level ground, or on `ground(x, z)`
 * of the state, by plain dials: `walked` how far it has come, `broken` which knees are gone, `sunk` and `fallen` the seconds since,
 * `stamp` a foot raised, and the fittings' own, `{ name: { open, heat, yaw, pitch, kick } }` in `fit`, a name's ending left out for all of a kind.
 */
export function posedWalker(id, { side } = {}) {
  const w = createWalker(id, { side }), g = createGait(w.plan), flat = () => 0, DT = 1 / 30;
  const run = (seconds, ground, speed = 0) => { for (let t = 0; t < seconds; t += DT) stepGait(g, DT, ground, speed); };
  const set = ({ walked = 0, broken = [], sunk = broken.length ? 8 : 0, fallen = 0, stamp = 0, stampLeg = 0, ground = flat, fit = {}, near = true } = {}) => {
    w.mend();
    placeGait(g, ground, 0, walked);
    run(walked / 9, ground, 9);
    for (const i of broken) { breakKnee(g, i); w.loseKnee(i); }
    run(sunk, ground);
    if (fallen) { fell(g); w.wreck(); run(fallen, ground); }
    raiseFoot(g, stamp ? stampLeg : -1, stamp); stepGait(g, 0, ground);
    for (const { name, yaw = 0 } of w.body.design.fittings) Object.assign(w.body.fittings[name], { open: 0, heat: 0, yaw, pitch: 0, kick: 0, spent: 0, run: 0 }, fit[name.replace(/-\d+$/, '')], fit[name]);
    w.body.pose();
    w.near(near);
    w.follow(g);
  };
  set();
  return { object: w.object, set, walker: w };
}
