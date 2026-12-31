// The Bloom's shield walkers on your base's ground (sim/bulwark.js) as they are seen: standing on end in the pod's open jaws, over its lip and open; hung low behind the gate; leaning, and what
// they lean on giving under it; their lids and the flares that go up; and how one is lost: its light goes out, it drops, and its plates fall from it. Drawn with the soldiers (bloomarmy.js), as they are.
import * as THREE from 'three';
import { BULWARK_SHELL, RACKS, gateAt, lidAt, sideAt } from '../gen/shipkit/bulwark.js';
import { BULWARK, LEANS, LOST, RACKS_OF } from '../sim/bulwark.js';

/** Seen from farther than this one is drawn in a few faces: by then it is a few pixels high, and there is nothing to see change; one that is stays so till it is `keeps` nearer. */
export const BULWARK_SEEN = Object.freeze({ near: 520, keeps: 0.9 });
const MOST = 6, SIDES = [1, -1]; // drawn at once, the dead among them
const IN_POD = 0.78, AJAR = 0.38, TAIL = 17; // of its size, as it lies folded in its pod; how far its lids stay up over racks that fill; a flare's trail (units)
const HEAVES = { from: 0.6, back: 6, in: 1.2, dips: 0.24, rears: 0.2, sinks: 0.9 }; // how it pushes: so far into the time of one heave it has drawn back (the rest is the shove); how far back and, at a wall, in (units); how far its gate dips as it shoves and lifts as it draws back (radians), and how far it sinks
const TILTS = { whole: 0.2, worn: 0.6, holds: 0.4 };   // how far a gun is pushed over at the end of a shove (radians), whole and as it is about to give; how much of that it keeps between two
const { clamp, smoothstep, lerp } = THREE.MathUtils, { sin, min, max, PI } = Math;
const UP = new THREE.Vector3(0, 1, 0), GRIT = new THREE.Color(0x9a9488);

/**
 * Those of `sim`'s fight, in `group`. `tools`: `{ herd(name, material, count), coat(size), strips(count, how white they burn), lies(material), effects, meshOf(ship), high(x, z) }`, bloomarmy.js's own.
 */
