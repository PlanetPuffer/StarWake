// The repair drones (the story design, Part 4 and "The wound, in 2"): the living hull's own old machines, still at work on
// every wreck, up to CREW to one, from the first run. They scatter behind it as you come near, until the second chapter is done
// (`sim.tame`): then they stay, and turn their lights to you; and with the relic some of a crew leave it to mend your ship
// (sim/wreckcrews.js). In that chapter's own sector they shut the hull's wound and come to mend yours (sim/wound.js
// `mending`). They are only drawn, so nothing can aim at one, hit it or fly into it:
// each goes by a formula of the time, from one spot on its work to the next, and its thrusters swing and burn as that way
// asks of them. Two draws whatever their number: them, and their lights (sparks and jets).
import * as THREE from 'three';
import { PAIRS, pairAt, pairShut, skinAt, woundAt } from '../gen/hullplan.js';
import { dronePalette } from '../gen/palettes.js';
import { createKit } from '../gen/shipkit/kit.js';
import { createMoves } from '../gen/shipkit/motion.js';
import { JET, LAMP, TORCH, drawDrone, dronePoise } from '../gen/shipkit/repairdrone.js';
import { woundClosed } from '../sim/wound.js';
import { paintsOf, shipMaterial } from './kitship.js';

/** At work on one wreck at most, in one sector at most, and at the wound. */
export const CREW = 8, MOST = 40, AT_WOUND = 20;
/** You are this near a wreck's drone and it is off, for this long after you have gone. */
export const SHY = 150, SHY_FOR = 3;
const MENDERS = 3, MENDED = 2; // come from the wound to a ship of yours, and the ships they come to at once
const COME = 4;                // of a wreck's crew come to yours
const SIZE = 1.5, AT_SHIP = 0.36; // of the kit's drone, 3 long; and how much of it at a ship's hull
const WELD = 2, AT_WELD = 0.31; // a spark at a wreck, and at a ship
const STAND = 2.2;             // off what it works on
const JOB = 6;                 // spots a gang does round one place
const LIT = 1, DARK = 0.12, HAILS = 1.3; // its lamps at work, hidden, and turned to you
const SHIFT = 3.4;             // seconds at one place on a ship and over to the next
const SWING = 5, FURTHEST = 2.6; // how fast its thrusters swing round, and how far: nearly ahead
const HARD = 9;                // the push its thrusters burn full for
const LIGHTS = 3;              // of each: its spark, and a jet from each thruster

/** Four fine blades crossed, two of them long, and a little soft light round them: a spark's burst, or drawn out long a jet. */
function lightShape() {
  const at = [], shade = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI, l = i % 2 ? 0.55 : 1, c = Math.cos(a) * l, s = Math.sin(a) * l, w = 0.05 / l;
    at.push(c, s, 0, -s * w, c * w, 0, s * w, -c * w, 0, -c, -s, 0, s * w, -c * w, 0, -s * w, c * w, 0);
    for (let q = 0; q < 18; q++) shade.push(1);
  }
  const p = (k) => [Math.cos((k / 8) * 2 * Math.PI), Math.sin((k / 8) * 2 * Math.PI), 0];
  for (let i = 0; i < 8; i++) { at.push(0, 0, 0, ...p(i), ...p(i + 1)); shade.push(0.3, 0.3, 0.3, 0, 0, 0, 0, 0, 0); }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
}

const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _color = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);
const PAIR_AT = Array.from({ length: PAIRS }, (_, i) => pairAt(i)), _tear = [0, 0], _near = [0, 0, 0], _far = [0, 0, 0]; // where its pairs of plates stand, and what hullSpot works in
const _a = { pos: new THREE.Vector3(), out: new THREE.Vector3() }, _b = { pos: new THREE.Vector3(), out: new THREE.Vector3() };
const fract = (x) => x - Math.floor(x), rand = (a, b) => fract(Math.sin(a * 127.1 + b * 311.7) * 43758.5453), ease = (t) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

