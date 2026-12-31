// The Bloom's shield walkers on your base's ground (sim/bulwark.js) as they are seen: standing on end in the pod's open jaws, over its lip and let down on their walls; carried on by those (bulwarkwalk.js), the
// body rising and sinking over each step; settling to fire, their lids up, small missiles and flares out of them; and how one is lost: its light goes out, it drops, and its walls fall from it. Drawn with the soldiers (bloomarmy.js), as they are.
import * as THREE from 'three';
import { BULWARK as DRAWN, BULWARK_SHELL, DART, DARTS, HOMES, RACKS, foldAt, gateAt, lidAt } from '../gen/shipkit/bulwark.js';
import { BULWARK, LOST, RACKS_OF } from '../sim/bulwark.js';
import { GAIT, sinks, standing, walkOn } from './bulwarkwalk.js';

/** Drawn at once, the dead among them. No more than two are out at a time, so each is drawn whole from however far. */
export const MOST = 6;
const SIDES = [1, -1], IN_POD = 0.78, AJAR = 0.38, TAIL = 17; // of its size, as it lies folded in its pod; how far its lids stay up over racks that fill; a flare's trail (units)
const HEAVES = 0.95, SINKS = 1.0, BELLY = 3.2; // units: how far it rises and sinks over a step, and sinks as it settles to fire; how high its middle is as it lies dead
const PARTED = 1.3, SPLAYS = 0.24;           // fallen, its fore walls lie so much further forward and its hind ones further back (units), each turned so far that way (radians): none lies across another
const LAUNCHED = 8;                         // of its small missiles in the air at once, each
const FADES = 0.3;                          // s: what is left of a missile's trail, down to the point it hit
const { clamp, smoothstep, lerp } = THREE.MathUtils, { sin, cos, min, max, PI } = Math;
const UP = new THREE.Vector3(0, 1, 0), GRIT = new THREE.Color(0xa29d88), WORN = new THREE.Color(0.7, 0.76, 0.84); // the dust of a wall's landing; its bone, greyer and deeper than a soldier's: so great a side of theirs is washed out by the sun

/**
 * Those of `sim`'s fight, in `group`. `tools`: `{ herd(name, material, count), coat(size), strips(count, how white they burn), lies(material), under (underlight.js), effects, meshOf(ship), high(x, z) }`, bloomarmy.js's own.
 */