export function createBulwarkView(sim, group, { herd, coat, strips, lies, effects, meshOf, high }) {
  const shell = lies(coat(BULWARK_SHELL)), of = (name, count = MOST) => herd(`bulwark ${name}`, shell, count), trails = strips(MOST * RACKS_OF.count, 0.2);
  const body = of('body'), far = of('far'), flares = of('flare', 2 * MOST * RACKS_OF.count), gates = SIDES.map((k) => of(`gate ${k}`)), sides = SIDES.map((k) => of(`side ${k}`)), lids = SIDES.map((k) => of(`lid ${k}`));
  const herds = [body, far, flares, ...gates, ...sides, ...lids], seen = new Map(); // (by its ship's id: what the eye has seen of it)
  group.add(...herds.map((h) => h.mesh), trails.mesh);
  const own = new THREE.Matrix4(), m = new THREE.Matrix4(), part = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), s3 = new THREE.Vector3(), axis = new THREE.Vector3(), foot = new THREE.Vector3();

  /** One of them stands by `own`, `folded` so far, its lids `up`, what is in its racks `full`; `t` s dead. */
  function put(st, whole, { folded = 0, up = 0, full = 1, dead = 0, bright = 1, t = 0 }) {
    if (!whole) return void far.put(own, 0, dead, bright);
    body.put(own, 0, dead, bright);
    const falls = smoothstep(t, 0.15, 0.9);
    SIDES.forEach((k, i) => {
      // Dead, the leaves of its gate lean out ahead and its shields to their sides, till they lie on the ground.
      const fell = (at, turn, x, z) => (falls > 0 ? at.premultiply(m.makeRotationFromEuler(e.set(turn[0] * falls, 0, turn[1] * falls))).premultiply(m.makeTranslation(x * falls, -1.6 * falls * falls, z * falls)) : at);
      gates[i].put(part.copy(fell(gateAt(k, folded, part), [-0.75 - 0.12 * k, -0.16 * k], 0.8 * k, -2.2)).premultiply(own), 0, dead, bright);
      sides[i].put(part.copy(fell(sideAt(k, folded, part), [0.06, -0.6 * k], 2.4 * k, 0.6)).premultiply(own), 0, dead, bright);
      lids[i].put(lidAt(k, up, part).premultiply(own), 0, dead, bright);
    });
    const now = full * RACKS_OF.count; // (they fill in turn, from the gate back)
    RACKS.forEach((at, i) => { const has = clamp(now - i, 0, 1); if (has > 0.04) flares.put(part.copy(at).premultiply(own).scale(s3.setScalar(has)), 0, dead, bright * (0.7 + 0.5 * has)); });
  }

  /** How far the near face of `mesh`, a gun, is from its middle toward one that comes at it along `a`, where the gate meets it: found once, as it sets its slabs on it. */
  function faceOf(mesh, a, ground) {
    let face = 0;
    mesh.updateWorldMatrix(true, true);
    mesh.traverse((o) => {
      const at = o.visible && o.isMesh && o.geometry.attributes.position;
      if (!at || o.material.transparent) return;
      for (let i = 0; i < at.count; i += 3) { // (one corner of each face will do)
        v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld);
        if (v.y > ground + 3 && v.y < ground + 9) { v.sub(mesh.position); if (Math.abs(v.x * a.z - v.z * a.x) < 5) face = max(face, -(v.x * a.x + v.z * a.z)); }
      }
    });
    return face;
  }
  /** How hard it is on what it leans on, 0 (drawn back) to 1 (its whole weight, as the blow lands): slowly back, and in. */
  function shoveOf(b, st, dt) {
    if (b.lean < 1) return st.shove + clamp(b.lean * b.lean - st.shove, -1.6 * dt, 1.6 * dt); // (let go of midway, it comes on from there)
    const k = clamp(1 - b.wait / LEANS.every, 0, 1);
    return k < HEAVES.from ? 1 - smoothstep(k, 0.06, HEAVES.from) : ((k - HEAVES.from) / (1 - HEAVES.from)) ** 2;
  }
  /** What it leans on is pushed over from its foot, away from it: a gun; and as each shove lands dust and sparks come off where they meet, a wall's too. */
  function gives(b, st, shove, dt) {
    st.gone += clamp(st.over - st.gone, -1.2 * dt, 1.2 * dt); // (it follows the gun over, and draws back as that breaks)
    const leans = b.ship.alive && b.leans?.alive ? b.leans : null;
    if (leans && leans !== st.on && (!st.on || st.push < 0.05)) {
      st.on = leans;
      const at = leans.stand ? null : meshOf(leans);
      axis.set(-sin(b.yaw), 0, -Math.cos(b.yaw));
      st.in = at?.isObject3D ? clamp((at.position.x - st.at.x) * axis.x + (at.position.z - st.at.z) * axis.z - BULWARK.nose - faceOf(at, axis, high(at.position.x, at.position.z)), -4, 5) : HEAVES.in;
    }
    st.push += clamp((leans && leans === st.on ? 1 : 0) - st.push, -1.6 * dt, 1.6 * dt); // (let go of, it stands up again)
    const { on } = st, mesh = on?.alive ? meshOf(on) : null;
    if (!on?.alive || st.push <= 0) { st.on = null; st.over = 0; return; }
    const p = st.at, a = axis.set(-sin(b.yaw), 0, -Math.cos(b.yaw)), worn = 1 - on.dmg.hull / on.dmg.hullMax, push = st.push * (leans === on ? (st.held = lerp(TILTS.holds, 1, shove)) : st.held);
    st.over = mesh && !on.stand ? push * lerp(TILTS.whole, TILTS.worn, worn) : 0;
    if (st.over > 0) {
      foot.copy(mesh.position).setY(high(mesh.position.x, mesh.position.z));
      q.setFromAxisAngle(v.set(a.z, 0, -a.x), st.over);
      mesh.position.sub(foot).applyQuaternion(q).add(foot);
      mesh.quaternion.premultiply(q);
    }
    const lands = leans && b.lean === 1 && b.wait > st.wait + 0.5; // (a blow: the next is a whole heave off)
    st.wait = leans && b.lean === 1 ? b.wait : 0;
    if (!lands) return;
    for (let i = 0; i < 5; i++) {
      const side = 2.4 * (i - 2) + Math.random() - 0.5, at = v.copy(p).addScaledVector(a, BULWARK.nose + st.in);
      at.x += a.z * side; at.z -= a.x * side; at.y += 3.6 * Math.random() - 1;
      if (i % 2) effects.sparks(at, false);
      else effects.dustUp(at.setY(at.y - 3), a.z * Math.sign(side), -a.x * Math.sign(side), 7, 1.7, GRIT);
    }
  }

  function draw(b, dt, time, eye) {
    const { ship } = b;
    let st = seen.get(ship.id);
    if (!st) seen.set(ship.id, (st = { at: ship.flight.position.clone(), died: null, whole: true, wait: 0, in: HEAVES.in, over: 0, gone: 0, held: 0, shove: 0, on: null, push: 0, hull: ship.dmg.hull, hurt: 0 }));
    const mesh = ship.alive ? meshOf(ship) : null;
    if (mesh) st.at.copy(mesh.position);
    else if (!ship.alive && st.died === null) { st.died = sim.time; effects.sapBurst(st.at, 1.5); }
    const t = st.died === null ? 0 : sim.time - st.died + 1e-3;
    const lies = b.lies ?? LOST.lies;
    if (t > lies + LOST.sinks) return;
    const dist = st.at.distanceTo(eye);
    st.whole = dist < BULWARK_SEEN.near * (st.whole ? 1 : BULWARK_SEEN.keeps);
    st.hurt = ship.dmg.hull < st.hull ? 1 : max(0, st.hurt - 4 * dt);
    st.hull = ship.dmg.hull;
    const n = ship.id, out = b.climbs > 0 ? 1 - b.climbs / BULWARK.climb : 1, ground = high(st.at.x, st.at.z), dead = min(1, t * 3), live = 1 - dead;
    // It hangs, and sways a little; it leans its weight on what is before it; dead, it drops on its belly, its stern first.
    const shove = (st.shove = shoveOf(b, st, dt)), lean = b.lean * lerp(-HEAVES.rears, HEAVES.dips, shove), ahead = b.lean * (st.in + 5 * st.gone - HEAVES.back * (1 - shove)) * (1 - smoothstep(t, 0, 0.9)), y = max(ground + 2.35, st.at.y + (0.16 * sin(time * 0.9 + n) - HEAVES.sinks * b.lean * shove) * live - 9 * t * t) - 7 * smoothstep(t, lies, lies + LOST.sinks);
    e.set((PI / 2) * (1 - smoothstep(out, 0.25, 0.95)) + (0.02 * sin(time * 0.7 + n * 2) - lean) * live + 0.05 * dead, b.yaw, 0.02 * sin(time * 0.6 + n) * live + 0.07 * dead * (n % 2 ? 1 : -1));
    const size = lerp(IN_POD, 1, smoothstep(out, 0.15, 0.7));
    own.compose(v.set(st.at.x - sin(b.yaw) * ahead, y, st.at.z - Math.cos(b.yaw) * ahead), q.setFromEuler(e), s3.setScalar(size));
    const ajar = AJAR * smoothstep(b.full, 0, 0.03) * (1 - smoothstep(b.full, 0.85, 1));
    put(st, st.whole, { folded: 1 - smoothstep(out, 0.35, 0.95), up: max(b.lids * b.lids * (3 - 2 * b.lids), b.full < 1 ? ajar : 0), full: b.full, dead, t, bright: 1 + 0.12 * sin(time * 1.6 + n) + 0.5 * st.hurt + 0.4 * b.lids });
    gives(b, st, shove, dt);
  }
  function burns(b, time) {
    for (const f of b.flares) {
      const { position: p, velocity: w } = f.flight, big = 1.25 + 0.25 * sin(time * 23 + f.i * 2), fades = smoothstep(f.left, 0, 0.4);
      flares.put(part.compose(p, q.setFromUnitVectors(UP, v.copy(w).normalize()), s3.setScalar(big * fades)), 0, 0, 1.1);
      const long = w.length();
      trails.put(p, axis.copy(w).multiplyScalar(-1 / (long || 1)), TAIL * min(1, long / RACKS_OF.up), 2.6, fades);
    }
  }

  return {
    /** A pod that has opened, one still in it: it lies there on its stern as the jaws fall. `at`, `spun`: how that stands. */
    waits(at, yaw) {
      own.compose(v.copy(at).setY(high(at.x, at.z) + 6.5), q.setFromEuler(e.set(PI / 2, yaw, 0)), s3.setScalar(IN_POD));
      put(null, true, { folded: 1 });
    },
    begin() { for (const h of herds) h.begin(); trails.begin(); },
    draw(b, dt, time, eye) { draw(b, dt, time, eye); burns(b, time); },
    end() { for (const h of herds) h.end(); trails.end(); },
    dispose() { for (const { mesh } of herds) { mesh.geometry.dispose(); mesh.dispose(); } trails.dispose(); shell.dispose(); },
  };
}