/** A turn that looks along `dir`, into `q`. */
function facing(dir, q) {
  _z.copy(dir).negate().normalize();
  _x.crossVectors(Math.abs(_z.y) > 0.98 ? _s.set(1, 0, 0) : UP, _z).normalize();
  _y.crossVectors(_z, _x);
  return q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}

/**
 * Where drone `i` of the crew on wreck `w` (the plan's) works its `n`th spot: on a piece's skin, into `{ pos, out }`. They
 * work in two gangs, each round one place for JOB spots and then on to another, so there is always one to find by its sparks.
 */
export function wreckSpot(w, i, n, into) {
  const gang = (w.seed % 9973) + (i % 2) * 17, job = Math.floor(n / JOB), own = gang + i * 3.7, piece = w.pieces[Math.floor(rand(gang, job) * w.pieces.length)], last = piece.centers.length - 1;
  const t = Math.min(last, Math.max(0, rand(gang, job + 0.31) * last + 0.9 * (rand(own, n + 0.31) - 0.5))), k = Math.min(last - 1, Math.floor(t)), axis = _z.fromArray(piece.axis), a = rand(gang, job + 0.77) * Math.PI * 2 + 0.7 * (rand(own, n + 0.77) - 0.5);
  into.pos.fromArray(piece.centers[k]).lerp(_x.fromArray(piece.centers[k + 1]), t - k);
  _x.crossVectors(Math.abs(axis.y) > 0.9 ? _s.set(1, 0, 0) : UP, axis).normalize();
  _y.crossVectors(axis, _x);
  into.out.copy(_x).multiplyScalar(Math.cos(a)).addScaledVector(_y, Math.sin(a));
  into.pos.addScaledVector(into.out, piece.radius * 0.96 + STAND);
  return into;
}

/** Drone `i`'s `n`th spot on the living hull `st`, its wound `closed` (0 to 1): at the edge of a plate that is shutting; all over it, once it is whole. */
function hullSpot(st, closed, i, n, into) {
  let u = 1.5 * rand(i, n) - 0.8, v = 1.3 * rand(i, n + 0.5) - 0.65;
  if (closed < 1) {
    const mid = (PAIRS - 1) / 2, on = closed * (mid + 1), ring = Math.min(mid, Math.max(0, on + 1.6 * rand(i, n) - 0.4)), p = Math.round(rand(i, n + 0.2) < 0.5 ? ring : PAIRS - 1 - ring);
    const at = PAIR_AT[p], edge = woundAt(at.u, _tear)[rand(i, n + 0.7) < 0.5 ? 1 : 0];
    u = at.u + 0.035 * (rand(i, n + 0.4) - 0.5);
    v = at.v + (edge - at.v) * (1 - pairShut(p, closed)) * 0.96;
  }
  const near = skinAt(u, v, 0, _near), far = skinAt(u, v, 1, _far);
  into.out.set(far[0] - near[0], far[1] - near[1], far[2] - near[2]);
  into.pos.fromArray(near).addScaledVector(into.out, 2.6 + STAND);
  into.pos.applyQuaternion(st.flight.quaternion).add(st.flight.position);
  into.out.applyQuaternion(st.flight.quaternion);
  return into;
}

let shape = null; // a drone's body, its moving parts and how each drone's stand, and its lights, once made
/** They are made once a visit to the page: a generator, in steps as buildView, and at once where nobody stepped through it. */
export function* droneShapes() {
  if (shape) return;
  const kit = createKit();
  drawDrone(kit);
  yield;
  const poise = new THREE.InstancedBufferAttribute(new Float32Array(4 * (MOST + AT_WOUND + MENDERS * MENDED)), 4).setUsage(THREE.DynamicDrawUsage); // each one's own thrusters and arm
  shape = { body: kit.finish().setAttribute('poise', poise), poise, parts: kit.parts, light: lightShape() };
}

/**
 * The drones of `sim`'s sector, in `root`; null where there is nothing to mend. `drawnAt(ship)` is where a ship is drawn, or
 * null. `sync(time, dt)` places them.
 */
