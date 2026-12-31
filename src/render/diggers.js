// The Bloom's diggers on your base's ground (sim/digger.js) as they are seen: out of the pod in a leap; rolling on the rim, which bears on the ground blade by blade, over into each turn; tipped blades first and
// cut in; and the ground they broke, in a line that stays, with clods beside it that flew, fell and lie. Drawn with the soldiers (bloomarmy.js), as they are.
import * as THREE from 'three';
import { BLADES, DIGGER as DRAWN, DIGGER_SHELL, bladeAt, brokenGround } from '../gen/shipkit/digger.js';
import { DIGGER, DIGGER_TIME } from '../sim/digger.js';
import { onGround } from './sites.js';

/** Drawn at once, the dead among them: two are out at a time at most, so each is drawn whole from however far. */
export const MOST = 6;
const HEAPS = 420, CLODS = 4, LIT = 16;       // heaps of broken ground kept at once, the oldest making way; clods thrown out by each; how many still glow at once
const MOUTH = 6;                             // heaps where it goes in or comes up: about it, and one over it as it is gone
const GROWS = 0.4, FALLS = 30, GLOWS = 1.5;  // s a heap takes to rise; units a second a second; s the light in its cracks lasts
const IN_POD = 0.8, BITES = 0.14, STEPS = 48; // of its size, folded in its pod; units its rim presses into the ground; how finely that rim is measured
const TUBE = 1.9, OUT = DIGGER.radius - TUBE, CHISEL = 1.2; // units: half as thick as the ring is, the middle of that from its own, and how far its chisels stand out of its side
const LEANS = 0.42;                          // radians at most, into a turn
const EARTH = new THREE.Color(0x74634d), DUST = new THREE.Color(0x8d7d66), GLOW = new THREE.Color(0.42, 1.1, 0.12);
const { clamp, smoothstep, lerp } = THREE.MathUtils, { sin, cos, abs, min, max, PI } = Math, TURN = (2 * PI) / BLADES;
const rand = (i, n) => { const x = sin(i * 127.1 + n * 311.7) * 43758.5453; return x - Math.floor(x); };

/** How far down the ring reaches under its middle, stood on its rim, by how far it has turned: its blades stand out more at their leading ends. */
function rimOf(geometry) {
  const p = geometry.attributes.position, far = new Float32Array(STEPS).fill(0);
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getX(i), p.getY(i)), a = Math.atan2(p.getX(i), p.getY(i)); // (from the top, the way it turns)
    if (r < 4) continue;
    for (let s = 0; s < STEPS; s++) for (let b = 0; b < BLADES; b++) far[s] = max(far[s], -r * cos(a + (s / STEPS + b) * TURN));
  }
  return (turned) => { const at = THREE.MathUtils.euclideanModulo(turned / TURN, 1) * STEPS, i = Math.floor(at) % STEPS; return lerp(far[i], far[(i + 1) % STEPS], at - Math.floor(at)); };
}
function heapShape() {
  const at = [], tone = [];
  brokenGround((q, light) => { for (const i of [0, 1, 2, 0, 2, 3]) { at.push(...q[i]); tone.push(light, light, light); } });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3)); g.computeVertexNormals();
  return g;
}
/** Cracks that run out from where it gave, flat. */
function crackShape() {
  const at = [];
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.25 * sin(i * 4), r = 2.5 + 0.7 * sin(i * 9), w = 0.22; at.push(w * cos(a), 0, -w * sin(a), r * sin(a), 0, r * cos(a), -w * cos(a), 0, w * sin(a)); }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
}