export function createBulwarkView(sim, group, { herd, coat, strips, lies, under, effects, meshOf, high }) {
  const shell = lies(coat(BULWARK_SHELL, WORN)), trails = strips(MOST * (RACKS_OF.count + LAUNCHED), 0.2), herds = Object.fromEntries(Object.keys(DRAWN).map((name) => [name, herd(`bulwark ${name}`, shell, name === 'flare' ? MOST * (2 * RACKS_OF.count + DARTS.length + LAUNCHED) : MOST)]));
  const { body, flare: flares } = herds, all = Object.values(herds), gates = SIDES.map((k) => herds[`gate ${k}`]), lids = [0, 1, 2, 3].map((i) => herds[`lid ${i}`]), walls = HOMES.map((_, i) => herds[`wall ${i}`]), seen = new Map(); // (by its ship's id: what the eye has seen of it)
  group.add(...all.map((h) => h.mesh), trails.mesh);
  trails.mesh.name = 'bloom bulwark trails';
  const spent = []; // the missiles that have hit, their trails still dying: [each as the sim left it, at the point, and s left]
  const trodden = []; // where its walls have come down since whoever hears them emptied it (audio/treadear.js)
  const own = new THREE.Matrix4(), m = new THREE.Matrix4(), part = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), p2 = new THREE.Vector3(), s3 = new THREE.Vector3(), axis = new THREE.Vector3();

  /** All of one but its walls, by `own`: `folded` so far, its lids `up`, what is in its racks `full`, `loaded(i)` whether missile `i` is in its cell; `t` s dead. */
  function put(b, { folded = 0, up = 0, full = 1, dead = 0, bright = 1, t = 0 }) {
    body.put(own, 0, dead, bright);
    const falls = smoothstep(t, 0.15, 0.9);
    for (let i = 0; i < 2; i++) { // (dead, the leaves of its gate lean out ahead till they lie on the ground)
      const k = SIDES[i], at = gateAt(k, folded, part);
      if (falls > 0) at.premultiply(m.makeRotationFromEuler(e.set((-0.75 - 0.12 * k) * falls, 0, -0.16 * k * falls))).premultiply(m.makeTranslation(0.8 * k * falls, -1.2 * falls * falls, -2.2 * falls));
      gates[i].put(at.premultiply(own), 0, dead, bright);
    }
    for (let i = 0; i < 4; i++) lids[i].put(lidAt(i, up, part).premultiply(own), 0, dead, bright);
    const now = full * RACKS_OF.count; // (they fill in turn, from the gate back)
    for (let i = 0; i < RACKS.length; i++) { const has = clamp(now - i, 0, 1); if (has > 0.04) flares.put(part.copy(RACKS[i]).premultiply(own).scale(s3.setScalar(has)), 0, dead, bright * (0.7 + 0.5 * has)); }
    for (let i = 0; i < DARTS.length; i++) if (!flying(b, i)) flares.put(part.copy(DARTS[i]).premultiply(own).scale(s3.setScalar(DART)), 0, dead, 1.2 * bright);
  }
  const flying = (b, i) => { if (b?.missiles) for (const f of b.missiles) if (f.i === i) return true; return false; };
  const laid = HOMES.map(() => ({ x: 0, z: 0, yaw: 0 })); // where the walls of the one being drawn stand or lie
  /** Wall `i`: where its step has it, or drawn up on the body by `own` as far as it is `folded`; `t` s dead it falls outward and lies, by where the body was `at`, headed `yaw`. */
  function wall(i, w, folded, dead, bright, t, sunk, at, yaw) {
    if (w && folded < 1) {
      const { k, z: home } = HOMES[i], f = clamp((t - 0.12 * i) / 0.75, 0, 1), falls = f > 0 ? Math.atan2(w.y - high(w.x + 6.5 * k * cos(w.yaw), w.z - 6.5 * k * sin(w.yaw)), 6.5) : 0, over = t > 0 ? (1.5 + falls) * f * f - 0.1 * sin(PI * clamp((t - 0.12 * i - 0.75) / 0.3, 0, 1)) : 0;
      const end = i < 2 ? -1 : 1, on = f * f * (3 - 2 * f), slides = (home + end * PARTED - (w.x - at.x) * sin(yaw) - (w.z - at.z) * cos(yaw)) * on, l = laid[i];
      l.x = w.x + slides * sin(yaw); l.z = w.z + slides * cos(yaw); l.yaw = w.yaw + (THREE.MathUtils.euclideanModulo(yaw - w.yaw + PI, 2 * PI) - PI - k * end * SPLAYS) * on;
      part.compose(v.set(l.x, w.y - 0.12 + max(0, w.up - 11 * t * t) + 0.45 * f - sunk, l.z), q.setFromEuler(e.set(w.pitch + w.tip * (1 - f), l.yaw, -k * over)), s3.setScalar(1));
      if (folded > 0) { m.multiplyMatrices(own, foldAt(i, m)).decompose(p2, q2, axis); part.compose(v.lerp(p2, folded), q.slerp(q2, folded), s3.lerp(axis, folded)); }
    } else part.multiplyMatrices(own, foldAt(i, m));
    walls[i].put(part, 0, dead, bright);
  }
  /** What a wall presses out from under it as it comes down, and leaves there; and it is told of, to be heard. */
  function lands(i, w) {
    const k = HOMES[i].k, s = sin(w.yaw), c = cos(w.yaw);
    trodden.push(new THREE.Vector3(w.x, w.y, w.z));
    for (let j = 0; j < 8; j++) { const a = k * (0.4 + 0.7 * Math.random()), z = (j - 3.5) * 0.7, x1 = k * (2.4 + 1.6 * Math.random()), z1 = (j - 3.5) * 0.7; effects.pressedOut(v.set(w.x + a * c + z * s, w.y + 0.3, w.z - a * s + z * c), x1 * c + z1 * s, -x1 * s + z1 * c, 1.6 + 0.8 * Math.random(), GRIT); }
  }

  function draw(b, dt, time, eye) {
    const { ship } = b;
    let st = seen.get(ship.id);
    if (!st) seen.set(ship.id, (st = { at: ship.flight.position.clone(), died: null, hull: ship.dmg.hull, hurt: 0, pitch: 0, walk: standing(ship.flight.position.x, ship.flight.position.z, b.yaw, high) }));
    const mesh = ship.alive ? meshOf(ship) : null;
    if (mesh) st.at.copy(mesh.position);
    else if (!ship.alive && st.died === null) { st.died = sim.time; effects.sapBurst(st.at, 1.5); }
    const t = st.died === null ? 0 : sim.time - st.died + 1e-3;
    const rests = b.lies ?? LOST.lies;
    if (t > rests + LOST.sinks) return;
    st.hurt = ship.dmg.hull < st.hull ? 1 : max(0, st.hurt - 4 * dt);
    st.hull = ship.dmg.hull;
    const n = ship.id, out = b.climbs > 0 ? 1 - b.climbs / BULWARK.climb : 1, { x, z } = st.at, ground = high(x, z), dead = min(1, t * 3), live = 1 - dead, { walk } = st, dist = st.at.distanceTo(eye), folded = 1 - smoothstep(out, 0.45, 1);
    if (t === 0) {
      walkOn(walk, dt, x, z, b.yaw, high);
      const s = 5 * sin(b.yaw), c = 5 * cos(b.yaw);
      st.pitch += (clamp(0.7 * Math.atan2(high(x - s, z - c) - high(x + s, z + c), 10), -0.3, 0.3) - st.pitch) * min(1, 2.5 * dt); // (it leans as the ground does)
      if (folded === 0 && dist < 400) for (let i = 0; i < 4; i++) if (walk.walls[i].landed) lands(i, walk.walls[i]);
    }
    // It comes down hard onto each two walls as they strike and is raised again as they carry it on, over to the side that is lifted; settles low to fire; dead, it drops on its belly, its stern first.
    const low = sinks(walk.step), on = walk.on * live, settles = b.settles ?? 0, sunk = 7 * smoothstep(t, rests, rests + LOST.sinks);
    const y = max(ground + BELLY, st.at.y + (0.06 * sin(time * 0.9 + n) + HEAVES * (0.45 - low) * on - SINKS * settles) * live - 9 * t * t) - sunk;
    e.set((PI / 2) * (1 - smoothstep(out, 0.25, 0.95)) + (0.02 - 0.07 * low) * on + st.pitch + 0.05 * dead, b.yaw, 0.055 * ((walk.walls[1].up - walk.walls[0].up) / GAIT.lifts) * on + 0.07 * dead * (n % 2 ? 1 : -1));
    own.compose(v.set(x, y, z), q.setFromEuler(e), s3.setScalar(lerp(IN_POD, 1, smoothstep(out, 0.15, 0.7))));
    const ajar = AJAR * smoothstep(b.full, 0, 0.03) * (1 - smoothstep(b.full, 0.85, 1)), bright = 1.1 + 0.1 * sin(time * 1.6 + n) + 0.3 * low * on + 0.5 * st.hurt + 0.4 * b.lids;
    put(b, { folded: 1 - smoothstep(out, 0.35, 0.95), up: max(b.lids * b.lids * (3 - 2 * b.lids), b.full < 1 ? ajar : 0), full: b.full, dead, t, bright });
    for (let i = 0; i < 4; i++) wall(i, walk.walls[i], folded, dead, bright, t, sunk, st.at, b.yaw);
    const far = (1 - smoothstep(dist, 420, 640)) * (1 - folded);
    if (far <= 0) return;
    const shades = far * (1 - smoothstep(t, rests, rests + LOST.sinks));
    under.put(x + 2.4 * sin(b.yaw), z + 2.4 * cos(b.yaw), b.yaw, 9.4, 11.4, 1.25 * bright * live * far, 0.85 * shades, 0.6 * far * live, n);
    const lie = smoothstep(t, 0.3, 1);
    for (let i = 0; i < 4; i++) { const w = walk.walls[i], { x: wx, z: wz, yaw } = folded < 1 ? laid[i] : w, o = 3.6 * HOMES[i].k * lie; under.put(wx + o * cos(yaw), wz - o * sin(yaw), yaw, 2.6 + 0.4 * w.up + 2.6 * lie, 4 + 0.4 * w.up, 0, shades * (0.7 - 0.25 * w.up * live), 0, n); } // (each wall its own, softer as it is lifted, and out under it as it lies fallen)
  }
  /** What of its is in the air: `f`, `big`, a trail `long` and `wide` behind it. */
  function burns(f, big, long, wide, fades) {
    const { position: p, velocity: w } = f.flight;
    flares.put(part.compose(p, q.setFromUnitVectors(UP, v.copy(w).normalize()), s3.setScalar(big * fades)), 0, 0, 1.2);
    trail(f, long, wide, fades);
  }
  function trail(f, long, wide, fades) {
    const { position: p, velocity: w } = f.flight, fast = w.length();
    trails.put(p, axis.copy(w).multiplyScalar(-1 / (fast || 1)), long * min(1, fast / RACKS_OF.up), wide, fades);
  }

  return {
    trodden,
    /** A pod that has opened, one still in it: it lies there on its stern as the jaws fall. `at`, `spun`: how that stands. */
    waits(at, yaw) {
      own.compose(v.copy(at).setY(high(at.x, at.z) + 6.5), q.setFromEuler(e.set(PI / 2, yaw, 0)), s3.setScalar(IN_POD));
      put(null, { folded: 1 });
      for (let i = 0; i < 4; i++) wall(i, null, 1, 0, 1, 0, 0);
    },
    begin() { for (const h of all) h.begin(); trails.begin(); },
    draw(b, dt, time, eye) {
      draw(b, dt, time, eye);
      for (const f of b.flares) burns(f, 1.25 + 0.25 * sin(time * 23 + f.i * 2), TAIL, 2.6, smoothstep(f.left, 0, 0.4));
      const st = seen.get(b.ship.id), was = st?.flew ?? [];
      for (const f of was) if (!b.missiles.includes(f)) spent.push({ f, left: FADES });
      if (st) st.flew = b.missiles ? [...b.missiles] : [];
      if (b.missiles) for (const f of b.missiles) burns(f, 0.9 + 0.12 * sin(time * 27 + f.i * 2), 15, 1.9, 1);
    },
    end(dt) {
      for (let i = spent.length - 1; i >= 0; i--) {
        const s = spent[i];
        if ((s.left -= dt) <= 0) spent.splice(i, 1);
        else trail(s.f, 15, 1.9, s.left / FADES);
      }
      for (const h of all) h.end();
      trails.end();
    },
    dispose() { for (const { mesh } of all) { mesh.geometry.dispose(); mesh.dispose(); } trails.dispose(); shell.dispose(); },
  };
}
