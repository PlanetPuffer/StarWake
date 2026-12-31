// The Bloom's diggers on your base's ground (sim/digger.js) as they are seen: out of the pod in a leap; rolling on the rim, which bears on the ground blade by blade, over into each turn; tipped blades first and
// cut in; and the ground they broke, in a line that stays, with clods beside it that flew, fell and lie. Drawn with the soldiers (bloomarmy.js), as they are.
import * as THREE from 'three';
import { BLADES, DIGGER as DRAWN, DIGGER_SHELL, bladeAt, sod } from '../gen/shipkit/digger.js';
import { DIGGER, DIGGER_TIME, SCARRED } from '../sim/digger.js';
import { LAND, LAND_WIDE } from './base/skin.js';
import { createScars, drawnAs } from './diggerscar.js';
import { onGround } from './sites.js';

/** Drawn at once, the dead among them: two are out at a time at most, so each is drawn whole from however far. */
export const MOST = 6;
const HEAPS = 420, SODS = 4, CLODS = 4, LIT = 16; // heaps of broken ground kept at once, the oldest making way; sods turned out in each; lumps of bare earth in each, the first the bank it is; how many still glow at once
const MOUTH = 6;                             // heaps where it goes in or comes up: about it, and one over it as it is gone
const GROWS = 0.45, FALLS = 30, GLOWS = 2.6; // s a heap takes to rise; units a second a second; s the light in its crack lasts
export const ENDS = 2;                       // how many things under it can light the earth (earthMaterial)
const LUMP = 16;                             // numbers kept of each lump: see lumps()
const IN_POD = 0.8, BITES = 0.14, STEPS = 48; // of its size, folded in its pod; units its rim presses into the ground; how finely that rim is measured
const TUBE = 1.9, OUT = DIGGER.radius - TUBE, CHISEL = 1.2; // units: half as thick as the ring is, the middle of that from its own, and how far its chisels stand out of its side
const CHIPS = 160, CHIPPED = 0.035, PUFFED = 0.09;  // chips of what it drills that lie at once; s from one to the next, and from one puff of its dust to the next
const SPARKS = 96, SPARKED = 0.007, SPRAY = 6;      // sparks in the air at once; s from one to the next, and no more than so many a frame
const PRESSES = 1, IN = 6, ROCKS = 0.05;            // units it works itself deeper into what it drills, over so many s; radians it rocks as its blades catch
const LIES = 40, GONE = 5;                   // s its blades lie where they fell, then sink away over
const LEANS = 0.42;                          // radians at most, into a turn
const SPARK = new THREE.Color(2.4, 1.05, 0.2), TIP = 1.09, EARTH = new THREE.Color(0x876b4b), DUST = new THREE.Color(0x8d7d66), GLOW = new THREE.Color(0.42, 1.1, 0.12); // (TIP: how far round its ring from where a blade starts its chisel stands, in blades; ENDS: how many lines at once are lit from below at their ends, two are out at most)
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
export function sodShape() {
  const at = [], tone = [], turf = [];
  sod((q, light, top) => { for (const i of q.length === 3 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3]) { at.push(...q[i]); tone.push(light, light, light); turf.push(top); } });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3)); g.setAttribute('turf', new THREE.Float32BufferAttribute(turf, 1)); g.computeVertexNormals();
  return g;
}
/** The crack along the top of a heap, 1 its size, the way the line goes: jagged, flat. */
function crackShape() {
  const at = [], n = 7, p = (i, side) => [0.22 * sin(i * 2.7) + side * (0.09 + 0.05 * sin(i * 5)) * sin((PI * i) / n), 0, 5.4 * (i / n - 0.5)];
  for (let i = 0; i < n; i++) at.push(...p(i, -1), ...p(i, 1), ...p(i + 1, 1), ...p(i, -1), ...p(i + 1, 1), ...p(i + 1, -1));
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
}
/** Earth, lit from below by what goes under it (`ends`: where, and how bright), its `turf` in the colours of the ground it was turned out of. */
export function earthMaterial(ends, turf) {
  const material = new THREE.MeshStandardMaterial({ color: EARTH, roughness: 1, flatShading: true, vertexColors: turf });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uEnds = { value: ends }; shader.uniforms.uLand = LAND;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vSpot;${turf ? ' attribute float turf; varying float vTurf;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvSpot = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;${turf ? ' vTurf = turf;' : ''}`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSpot; uniform vec4 uEnds[${ENDS}]; uniform sampler2D uLand;${turf ? ' varying float vTurf;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${turf ? `vec3 land = texture2D(uLand, vSpot.xz / ${LAND_WIDE.toFixed(1)} + 0.5).rgb; diffuseColor.rgb = mix(diffuseColor.rgb, land * land * vColor, vTurf);` : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += 0.12 * diffuseColor.rgb;
        for (int i = 0; i < ${ENDS}; i++) { vec3 d = uEnds[i].xyz - vSpot; totalEmissiveRadiance += uEnds[i].w * vec3(${GLOW.r}, ${GLOW.g}, ${GLOW.b}) * (0.1 + 0.9 * clamp(1.0 - normalize(cross(dFdx(vSpot), dFdy(vSpot))).y, 0.0, 1.0)) / (1.0 + 0.12 * dot(d, d)); }`);
  };
  material.customProgramCacheKey = () => `digger earth ${turf}`;
  return onGround(material);
}
/** `most` lumps of ground in `mesh`, the oldest making way: each heaved up where it lies, or thrown there, once. Only those that move are worked out and sent; a lump at rest costs nothing. */
export function lumps(mesh, most, none) {
  const kept = new Float64Array(most * LUMP), moves = new Int32Array(most), sent = { start: 0, count: 0 }, at = mesh.instanceMatrix, m = new THREE.Matrix4(), q = new THREE.Quaternion(), turn = new THREE.Quaternion(), v = new THREE.Vector3(), size = new THREE.Vector3(), axis = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  let next = 0, moving = 0;
  return {
    /** One at (x, y, z) from `when` on, `long` seconds of it: heaved up from under there, or if `hop` thrown that high from (fx, fy, fz); its top leaning `lean` to (ox, oz), turned `spin`, (sx, sy, sz) big. */
    lay(when, x, y, z, sx, sy, sz, spin, lean, ox, oz, long, hop, fx, fy, fz) {
      const slot = next++ % most;
      LAID[0] = when; LAID[1] = x; LAID[2] = y; LAID[3] = z; LAID[4] = sx; LAID[5] = sy; LAID[6] = sz; LAID[7] = spin; LAID[8] = lean; LAID[9] = ox; LAID[10] = oz; LAID[11] = long; LAID[12] = hop; LAID[13] = fx; LAID[14] = fy; LAID[15] = fz;
      kept.set(LAID, slot * LUMP);
      mesh.setMatrixAt(slot, none);
      let i = 0; while (i < moving && moves[i] !== slot) i++;
      if (i === moving) moves[moving++] = slot;
      mesh.count = min(most, next);
    },
    draw(now) {
      if (moving === 0) return;
      let low = most, top = 0, left = 0;
      for (let i = 0; i < moving; i++) {
        const slot = moves[i], o = slot * LUMP, k = clamp((now - kept[o]) / kept[o + 11], 0, 1), hop = kept[o + 12], f = hop ? k : 1 - (1 - k) ** 3 + 0.12 * sin(PI * k), sy = kept[o + 5];
        low = min(low, slot); top = max(top, slot);
        if (k > 0) {
          v.set(lerp(kept[o + 13], kept[o + 1], f), lerp(kept[o + 14], kept[o + 2], f) + 4 * hop * f * (1 - f), lerp(kept[o + 15], kept[o + 3], f));
          q.setFromAxisAngle(axis.set(kept[o + 10], 0, -kept[o + 9]), kept[o + 8] * (hop ? 1 : f) + (hop ? 9 * (1 - f) : 0)).multiply(turn.setFromAxisAngle(UP, kept[o + 7])); // (thrown, it turns over in the air)
          mesh.setMatrixAt(slot, m.compose(v, q, size.set(kept[o + 4], sy, kept[o + 6])));
        }
        if (k < 1) moves[left++] = slot;
      }
      moving = left;
      // (what was still to send of the last goes with it, if no frame was drawn between)
      const end = max(top + 1, at.updateRanges.length ? (sent.start + sent.count) / 16 : 0); low = min(low, at.updateRanges.length ? sent.start / 16 : low);
      sent.start = low * 16; sent.count = (end - low) * 16;
      if (at.updateRanges.length === 0) at.updateRanges.push(sent);
      at.needsUpdate = true;
    },
  };
}
const LAID = new Float64Array(LUMP);

/** How a blade lies that has come off: its outer face up, `a` the way it points. */
const lain = (a, into, turn) => into.setFromAxisAngle(turn.set(0, 1, 0), a).multiply(LYING), LYING = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 0.5);

/** Those of `sim`'s fight, in `group`. The tools as createBulwarkView has them (bulwarks.js), and `baseAt()`: the base as it is drawn, or null. */
export function createDiggerView(sim, group, { herd, coat, lies, under, effects, meshOf, high, baseAt }) {
  const shell = lies(coat(DIGGER_SHELL)), hubs = herd('digger hub', shell, MOST), blades = herd('digger blade', shell, MOST * BLADES), rim = rimOf(blades.mesh.geometry);
  const ends = Array.from({ length: ENDS }, () => new THREE.Vector4()), sods = new THREE.InstancedMesh(sodShape(), earthMaterial(ends, true), HEAPS * SODS), clods = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), earthMaterial(ends, false), HEAPS * CLODS);
  const cracks = new THREE.InstancedMesh(crackShape(), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), LIT);
  const chips = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), onGround(new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true })), CHIPS), scars = createScars();
  const sparks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.5, 0), onGround(new THREE.MeshBasicMaterial({ color: SPARK })), SPARKS);
  const none = new THREE.Matrix4().makeScale(0, 0, 0), own = new THREE.Matrix4(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), s3 = new THREE.Vector3(), up = new THREE.Vector3(), turnTo = new THREE.Quaternion(), tint = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);
  for (const [mesh, name] of [[sods, 'sods'], [clods, 'clods'], [cracks, 'cracks'], [chips, 'chips'], [sparks, 'sparks']]) { mesh.name = `bloom digger ${name}`; mesh.frustumCulled = false; for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, none); mesh.count = 1; }
  cracks.setColorAt(0, tint.setRGB(0, 0, 0));
  cracks.instanceColor.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < CHIPS; i++) chips.setColorAt(i, tint.setRGB(0, 0, 0));
  group.add(hubs.mesh, blades.mesh, sods, clods, cracks, chips, sparks, scars.splits, scars.lumps);
  const lying = []; // the broken, this frame: drawn after the living, which so always have room
  const seen = new Map(), turf = lumps(sods, HEAPS * SODS, none), bare = lumps(clods, HEAPS * CLODS, none); // by its ship's id: what the eye has seen of it
  const glows = Array.from({ length: LIT }, () => ({ x: 0, y: 0, z: 0, yaw: 0, size: 0, at: -1e9 })); // the last heaps broken, light in their cracks
  const laid = new WeakMap(); // by what the sim has of a scar (digger.js): that scar as drawn
  const flying = Array.from({ length: CHIPS }, () => ({ at: new THREE.Vector3(), vx: 0, vy: 0, vz: 0, born: -1, floor: 0, size: 0, still: true })), shed = Array.from({ length: SPARKS }, () => ({ at: new THREE.Vector3(), vx: 0, vy: 0, vz: 0, dies: -1, long: 1 }));
  let broke = 0, chipped = 0, sparked = 0, puffed = 0, lines = 0, dark = true, shone = 0, seenFrom = null;

  /**
   * Ground broken at (x, z) at `at`, `size` big, along `yaw`: a low bank of earth, sunk, its sods turned up and out to both sides of the crack in it, or `round` the hole it is on the rim of all outward; `low`, with no crack; and clods that flew.
   */
  function heap(x, z, at, size, yaw, salt, round = false, low = round) {
    const s = sin(yaw), c = cos(yaw), y = high(x, z);
    bare.lay(at, x, y - 0.25 * size, z, size * (round ? 1.6 : 2.2), size * (round ? 0.9 : low ? 0.8 : 1.9), size * 3, yaw + (round ? 0 : 0.7 * (rand(1, salt) - 0.5)), round ? 0 : 0.16 * rand(2, salt), sin(salt * 5), cos(salt * 5), GROWS, 0, x, y - 2.2 * size, z);
    for (let i = 0; i < SODS; i++) {
      const out = round || i % 2 ? 1 : -1, big = size * (0.95 + 0.75 * rand(i, salt)), off = size * ((low ? 1.15 : 1.75) + 0.7 * rand(i, salt + 0.3)) * out, on = size * (round ? 1.9 * (i - 1.5) : (i < 2 ? 1.25 : -1.25) + 1.1 * (rand(i, salt + 0.6) - 0.5)), lx = x + off * c + on * s, lz = z - off * s + on * c, ly = high(lx, lz);
      turf.lay(at + 0.12 * rand(i, salt + 0.9), lx, ly + size * (round ? 0.05 : low ? 0 : 0.35) * (1 - 0.5 * rand(i, salt + 0.2)), lz, big, big * (0.75 + 0.3 * rand(i, salt + 0.4)), big * (0.8 + 0.3 * rand(i, salt + 0.5)), 6.3 * rand(i, salt + 0.7), 0.35 + 0.5 * rand(i, salt + 0.8), out * c, -out * s, GROWS, 0, lx, ly - big, lz);
    }
    for (let i = 1; i < CLODS; i++) {
      const out = round || i % 2 ? 1 : -1, off = size * (2.8 + 2.6 * rand(i, salt + 0.5)) * out, on = 4 * size * (rand(i, salt + 0.35) - 0.5), cx = x + off * c + on * s, cz = z - off * s + on * c, big = size * (0.2 + 0.4 * rand(i, salt + 0.75) ** 2), long = 0.5 + 0.4 * rand(i, salt + 0.95);
      bare.lay(at, cx, high(cx, cz) + 0.1 * big, cz, big, big * 0.7, big * 0.85, 6.3 * rand(i, salt), 0.6 * rand(i, salt + 0.15), out * c, -out * s, long, (FALLS * long * long) / 8, x, y, z);
    }
    if (low) return;
    const g = glows[broke++ % LIT];
    g.x = x; g.y = y + 1.6 * size; g.z = z; g.yaw = yaw; g.size = size; g.at = at;
  }
  /** Where it goes in, comes up or is thrown out: heaps in a ring about it, a low one closing over that at the last if there are all of them. */
  function mouth(x, z, at, salt, count) {
    for (let j = 0; j < count; j++) { const mid = j === MOUTH - 1, a = j * 1.257 + salt, r = mid ? 0 : 5.6; heap(x + r * sin(a), z + r * cos(a), at + (mid ? 1.15 : 0.1 + 0.22 * ((j * 2) % 5)), mid ? 1.25 : 0.7 + 0.25 * rand(j, salt), a + PI / 2, salt + 0.13 * j, !mid, true); }
  }
  /** The ground `b` broke, each break laid once, where the sim has it. */
  function breaks(b, st) {
    while (st.laid < b.broken) {
      const i = st.laid++, o = 4 * i, x = b.breaks[o], z = b.breaks[o + 2], at = b.breaks[o + 3], salt = b.ship.id * 7.3 + i, first = i === 0, last = i === b.broken - 1 && (b.phase === 'rises' || b.inside); // (the hole it came up by, however long ago)
      if (!first && !last) heap(x, z, at, 0.95 + 0.3 * rand(i, 2), Math.atan2(x - b.breaks[o - 4], z - b.breaks[o - 2]), salt);
      else mouth(x, z, at, salt, MOUTH);
      if (sim.time - at < 0.3) effects.dustUp(v.set(x, high(x, z) + 0.6, z), sin(salt * 9), cos(salt * 9), 3, 1.6, DUST);
    }
  }
  function drawGround() {
    turf.draw(sim.time); bare.draw(sim.time);
    let lit = 0;
    for (const g of glows) {
      const t = sim.time - g.at, bright = t > 0 && t < GLOWS ? smoothstep(t, 0.15, 0.45) * (1 - smoothstep(t, 0.6, GLOWS)) : 0;
      if (bright > 0) { cracks.setMatrixAt(lit, m.compose(v.set(g.x, g.y, g.z), q.setFromAxisAngle(UP, g.yaw), s3.setScalar(g.size))); cracks.setColorAt(lit++, tint.copy(GLOW).multiplyScalar(0.5 * bright)); }
    }
    for (; lines < ENDS; lines++) ends[lines].w = 0;
    lines = 0;
    if (lit === 0 && cracks.count === 1 && dark) return;
    dark = lit === 0;
    if (dark) cracks.setMatrixAt(0, none);
    cracks.count = max(1, lit);
    cracks.instanceMatrix.needsUpdate = cracks.instanceColor.needsUpdate = true;
  }
  /** What `on` is drawn as: its own meshes. */
  function drawingOf(on) {
    const found = [];
    if (on.stand) { for (const mesh of baseAt?.()?.children ?? []) if (mesh.isMesh && drawnAs(on, mesh)) found.push(mesh); } else meshOf(on).traverse((mesh) => { if (mesh.isMesh && mesh.geometry.attributes.normal && (mesh.geometry.attributes.ink || mesh.userData.paintOf)) found.push(mesh); });
    return found;
  }
  /** The scar `d` of what has been drilled, as drawn: none till its thing is. */
  function scarOf(d) {
    let s = laid.get(d);
    if (!s) {
      const meshes = drawingOf(d.on);
      if (meshes.length) laid.set(d, (s = scars.starts(d.on, meshes, d.x, d.y, d.z, -sin(d.yaw), -cos(d.yaw), seenFrom, d.n, d.worked)));
    }
    return s;
  }
  /** Every scar there is, as deep as it has been worked, whoever made it and whether that one still lives. */
  function deepens() {
    for (const d of sim.baseFight.drilled) {
      const s = d.on.alive && scarOf(d);
      if (s && d.worked > s.worked) scars.works(s, d.worked - s.worked);
    }
  }
  /** What it drills, worked: a scar that deepens and glows while it cuts; sparks in a fan off each blade's chisel along the face; and what it breaks out, that pours down at the foot of it in dust, falls and lies, some thrown back. */
  function drills(b, st, dt, turned) {
    const { x, y, z } = b.ship.flight.position, ax = -sin(b.yaw), az = -cos(b.yaw);
    if (b.face < SCARRED.flat || dt <= 0 || b.ship.stun > 0) return; // (stunned, its blades stand still)
    const scar = b.scar && scarOf(b.scar), spots = scar?.spots;
    if (!spots?.length) return;
    // `u` across, the way (-az, ax), and `w` up: of the ring as it is looked at.
    for (st.spark = min((st.spark ?? 0) + dt, SPRAY * SPARKED); st.spark > SPARKED; st.spark -= SPARKED) {
      const n = sparked++, a = turned + (Math.floor(rand(n, 11) * BLADES) + TIP) * TURN + 0.25 * (rand(n, 12) - 0.5), s = sin(a), c = cos(a);
      let spot = null;
      for (let i = 0; i < spots.length && !spot; i++) if (spots[i].x * s + spots[i].y * c > 0.97 * spots[i].w) spot = spots[i];
      if (!spot) continue; // (nothing before that blade)
      const g = shed[n % SPARKS], go = 9 + 11 * rand(n, 13), out = 1 + 5 * rand(n, 14), back = 0.5 + 4 * rand(n, 15) ** 2, side = c * go + s * out, off = spot.z - 0.15;
      g.at.set(x - az * 4.6 * s + ax * off, y + 4.6 * c, z + ax * 4.6 * s + az * off);
      g.vx = -az * side - ax * back; g.vy = c * out - s * go; g.vz = ax * side - az * back;
      g.long = 0.25 + 0.3 * rand(n, 16); g.dies = sim.time + g.long;
    }
    for (st.chip = (st.chip ?? 0) + dt; st.chip > CHIPPED; st.chip -= CHIPPED) {
      const n = chipped++, c = flying[n % CHIPS], thrown = n % 4 === 0, { x: su, y: sw, z: far, w: long } = spots[Math.floor(rand(n, 1) * spots.length)], k = 1 + 0.3 * rand(n, 2), go = (thrown ? 7 : 3) * rand(n, 3), side = (sw / long) * go, back = thrown ? 4 + 6 * rand(n, 7) : 0.6 + 2.6 * rand(n, 7);
      c.at.set(x - az * su * k + ax * (far - 0.4), y + sw * k, z + ax * su * k + az * (far - 0.4));
      c.vx = -az * side - ax * back; c.vz = ax * side - az * back; c.vy = (thrown ? 3 : 0) + 2 * rand(n, 4) - (su / long) * go; c.born = sim.time; c.size = 0.18 + 0.42 * rand(n, 5) ** 2; c.still = false;
      chips.setColorAt(n % CHIPS, tint.copy(scar.color).multiplyScalar(0.6 + 0.5 * rand(n, 6)));
      const long2 = (c.vy + Math.sqrt(max(0, c.vy ** 2 + 2 * FALLS * (c.at.y - y + DIGGER.radius)))) / FALLS;
      c.floor = high(c.at.x + c.vx * long2, c.at.z + c.vz * long2) + 0.25 * c.size;
    }
    for (st.puff = (st.puff ?? 0) + dt; st.puff > PUFFED; st.puff -= PUFFED) {
      const n = puffed++, su = 8 * (rand(n, 8) - 0.5), px = x - az * su + ax * (1 - 1.5 * rand(n, 9)), pz = z + ax * su + az * (1 - 1.5 * rand(n, 9)), go = 1 + 2 * rand(n, 10);
      effects.pressedOut(v.set(px, high(px, pz) + 0.3 + 0.9 * rand(n, 17), pz), -az * su * 0.5 - ax * go, ax * su * 0.5 - az * go, 0.62, tint.copy(scar.color).multiplyScalar(0.62));
    }
  }
  /** The sparks in the air: each a streak along its own way, that thins as it dies. */
  function drawSparks() {
    let lit = 0;
    for (const g of shed) {
      const left = g.dies - sim.time, t = g.long - left;
      if (left <= 0 || t < 0) continue;
      const vy = g.vy - FALLS * t, fast = Math.hypot(g.vx, vy, g.vz), k = min(1, (2.5 * left) / g.long);
      sparks.setMatrixAt(lit++, m.compose(v.set(g.at.x + g.vx * t, g.at.y + (g.vy - 0.5 * FALLS * t) * t, g.at.z + g.vz * t), q.setFromUnitVectors(UP, up.set(g.vx, vy, g.vz).divideScalar(fast)), s3.set(0.13 * k, min(1.1, 0.06 * fast) * (0.4 + 0.6 * k), 0.13 * k)));
    }
    if (lit === 0 && shone === 0) return;
    if (lit === 0) sparks.setMatrixAt(0, none);
    shone = lit; sparks.count = max(1, lit); sparks.instanceMatrix.needsUpdate = true;
  }
  function drawChips(dt) {
    let moved = false;
    flying.forEach((c, i) => {
      if (c.still) return;
      moved = true;
      const t = sim.time - c.born, y = c.at.y + c.vy * t - 0.5 * FALLS * t * t;
      c.still = t > 0.1 && y <= c.floor;
      chips.setMatrixAt(i, m.compose(v.set(c.at.x + c.vx * t, max(y, c.floor), c.at.z + c.vz * t), q.setFromEuler(e.set(11 * t + i, i, 8 * t)), s3.set(c.size, 0.6 * c.size, 0.8 * c.size)));
    });
    if (moved) { chips.count = min(CHIPS, max(1, chipped)); chips.instanceMatrix.needsUpdate = chips.instanceColor.needsUpdate = true; }
    drawSparks();
    scars.draw(dt);
  }
  /** Broken: its light gone out, its five blades come apart, fall and lie where they fell. */
  function fallen(b, st) {
    st.died ??= (effects.sapBurst(st.at, 0.6), sim.time);
    const t = sim.time - st.died, down = max(0, t - LIES) / GONE;
    if (!st.whole || down >= 1) return;
    const f = clamp(t / 0.95, 0, 1), k = f * f * (3 - 2 * f), arc = 9 * f * (1 - f);
    for (let i = 0; i <= BLADES; i++) {
      const hub = i === BLADES, a = i * TURN + b.yaw + 0.4 * rand(i, b.ship.id), far = hub ? 0 : 4.6 + 1.6 * rand(i, b.ship.id + 2), x = st.at.x + far * sin(a), z = st.at.z + far * cos(a), ground = high(x, z);
      (hub ? m.copy(st.whole) : m.multiplyMatrices(st.whole, bladeAt(i, st.turned, m))).decompose(v, q, s3);
      if (hub) q2.setFromAxisAngle(up.set(1, 0, 0), PI / 2 - 0.3); else lain(a, q2, up);
      v.lerp(up.set(x, ground + (hub ? 0.9 : 1 - OUT) - 3 * down, z), k).y += hub ? 0 : arc;
      (hub ? hubs : blades).put(m.compose(v, q.slerp(q2, k), s3), 0, 1, 0, hub ? 0 : arc);
    }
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
    begin(eye = null) { seenFrom = eye; lying.length = 0; hubs.begin(); blades.begin(); },
    draw(b, dt, time) {
      const { ship, phase, t } = b, n = ship.id;
      let st = seen.get(n);
      if (!st) seen.set(n, (st = { yaw: b.yaw, lean: 0, laid: 0, at: new THREE.Vector3(), whole: null, kept: new THREE.Matrix4(), turned: 0, hull: ship.dmg.hull, hurt: 0, under: false }));
      breaks(b, st);
      if (!ship.alive) { lying.push(b, st); return; }
      if (phase === 'under') {
        if (lines < ENDS) { const { x, z } = ship.flight.position; ends[lines++].set(x, high(x, z) - 1.5, z, 0.5); under?.put(x, z, b.yaw, 7, 8, 0.5, 0, 0, n); }
        st.whole = null; st.yaw = b.yaw; st.under = true; return;
      }
      st.hurt = ship.dmg.hull < st.hull ? 1 : max(0, st.hurt - 4 * dt);
      st.hull = ship.dmg.hull;
      const { x, y, z } = meshOf(ship).position, flies = phase === 'climbs' || phase === 'thrown', rolls = phase === 'rolls' || phase === 'goes';
      if (phase === 'thrown' && st.under) { // (blown out of the ground: the hole it leaves, and what flew with it)
        mouth(x, z, sim.time - 0.1, n + 0.5, MOUTH - 1);
        for (let i = 0; i < 12; i++) { const a = i * 0.524, s = sin(a), c = cos(a); effects.dustUp(v.set(x + 3 * s, high(x, z) + 0.6, z + 3 * c), s, c, 9, 2.2, DUST); }
      }
      st.under = false;
      const by = Math.atan2(sin(b.yaw - st.yaw), cos(b.yaw - st.yaw)), fast = ship.flight.velocity.length();
      st.yaw = b.yaw;
      st.lean += ((rolls && dt > 0 ? clamp((by / dt) * fast * 0.045, -LEANS, LEANS) : 0) - st.lean) * min(1, 6 * dt);
      const climbs = phase === 'climbs' ? (DIGGER_TIME.climbs - t) * DIGGER.speed / DIGGER.radius : 0, turned = b.roll + b.spin - climbs, held = b.roll - 0.35 * b.spin - climbs; // (it comes down turning as fast as it will roll)
      // On its rim it bears on that; over on its side, on its chisels: its middle comes down as it tips.
      const thrown = phase === 'thrown' ? clamp(t / DIGGER_TIME.thrown, 0, 1) : 0, down = phase === 'stands' ? 1 - smoothstep(t, 0.15, 0.85) : 0; // (thrown it goes over and over, and lands on its side; gets up from that; shakes the earth off)
      const shakes = phase === 'stands' ? 0.08 * sin(40 * t) * smoothstep(t, 0.8, 0.9) * (1 - smoothstep(t, 1.1, DIGGER_TIME.stands)) : 0;
      const over = b.tip * (PI / 2) * (1 - thrown) + 2.5 * PI * thrown + down * PI / 2 + st.lean + shakes, c = abs(cos(over)), s = abs(sin(over)), stood = lerp(OUT * c + TUBE + CHISEL * s, rim(turned) - BITES, c ** 8 * (1 - b.face));
      const dips = phase === 'tips' ? 0.35 * sin(PI * clamp((t / DIGGER_TIME.tips - 0.75) / 0.25, 0, 1)) : 0;
      v.set(x - sin(st.lean) * OUT * cos(b.yaw), flies ? y - (DIGGER.radius - stood) * thrown ** 2 : high(x, z) + stood - b.sink - dips, z + sin(st.lean) * OUT * sin(b.yaw));
      own.compose(v, q.setFromEuler(e.set(0, b.yaw, over)).multiply(q2.setFromAxisAngle(UP, (PI / 2) * (1 - b.face))), s3.setScalar(phase === 'climbs' ? lerp(IN_POD, 1, smoothstep(t, 0, 0.5)) : 1));
      const works = phase === 'cuts' || phase === 'rises' || phase === 'drills';
      const bright = 1.05 + 0.1 * sin(time * 2 + n) + 0.45 * st.hurt + (works ? 0.5 + 0.15 * sin(time * 17) : 0.3 * b.tip);
      if (phase === 'drills' && b.scar?.on === b.on) { // (in its groove: ever deeper, and rocking as its blades catch)
        const k = b.face * smoothstep(b.scar.worked, 0, 1), deep = b.face * PRESSES * (1 - (1 - min(1, b.scar.worked / IN)) ** 2) + 0.07 * k * sin(23 * t);
        q.premultiply(q2.setFromAxisAngle(up.set(cos(5.1 * t), sin(5.1 * t), 0), ROCKS * k).premultiply(turnTo.setFromAxisAngle(UP, b.yaw)).multiply(turnTo.invert()));
        v.x -= sin(b.yaw) * deep; v.z -= cos(b.yaw) * deep;
        own.compose(v, q, s3);
      }
      put(turned, held, bright);
      st.whole = b.sink > 3 ? null : st.kept.copy(own); st.turned = turned; st.at.copy(v.setFromMatrixPosition(own));
      if (phase === 'drills') drills(b, st, dt, turned);
      const shade = flies ? 0.35 : 0.85 * (1 - smoothstep(b.sink, 0, 4)), flat = min(1, s + b.face);
      if (shade > 0) under?.put(x, z, b.yaw, lerp(3.4, 6.4, flat), 6, 0.9 * bright * shade, shade, 0, n);
    },
    end(dt) { for (let i = 0; i < lying.length; i += 2) fallen(lying[i], lying[i + 1]); hubs.end(); blades.end(); drawGround(); deepens(); drawChips(dt); },
    dispose() {
      for (const { mesh } of [hubs, blades]) { mesh.geometry.dispose(); mesh.dispose(); }
      for (const mesh of [sods, clods, cracks, chips, sparks]) { mesh.geometry.dispose(); mesh.material.dispose(); mesh.dispose(); }
      scars.dispose();
      shell.dispose();
    },
  };
}