/** Those of `sim`'s fight, in `group`. The tools as createBulwarkView has them (bulwarks.js). */
export function createDiggerView(sim, group, { herd, coat, lies, under, effects, meshOf, high }) {
  const shell = lies(coat(DIGGER_SHELL)), hubs = herd('digger hub', shell, MOST), blades = herd('digger blade', shell, MOST * BLADES), rim = rimOf(blades.mesh.geometry);
  const ground = onGround(new THREE.MeshStandardMaterial({ color: EARTH, roughness: 1, flatShading: true, vertexColors: true })), clay = onGround(new THREE.MeshStandardMaterial({ color: EARTH, roughness: 1, flatShading: true }));
  const heaps = new THREE.InstancedMesh(heapShape(), ground, HEAPS), clods = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), clay, HEAPS * CLODS);
  const cracks = new THREE.InstancedMesh(crackShape(), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), LIT);
  const none = new THREE.Matrix4().makeScale(0, 0, 0), own = new THREE.Matrix4(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), s3 = new THREE.Vector3(), up = new THREE.Vector3(), tint = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);
  for (const [mesh, name] of [[heaps, 'heaps'], [clods, 'clods'], [cracks, 'cracks']]) { mesh.name = `bloom digger ${name}`; mesh.frustumCulled = false; for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, none); mesh.count = 1; }
  cracks.setColorAt(0, tint.setRGB(0, 0, 0)); cracks.instanceColor.setUsage(THREE.DynamicDrawUsage);
  group.add(hubs.mesh, blades.mesh, heaps, clods, cracks);
  const seen = new Map(), broken = []; // by its ship's id: what the eye has seen of it; each heap: { x, z, y, at (s), size, salt, slot, still }
  let next = 0, glowing = 0;

  function heap(x, z, at, size, salt) {
    const slot = next++ % HEAPS, h = { x, z, y: high(x, z), at, size, salt, slot, still: false }, d = 2 * size;
    h.q = new THREE.Quaternion().setFromUnitVectors(UP, up.set(high(x - d, z) - high(x + d, z), 2 * d, high(x, z - d) - high(x, z + d)).normalize()).multiply(q.setFromAxisAngle(UP, 6.3 * rand(salt, 3)));
    h.clods = Array.from({ length: CLODS }, (_, i) => { const a = 6.3 * rand(i, salt), r = size * (2.6 + 3.4 * rand(i, salt + 0.5)), cx = x + r * sin(a), cz = z + r * cos(a), big = size * (0.22 + 0.34 * rand(i, salt + 0.7) ** 2); return { x: cx, z: cz, y: high(cx, cz) + 0.2 * big, big, long: 0.55 + 0.45 * rand(i, salt + 0.9) }; });
    broken[slot] = h;
  }
  /** The ground `b` broke, each break laid once, where the sim has it. */
  function breaks(b, st) {
    while (st.laid < b.broken) {
      const i = st.laid++, [x, , z, at] = b.breaks.subarray(4 * i, 4 * i + 4), salt = b.ship.id * 7.3 + i, mouth = i === 0 || (i === b.broken - 1 && b.phase === 'rises');
      if (!mouth) heap(x, z, at, 0.92 + 0.3 * rand(i, 2), salt);
      else for (let j = 0; j < MOUTH; j++) { const c = j === MOUTH - 1, a = j * 1.257 + salt, r = c ? 0 : 5.2; heap(x + r * sin(a), z + r * cos(a), at + (c ? 1.15 : 0.1 + 0.22 * ((j * 2) % 5)), c ? 1.25 : 1.05 + 0.25 * rand(j, salt), salt + 0.13 * j); }
      if (sim.time - at < 0.3) effects.dustUp(v.set(x, high(x, z) + 0.6, z), sin(salt * 9), cos(salt * 9), 3, 1.6, DUST);
    }
  }
  function drawGround() {
    let moved = false;
    glowing = 0;
    for (const h of broken) {
      if (!h) continue;
      const t = sim.time - h.at, lit = t > 0 ? smoothstep(t, 0, 0.15) * (1 - smoothstep(t, 0.4, GLOWS)) : 0;
      if (lit > 0 && glowing < LIT) { cracks.setMatrixAt(glowing, m.compose(v.set(h.x, h.y + 0.45 * h.size, h.z), h.q, s3.setScalar(h.size * 1.15))); cracks.setColorAt(glowing++, tint.copy(GLOW).multiplyScalar(lit)); }
      if (h.still) continue;
      moved = true;
      const k = clamp(t / GROWS, 0, 1), rise = 1 - (1 - k) ** 3 + 0.12 * sin(PI * k);
      heaps.setMatrixAt(h.slot, k > 0 ? m.compose(v.set(h.x, h.y - 0.9 * h.size * (1 - rise), h.z), h.q, s3.set(h.size * (0.75 + 0.25 * rise), h.size * rise, h.size * (0.75 + 0.25 * rise))) : none);
      h.still = t > 1.2;
      h.clods.forEach((c, i) => {
        const f = clamp(t / c.long, 0, 1);
        e.set(9 * (1 - f) + i, 2.1 * i, 7 * (1 - f)); // (it turns over in the air, and lies still)
        clods.setMatrixAt(h.slot * CLODS + i, f > 0 ? m.compose(v.set(lerp(h.x, c.x, f), lerp(h.y, c.y, f) + 0.5 * FALLS * c.long * c.long * f * (1 - f), lerp(h.z, c.z, f)), q.setFromEuler(e), s3.set(c.big, c.big * 0.7, c.big * 0.85)) : none);
      });
    }
    if (moved) { heaps.count = min(HEAPS, next); clods.count = heaps.count * CLODS; heaps.instanceMatrix.needsUpdate = clods.instanceMatrix.needsUpdate = true; }
    if (glowing === 0) cracks.setMatrixAt(0, none);
    cracks.count = max(1, glowing);
    cracks.instanceMatrix.needsUpdate = cracks.instanceColor.needsUpdate = true;
  }
  function put(turned, held, bright) {
    hubs.put(m.multiplyMatrices(own, bladeAt(0, held, m)), 0, 0, bright);
    for (let i = 0; i < BLADES; i++) blades.put(m.multiplyMatrices(own, bladeAt(i, turned, m)), 0, 0, bright);
  }

  return {
    /** A pod that has opened, one still in it: on its rim among the jaws. */
    waits(at, yaw) {
      const turned = -(DIGGER_TIME.climbs * DIGGER.speed) / DIGGER.radius;
      own.compose(v.copy(at).setY(high(at.x, at.z) + 6), q.setFromEuler(e.set(0, yaw, 0)).multiply(q2.setFromAxisAngle(UP, PI / 2)), s3.setScalar(IN_POD));
      put(turned, turned, 1);
    },
    begin() { hubs.begin(); blades.begin(); },
    draw(b, dt, time) {
      const { ship, phase, t } = b, n = ship.id;
      let st = seen.get(n);
      if (!st) seen.set(n, (st = { yaw: b.yaw, lean: 0, laid: 0, hull: ship.dmg.hull, hurt: 0 }));
      breaks(b, st);
      if (!ship.alive || phase === 'under') { st.yaw = b.yaw; return; }
      st.hurt = ship.dmg.hull < st.hull ? 1 : max(0, st.hurt - 4 * dt);
      st.hull = ship.dmg.hull;
      const { x, y, z } = meshOf(ship).position, flies = phase === 'climbs' || phase === 'thrown', rolls = phase === 'rolls' || phase === 'goes';
      const by = Math.atan2(sin(b.yaw - st.yaw), cos(b.yaw - st.yaw)), fast = ship.flight.velocity.length();
      st.yaw = b.yaw;
      st.lean += ((rolls && dt > 0 ? clamp((by / dt) * fast * 0.045, -LEANS, LEANS) : 0) - st.lean) * min(1, 6 * dt);
      const climbs = phase === 'climbs' ? (DIGGER_TIME.climbs - t) * DIGGER.speed / DIGGER.radius : 0, turned = b.roll + b.spin - climbs, held = b.roll - 0.35 * b.spin - climbs; // (it comes down turning as fast as it will roll)
      // On its rim it bears on that; over on its side, on its chisels: its middle comes down as it tips.
      const over = b.tip * PI / 2 + st.lean, c = abs(cos(over)), s = abs(sin(over)), stood = lerp(OUT * c + TUBE + CHISEL * s, rim(turned) - BITES, c ** 8 * (1 - b.face));
      const dips = phase === 'tips' ? 0.35 * sin(PI * clamp((t / DIGGER_TIME.tips - 0.75) / 0.25, 0, 1)) : 0;
      v.set(x - sin(st.lean) * OUT * cos(b.yaw), flies ? y : high(x, z) + stood - b.sink - dips, z + sin(st.lean) * OUT * sin(b.yaw));
      own.compose(v, q.setFromEuler(e.set(0, b.yaw, over)).multiply(q2.setFromAxisAngle(UP, (PI / 2) * (1 - b.face))), s3.setScalar(phase === 'climbs' ? lerp(IN_POD, 1, smoothstep(t, 0, 0.5)) : 1));
      const works = phase === 'cuts' || phase === 'rises' || phase === 'drills';
      const bright = 1.05 + 0.1 * sin(time * 2 + n) + 0.45 * st.hurt + (works ? 0.5 + 0.15 * sin(time * 17) : 0.3 * b.tip);
      put(turned, held, bright);
      const shade = flies ? 0.35 : 0.85 * (1 - smoothstep(b.sink, 0, 4)), flat = min(1, s + b.face);
      if (shade > 0) under?.put(x, z, b.yaw, lerp(3.4, 6.4, flat), 6, 0.9 * bright * shade, shade, 0, n);
    },
    end() { hubs.end(); blades.end(); drawGround(); },
    dispose() {
      for (const { mesh } of [hubs, blades]) { mesh.geometry.dispose(); mesh.dispose(); }
      for (const mesh of [heaps, clods, cracks]) { mesh.geometry.dispose(); mesh.material.dispose(); mesh.dispose(); }
      shell.dispose();
    },
  };
}