export function createDrones(sim, root, drawnAt) {
  const wound = sim.mission?.kind === 'wound', wrecks = sim.derelictHulks.length > 0 ? sim.plan.wrecks : []; // none on the ground, whatever its space held
  const crew = Math.min(CREW, Math.floor(MOST / Math.max(1, wrecks.length))), atWrecks = wrecks.length * crew;
  const count = atWrecks + (wound ? AT_WOUND + MENDERS * MENDED : 0);
  if (count === 0) return null;
  for (const _ of droneShapes());
  const bodies = new THREE.InstancedMesh(shape.body, shipMaterial(paintsOf(dronePalette()), { moves: createMoves(shape.parts), poised: true }), count);
  const lights = new THREE.InstancedMesh(shape.light, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }), count * LIGHTS);
  for (const mesh of [bodies, lights]) {
    mesh.frustumCulled = false;
    for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, _color.setScalar(1)); // so its program has them from the first frame
    root.add(mesh);
  }
  bodies.name = 'repair drones';
  bodies.material.userData.u.uFill.value = 0.3; // white under any star
  const drones = Array.from({ length: count }, (_, i) => ({ shy: 0, seen: -Infinity, from: new THREE.Vector3(), middle: new THREE.Vector3(), reach: 0, lit: LIT, pos: new THREE.Vector3(), q: new THREE.Quaternion(), placed: false, was: new THREE.Vector3(), speed: new THREE.Vector3(), push: new THREE.Vector3(), by: undefined, fresh: true, swung: 0, arm: 0, share: 0 }));
  const visits = Array.from({ length: wound ? MENDED : 0 }, () => ({ ship: null, near: 0 }));
  const _to = new THREE.Vector3(), _way = new THREE.Vector3(), _eye = new THREE.Vector3(), _hull = new THREE.Vector3(), _poise = [0, 0, 0, 0], _turn = new THREE.Quaternion();

  let closed = 0; // the wound, as this frame draws it
  /** Drone `i`'s `n`th spot, the `k`th of its crew, on wreck `w`, or on the living hull with none, into `into`. */
  const spotAt = (w, k, n, into) => (w ? wreckSpot(w, k, n, into) : hullSpot(sim.station, closed, k, n, into));
  /** Drone `i`, the `k`th at wreck `w` (or at the hull), where the time says: at a spot for most of its turn, then over to the next in a low arc. How hard it sparks. */
  function work(d, i, w, k, time, pace) {
    const t = time / pace + rand(i, 3) * 9, n = Math.floor(t), go = ease((t - n - 0.68) / 0.32);
    spotAt(w, k, n, _a);
    d.pos.copy(_a.pos);
    if (go > 0) {
      spotAt(w, k, n + 1, _b);
      const far = _a.pos.distanceTo(_b.pos);
      d.pos.lerp(_b.pos, go).addScaledVector(_a.out, Math.sin(Math.PI * go) * Math.min(26, 4 + far * 0.35)).addScaledVector(_b.out, Math.sin(Math.PI * go) * Math.min(26, far * 0.3));
      _way.copy(_b.pos).sub(_a.pos).addScaledVector(_a.out, far * 0.5 * (0.5 - go));
      facing(go < 0.8 ? _way : _way.copy(_b.out).negate(), _turn);
      return 0;
    }
    const bob = 0.35 * Math.sin(time * 2.1 + i);
    d.pos.addScaledVector(_a.out, bob);
    facing(_way.copy(_a.out).negate().addScaledVector(UP, 0.2 * Math.sin(time * 0.7 + i * 2)), _turn);
    const burst = fract(time * (0.5 + 0.3 * rand(i, 5)) + rand(i, 6));
    return burst < 0.55 ? 0.35 + 0.65 * rand(i, Math.floor(time * 24)) : 0;
  }

  /** The `k`th drone's `n`th place at a ship `r` big, in the ship's own measures, into `into`: its own quarter of it, two each side, over the wing and clear of what the pilot reads. */
  const berth = (r, k, n, into) => into.set((k % 2 ? -1 : 1) * r * ((k < 2 ? 0.68 : 0.86) + 0.16 * rand(k, n)), r * (0.3 + 0.12 * rand(k, n + 0.3)), r * ((k < 2 ? -0.5 : 0.55) + 0.3 * (rand(k, n + 0.6) - 0.5)));
  /** Where the `k`th drone at a ship `radius` big, drawn at `at`, is: into `_eye`, and what it faces there into `_hull`. At its berth for most of its turn, then over to the next. Whether it is at work. */
  function over(at, radius, k, time) {
    const t = time / SHIFT + k * 0.37, n = Math.floor(t), go = ease((t - n - 0.72) / 0.28), r = radius * 0.75 + 1;
    berth(r, k, n, _eye).lerp(berth(r, k, n + 1, _hull), go);
    _eye.y += 0.35 * Math.sin(Math.PI * go);
    _hull.set(_eye.x * 0.55, 0, _eye.z * 0.9).applyQuaternion(at.quaternion).add(at.position);
    _eye.y += 0.06 * Math.sin(time * 1.7 + k * 2);
    _eye.applyQuaternion(at.quaternion).add(at.position);
    return go === 0;
  }
  /** How hard the `k`th sparks at a ship's hull. */
  const welds = (k, time) => (fract(time * 0.9 + k * 0.37) < 0.72 ? 0.4 + 0.6 * rand(k, Math.floor(time * 24)) : 0);

  /** Drone `d`, the `k`th of its crew, `share` of the way from its work to your ship drawn at `at`, in a low arc, its nose the way it goes until it is there. Whether it is at work there. */
  function comes(d, k, at, share, time) {
    const s = ease(share), home = share < d.share, still = over(at, sim.player.radius, k, time), far = d.pos.distanceTo(_eye);
    d.share = share;
    facing(home ? _way.copy(d.pos).sub(_eye) : share < 0.85 ? _way.copy(_eye).sub(d.pos) : _way.copy(_hull).sub(_eye), _turn);
    d.pos.lerp(_eye, s).addScaledVector(UP, Math.sin(Math.PI * s) * Math.min(14, far * 0.12));
    d.lit = LIT;
    return still && share === 1;
  }

  /** Off behind its wreck `w` as you come; or, tame, turned to you. */
  function minds(d, w, you, time, dt) {
    const near = you && d.pos.distanceToSquared(you) < SHY * SHY;
    if (near) {
      if (sim.tame) {
        facing(_to.copy(you).sub(d.pos), _turn);
        d.lit = HAILS;
        return;
      }
      if (d.shy === 0) {
        ballAt(d, w);
        d.from.copy(you).sub(d.middle).normalize();
      }
      d.seen = time;
    }
    const want = Number(!sim.tame && time - d.seen < SHY_FOR);
    d.shy = Math.min(1, Math.max(0, d.shy + Math.sign(want - d.shy) * dt * (want ? 1.5 : 0.4)));
    d.lit = LIT + (DARK - LIT) * ease(d.shy);
    if (d.shy === 0) return;
    const s = ease(d.shy), { middle, reach } = d;
    _to.copy(middle).addScaledVector(d.from, -reach * 1.1).lerp(_way.copy(d.pos).sub(middle).addScaledVector(d.from, -_way.dot(d.from)).setLength(reach * 1.05).add(middle), 0.3); // round it, not through it
    _way.copy(d.pos).sub(middle).normalize();
    d.pos.lerp(_to, s).addScaledVector(_way, reach * 0.7 * Math.sin(Math.PI * s));
    if (s > 0.02 && s < 0.98) facing(want ? _to.sub(d.pos) : _to.sub(d.pos).negate(), _turn);
  }

  /** The ball of wreck `w` that drone `d` is at: what it hides behind. */
  function ballAt(d, w) {
    let best = Infinity;
    for (const p of w.pieces) for (const c of p.centers) {
      const far = d.pos.distanceToSquared(_to.fromArray(c));
      if (far >= best) continue;
      best = far;
      d.middle.copy(_to);
      d.reach = p.radius + 2 * STAND;
    }
  }

  /** Some come to ship `id`, if none are there and there are any to spare. */
  function call(id) {
    let free = null;
    for (const v of visits) {
      if (v.ship?.id === id) return;
      if (v.ship === null) free ??= v;
    }
    if (!free) return;
    if (id === sim.player.id) free.ship = sim.player;
    else for (const w of sim.wing) if (w.id === id) free.ship = w;
  }

  /** Drone `d`'s thrusters after `dt` seconds, by how it goes past `by` (the ship it tends; none: the sector): swung to push it the way it is being driven, so astern as it sets off and ahead as it brakes. How hard they burn. */
  function drive(d, dt, by) {
    if (dt > 0) {
      const known = d.by === by;
      _eye.copy(d.pos);
      if (by) _eye.sub(by.position);
      _way.copy(_eye).sub(d.was).divideScalar(dt);
      _to.copy(_way).sub(d.speed).divideScalar(dt);
      if (known && !d.fresh) d.push.lerp(_to, 1 - Math.exp(-6 * dt));
      d.fresh = !known; // its speed is not known until a step later
      if (known) d.speed.copy(_way);
      d.was.copy(_eye);
      d.by = by;
      _to.copy(d.push).applyQuaternion(_q.copy(d.q).invert());
      const want = Math.min(FURTHEST, Math.max(-FURTHEST, Math.atan2(_to.y, 2 - _to.z))); // at rest, astern
      d.swung += Math.min(SWING * dt, Math.max(-SWING * dt, want - d.swung));
    }
    return Math.min(1, d.push.length() / HARD);
  }

  /** Light `at` of them, `wide` by `long`, along `_y` and turned to the camera, in `_color`. */
  function light(at, pos, wide, long) {
    lights.setMatrixAt(at, _m.makeBasis(_x.multiplyScalar(wide), _y.multiplyScalar(long), _z.multiplyScalar(wide)).setPosition(pos));
    lights.setColorAt(at, _color);
  }

  function write(i, d, spark, dt, camera, size = SIZE, burst = WELD, by = null) {
    const turn = d.placed ? _q.copy(d.q).invert().multiply(_turn) : _q.identity(), bend = Math.min(0.5, Math.max(-0.5, 1.5 * turn.y * Math.sign(turn.w))); // one thruster against the other as it turns
    if (!d.placed) {
      d.q.copy(_turn);
      d.by = undefined; // where it was is not known
    } else d.q.slerp(_turn, 1 - Math.exp(-5 * dt));
    const burn = drive(d, dt, by), hails = d.lit === HAILS;
    d.arm += (Number(spark > 0 || burn < 0.35) - d.arm) * (1 - Math.exp(-4 * dt));
    const on = hails ? 0.8 : size > 0.01 && d.shy <= 0.05 && d.arm > 0.9 ? spark : 0; // its lamp on you, or its torch at work, once it has reached out
    d.placed = true;
    bodies.setMatrixAt(i, _m.compose(d.pos, d.q, _s.setScalar(size)));
    bodies.setColorAt(i, _color.setScalar(d.lit));
    dronePoise(d.swung + bend, d.swung - bend, d.arm, _poise);
    shape.poise.array.set(_poise, 4 * i);
    _to.fromArray(hails ? LAMP : TORCH).multiplyScalar(size).applyQuaternion(d.q).add(d.pos);
    const a = hails ? 0 : rand(i, Math.floor(on * 91)) * 6.28, s = hails ? 0.9 : on * burst;
    _q.copy(camera.quaternion);
    _z.set(0, 0, 1).applyQuaternion(_q);
    _x.set(Math.cos(a), Math.sin(a), 0).applyQuaternion(_q);
    _y.crossVectors(_z, _x);
    if (hails) _color.setRGB(2.2, 1.6, 0.95);
    else _color.setRGB(1.5 * on, 1.9 * on, 2.6 * on);
    light(i, _to, s, s);
    for (let k = 0; k < 2; k++) {
      const t = _poise[k], long = size * (0.2 + 1.1 * burn) * (0.88 + 0.12 * Math.sin(1.7 * i + 90 * d.pos.x + k)) * (d.shy > 0.9 ? 0 : 1);
      _y.set(0, -Math.sin(t), Math.cos(t)); // the way it blows
      _to.set(k ? -JET.x : JET.x, JET.y, JET.z).addScaledVector(_y, JET.mouth).multiplyScalar(size).applyQuaternion(d.q).add(d.pos);
      _y.applyQuaternion(d.q);
      _to.addScaledVector(_y, long * 0.15); // the middle of it just out of the mouth
      _x.crossVectors(_y, _way.copy(camera.position).sub(_to)).normalize();
      _z.crossVectors(_x, _y);
      _color.setRGB(0.5, 1, 1.7).multiplyScalar(0.25 + 0.6 * burn);
      light(bodies.count + 2 * i + k, _to, size * 0.13, long);
    }
  }

  let far = 0; // the hull lost: how long its drones have been leaving
  return {
    object: bodies,
    drones,
    sync(time, dt, camera) {
      const yours = drawnAt(sim.player) ?? sim.player.flight, you = sim.player.alive ? yours.position : null, crews = sim.wreckCrews;
      let i = 0;
      for (let w = 0; w < wrecks.length; w++) for (let k = 0; k < crew; k++, i++) {
        const d = drones[i], spark = work(d, i, wrecks[w], k, time, 7 + 4 * rand(i, 1)), share = crews && k < COME ? crews.out[w] : 0;
        if (share > 0) {
          const works = comes(d, k, yours, share, time);
          write(i, d, works ? welds(k, time) : 0, dt, camera, SIZE * (1 + (AT_SHIP - 1) * ease(share)), AT_WELD, yours);
          continue;
        }
        d.share = 0;
        minds(d, wrecks[w], you, time, dt);
        write(i, d, spark, dt, camera);
      }
      if (wound) {
        const st = sim.station, m = sim.mission;
        closed = m.won ? 1 : woundClosed(m);
        far = st.alive ? 0 : far + dt;
        for (let k = 0; k < AT_WOUND; k++, i++) {
          const d = drones[i];
          const spark = work(d, i, null, k, time, closed >= 1 ? 9 : 4.5 + 2 * rand(i, 1));
          if (far > 0) d.pos.addScaledVector(_way.set(rand(k, 1) - 0.5, rand(k, 2) - 0.5, rand(k, 4) - 0.5).normalize(), 26 * far + 9 * far * far);
          write(i, d, far > 0 || (closed >= 1 && k % 3) ? 0 : spark, dt, camera, SIZE * Math.max(0, 1 - far / 9));
        }
        for (const v of visits) if (v.near === 0 && !m.mending.includes(v.ship?.id)) v.ship = null;
        for (const id of m.mending) call(id);
        for (const v of visits) {
          const on = v.ship?.alive && m.mending.includes(v.ship.id), at = v.ship && drawnAt(v.ship);
          v.near = Math.min(1, Math.max(0, v.near + (on ? dt / 1.6 : -dt / 1.2)));
          for (let k = 0; k < MENDERS; k++, i++) {
            const d = drones[i], s = ease(v.near);
            if (!at || v.near === 0) { d.placed = false; d.pos.copy(st.flight.position); write(i, d, 0, dt, camera, 0); continue; }
            const still = over(at, v.ship.radius, k, time);
            hullSpot(st, closed, k * 5, 0, _a);
            d.pos.copy(_a.pos).lerp(_eye, s);
            facing(_way.copy(_hull).sub(d.pos), _turn);
            d.lit = LIT;
            write(i, d, still && s > 0.95 ? welds(k, time) : 0, dt, camera, SIZE * AT_SHIP * Math.min(1, v.near * 4), AT_WELD, at);
          }
        }
      }
      for (const mesh of [bodies, lights]) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
      shape.poise.needsUpdate = true;
    },
    /** Off the scene for good: their shapes are kept for the next sector's. */
    dispose() {
      for (const mesh of [bodies, lights]) {
        mesh.removeFromParent();
        mesh.material.dispose();
        mesh.dispose();
      }
    },
  };
}
