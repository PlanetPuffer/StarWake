// The Bloom's sky guards on your base's ground as they are seen: each rolls on its drum, turned by the ground it has covered; opens the drum's three shells into the earth about it to stand and fire; its gun follows
// what it aims at; and lost, its light goes out and it comes apart where it stood. Drawn with the soldiers (bloomarmy.js), as they are.
//
// What it reads of a ship's `guard`: `phase`, 'goes', 'plants' (PLANTS s), 'stands' or 'lifts' (LIFTS s), and `t`, s into that; `aim` { yaw, pitch }, in the world; `fires`, when its next shot is due, or null, and
// `fired`, when its last was (sim.time), and whether that is the `heavy` kind; `stunned`.
import * as THREE from 'three';
import { GUARD_AXLE, GUARD_BORE, GUARD_BORNE, GUARD_CORE, GUARD_DRUM, GUARD_MOUTH, GUARD_SHELL, GUARD_WIDE, SKYGUARD } from '../gen/shipkit/skyguard.js';
import { LOST } from '../sim/bulwark.js';
import { SKYGUARD as RULES } from '../sim/skyguard.js';
import { ENDS, earthMaterial, lumps, sodShape } from './diggers.js';

/** Drawn at once, the dead among them. */
export const MOST = 6;
/** s it takes to plant itself and to lift again; s the light gathers in its bore before a shot. */
export const PLANTS = 1.2, LIFTS = 1, GATHERS = 0.8;
/** How far its shells bite into the ground they open on (units). */
export const BITES = 0.5;
/** Units from the eye past which it is drawn in fewer faces; one drawn so stays so till it is this share nearer. */
export const FAR = 230, KEEPS = 0.87;
const NAMES = Object.keys(SKYGUARD), [DRUM, RIND, CRADLE, HALF, GUN] = ['drum', 'rind 0', 'cradle', 'half 1', 'gun'].map((n) => NAMES.indexOf(n)), SIDES = [1, -1];
const MIDS = [131, 260, 364].map((a) => (a * Math.PI) / 180), LEANS = [1, 0.6, 0.6], OUT = [4.1, 4.5, 4.5]; // round the drum, the middle of each of its shells; open, how high that middle is about the shell's own axis; how far out from the drum's that is: low and wide enough for its gun's breech to come about over them
const BREECH = [6.2, 1.6];                // its gun's breech: how far behind the axle it ends, and out from the bore
const APART = Math.PI / 3;                 // the two smaller, opposite the great one, each turned so far aside
const TREADS = 14, TREAD = 3.6;           // of the ground it has pressed, how many lengths are seen behind it, and units from one to the next
/** Shadows one lays on the ground at most (underlight.js). */
export const LAYS = 2 + TREADS;
// The seams along its gun, dark till the light before a shot runs along them to its mouth: over it a little to its left, and down either side. [degrees round it, how far on it is in as many equal lengths, [units ahead of the axle, out from the bore] from and to].
const SEAMS = [
  [100, [1, [-4.4, 1.92], [-1.7, 2.42]], [2, [2, 2.53], [5.6, 2.19]], [3, [7.3, 2.09], [11.1, 1.9]], [1, [11.2, 2.5], [11.9, 2.5]]],
  [0, [1, [-4.4, 1.94], [-2.3, 2.35]], [2, [2.6, 2.5], [6.4, 2.14]], [3, [7, 2.16], [11.1, 1.96]], [1, [11.2, 2.45], [11.9, 2.45]]],
  [180, [1, [-4.4, 1.96], [-1.9, 2.43]], [2, [1.6, 2.48], [5.4, 2.13]], [3, [6.7, 1.98], [11.1, 1.76]], [1, [11.2, 2.5], [11.9, 2.5]]],
].map(([round, ...parts]) => [(round * Math.PI) / 180, parts.flatMap(([n, a, b]) => Array.from({ length: n }, (_, i) => [i / n, (i + 0.94) / n].map((k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k])))]);
const LENGTHS = SEAMS[0][1].length, STITCHES = SEAMS.length * LENGTHS, UNLIT = new THREE.Color(0.02, 0.05, 0.02);
const HEAPS = 3 * MOST * 2, SODS = 7, CLODS = 6, GRIT = new THREE.Color(0xa29d88), HEART = new THREE.Color(0.75, 2.1, 0.3);
const DROPS = [0.25, 0, 0.08, 0.16, 0.12, 0.1, 0.28, 0, 0.14], FALLS = [0.35, 0.5, 0.45, 0.5, 0.6, 0.75, 0.8, 0.1, 0.62]; // s after it is lost that each of its bodies (NAMES) goes, and s it falls
const FALL = 30;                           // how fast one lost in the air, as it climbed out of its pod, gathers speed down (units/s²): whole, and it comes apart as it strikes
const { clamp, smoothstep, lerp } = THREE.MathUtils, { sin, cos, min, max, abs, PI, exp, hypot, atan2, sqrt } = Math;
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const rand = (i, n) => { const x = sin(i * 127.1 + n * 311.7) * 43758.5453; return x - Math.floor(x); };
/** A blow and how it dies away, `t` s after it. */
const kick = (t) => (t <= 0 ? 0 : t < 0.05 ? t / 0.05 : exp((0.05 - t) / 0.2));

/** How far down on its core it is, 0 to 1, its shells `open`: it drops, and strikes the ground as the last of them does. */
const sinks = (open) => { const k = clamp((open - 0.4) / 0.6, 0, 1); return k * k; };

/** The points of a body furthest out each way: what may touch the ground of it, [x, y, z, x, ...]. */
function corners(geometry) {
  const p = geometry.attributes.position, out = [];
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
    if (!i && !j && !k) continue;
    let best = -Infinity, at = 0;
    for (let n = 0; n < p.count; n++) { const d = p.getX(n) * i + p.getY(n) * j + p.getZ(n) * k; if (d > best) { best = d; at = n; } }
    out.push(p.getX(at), p.getY(at), p.getZ(at));
  }
  return new Float64Array(out);
}

/** Where each length of its seams lies on its gun: a strip from 0 to 1 ahead, as wide as x is long, just over the shell. */
const stitches = () => SEAMS.flatMap(([a, lengths]) => lengths.map(([[z0, r0], [z1, r1]]) => {
  const P = (r, z) => new THREE.Vector3(cos(a) * (r + 0.05), sin(a) * (r + 0.05), -z), from = P(r0, z0), along = P(r1, z1).sub(from), across = new THREE.Vector3(-sin(a), cos(a), 0);
  return new THREE.Matrix4().makeBasis(across, new THREE.Vector3().crossVectors(along, across).normalize(), along).setPosition(from);
}));

/** Those of `sim`'s fight, in `group`; the tools as createBulwarkView has them (bulwarks.js). */
export function createSkyguardView(sim, group, { herd, coat, lies, under, effects, meshOf, high }) {
  const shell = lies(coat(GUARD_SHELL)), near = NAMES.map((n) => herd(`skyguard ${n}`, shell, MOST)), far = NAMES.map((n) => herd(`skyguard far ${n}`, shell, MOST)), all = [...near, ...far];
  const reach = near.map((h) => corners(h.mesh.geometry)), none = new THREE.Matrix4().makeScale(0, 0, 0), ends = Array.from({ length: ENDS }, () => new THREE.Vector4());
  const sods = new THREE.InstancedMesh(sodShape(), earthMaterial(ends, true), HEAPS * SODS), clods = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), earthMaterial(ends, false), HEAPS * CLODS);
  const hearts = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), lies(new THREE.MeshBasicMaterial({ color: HEART })), MOST);
  const seams = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(PI / 2).translate(0, 0, 0.5), lies(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), MOST * STITCHES), sewing = stitches(), tint = new THREE.Color();
  seams.setColorAt(0, UNLIT); seams.name = 'bloom skyguard seams'; seams.instanceMatrix.setUsage(THREE.DynamicDrawUsage); seams.instanceColor.setUsage(THREE.DynamicDrawUsage);
  sods.name = 'bloom skyguard sods'; clods.name = 'bloom skyguard clods'; hearts.name = 'bloom skyguard hearts';
  hearts.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (const mesh of [sods, clods, hearts, seams]) { mesh.frustumCulled = false; for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, none); mesh.count = 1; }
  group.add(...all.map((h) => h.mesh), sods, clods, hearts, seams);
  const turf = lumps(sods, HEAPS * SODS, none), bare = lumps(clods, HEAPS * CLODS, none), seen = new Map(); // (by its ship's id: what the eye has seen of it)
  const m = new THREE.Matrix4(), place = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), slope = new THREE.Quaternion(), v = new THREE.Vector3(), axis = new THREE.Vector3(), s3 = new THREE.Vector3(1, 1, 1);
  let lit = 0, sewn = 0;

  /** How far body `i` at `p`, turned `r`, is over the ground at its lowest. */
  function clears(i, p, r) {
    const c = reach[i]; let low = Infinity;
    for (let j = 0; j < c.length; j += 3) { v.set(c[j], c[j + 1], c[j + 2]).applyQuaternion(r).add(p); low = min(low, v.y - high(v.x, v.z)); }
    return low;
  }
  /** Whether body `i` at `p`, turned `r`, goes through one of the shells that lie at rest: each lies as a vault, part of a cylinder about its own axis. */
  function through(st, i, p, r) {
    const points = near[i].mesh.geometry.attributes.position;
    for (let s = RIND; s < RIND + 3; s++) {
      q2.copy(st.lain[s]).invert();
      for (let j = 0; j < points.count; j++) if (abs(v.fromBufferAttribute(points, j).applyQuaternion(r).add(p).sub(st.rest[s]).applyQuaternion(q2).x) < GUARD_WIDE + 0.1 && hypot(v.y, v.z) < GUARD_DRUM + 0.1) return true;
    }
    return false;
  }
  /** The ground's own lean at (x, z), into `into`. */
  function lay(x, z, into, wide = 3) {
    axis.set(high(x - wide, z) - high(x + wide, z), 2 * wide, high(x, z - wide) - high(x, z + wide)).normalize();
    return into.setFromUnitVectors(Y, axis);
  }
  const first = (ship, yaw) => ({
    x: ship.flight.position.x, z: ship.flight.position.z, yaw, up: 0, rolled: 0, slid: 0, lean: 0, leaning: 0, limp: 0, died: null, hull: ship.dmg.hull, hurt: 0, whole: true, open: 0, side: 1, bit: 0, settled: false, salt: ship.id % 97, struck: -1e9,
    trod: new Float64Array(3 * TREADS), treads: 0, since: TREAD,
    at: NAMES.map(() => new THREE.Vector3()), turn: NAMES.map(() => new THREE.Quaternion()), rest: NAMES.map(() => new THREE.Vector3()), lain: NAMES.map(() => new THREE.Quaternion()), size: NAMES.map(() => 1),
  });

  /** Where its shells stand open in the ground, and lie once it is lost: rind `i`, its great one to `side` (1 ahead), the smaller ones turned `apart` from the other way. */
  function opened(st, i, flat, yaw, off, apart = APART) {
    const s = i === 0 ? st.side : -st.side, w = i === 0 ? 0 : i === 1 ? -apart : apart, o = RIND + i, p = st.rest[o], r = st.lain[o], mid = flat ? PI / 2 : s > 0 ? LEANS[i] : PI - LEANS[i], far = OUT[i] + off;
    lay(st.x, st.z, r).multiply(q.setFromAxisAngle(Y, yaw + w));
    p.set(0, 0, -s * far).applyQuaternion(r); p.x += st.x; p.z += st.z; p.y = high(p.x, p.z) + GUARD_CORE;
    if (flat) lay(p.x, p.z, r).multiply(q.setFromAxisAngle(Y, yaw + w));
    r.multiply(q.setFromAxisAngle(X, mid - MIDS[i]));
    p.y -= clears(o, p, r) + (flat ? 0.15 : BITES);
  }
  /** The earth rind `i` breaks as it bites, left there: sods turned out along its edge, clods thrown clear of it. */
  function breaks(st, i, now) {
    const s = i === 0 ? st.side : -st.side, yaw = st.yaw + (i === 0 ? 0 : i === 1 ? -APART : APART), dx = -s * sin(yaw), dz = -s * cos(yaw), p = st.rest[RIND + i], salt = st.salt + 3.1 * i + 7.7 * ++st.bit, edge = GUARD_DRUM * cos(i === 0 ? 0.54 : 0.4) + 0.1;
    for (let j = 0; j < SODS; j++) {
      const on = (j - (SODS - 1) / 2) * 1.35 + 0.5 * (rand(j, salt) - 0.5), off = edge + 0.35 + 0.5 * rand(j, salt + 1), x = p.x + dx * off + dz * on, z = p.z + dz * off - dx * on, y = high(x, z), big = 0.6 + 0.5 * rand(j, salt + 2);
      turf.lay(now + 0.03 * j * rand(j, salt), x, y + 0.05, z, big, big * 0.8, big, 6.3 * rand(j, salt + 3), 0.45 + 0.5 * rand(j, salt + 4), dx, dz, 0.22, 0, x, y - big, z);
    }
    for (let j = 0; j < CLODS; j++) {
      const on = 8 * (rand(j, salt + 5) - 0.5), off = edge + 1.3 + 2.6 * rand(j, salt + 6), x = p.x + dx * off + dz * on, z = p.z + dz * off - dx * on, big = 0.18 + 0.32 * rand(j, salt + 7), long = 0.4 + 0.3 * rand(j, salt + 8), fx = p.x + dx * edge + dz * on, fz = p.z + dz * edge - dx * on;
      bare.lay(now, x, high(x, z) + 0.1 * big, z, big, big * 0.7, big * 0.9, 6.3 * rand(j, salt), 0.5 * rand(j, salt + 9), dx, dz, long, 4 * long * long, fx, high(fx, fz), fz);
    }
    for (let j = 0; j < 6; j++) { const on = (j - 2.5) * 1.4; effects.pressedOut(v.set(p.x + dx * edge + dz * on, high(p.x, p.z) + 0.3, p.z + dz * edge - dx * on), dx * 2.4, dz * 2.4, 1.3 + 0.7 * rand(j, salt), GRIT); }
  }

  /** Alive: how it goes and stands, into `st.at` and `st.turn`. */
  function lives(st, b, yaw, dt, now) {
    const ship = b.ship, guard = ship.skyguard, phase = guard.phase, t = guard.t, aim = guard.aim, was = st.open, at = meshOf(ship)?.position ?? ship.flight.position;
    st.open = phase === 'plants' ? clamp(t / PLANTS, 0, 1) : phase === 'stands' ? 1 : phase === 'lifts' ? 1 - clamp(t / LIFTS, 0, 1) : 0;
    st.up = b.climbs > 0 ? max(0, at.y - high(at.x, at.z) - RULES.over) : 0;
    const goes = st.open === 0 && was === 0;
    if (goes) { // what it turns is the ground it covers; what of its way is aside is a turn's, not a roll's
      const dx = at.x - st.x, dz = at.z - st.z, on = -(dx * sin(yaw) + dz * cos(yaw)), rise = high(at.x, at.z) - high(st.x, st.z);
      st.rolled += Math.sign(on) * hypot(on, on ? rise : 0) / GUARD_DRUM;
      st.x = at.x; st.z = at.z; st.yaw = yaw; st.since += hypot(dx, dz);
      if (st.up > 0) st.since = 0; else if (st.since >= TREAD) { const i = 3 * (st.treads++ % TREADS); st.trod[i] = at.x; st.trod[i + 1] = at.z; st.trod[i + 2] = yaw; st.since = 0; }
      if (dt > 0) st.slid += (on / dt - st.slid) * min(1, 6 * dt);
    } else if (dt > 0) st.slid *= exp(-6 * dt);
    if (st.open > 0 && (was === 0 || !st.settled)) {
      st.settled = true;
      st.side = cos(MIDS[0] - st.rolled) >= 0 ? 1 : -1;
      for (let i = 0; i < 3; i++) opened(st, i, false, st.yaw, 0);
    }
    if (st.open === 0) st.settled = false;
    // It leans into its speed on a spring, so it rocks once as it stops.
    for (let left = min(dt, 0.1); left > 1e-6; left -= 1 / 120) { const h = min(left, 1 / 120); st.leaning += (60 * (clamp(0.014 * st.slid, -0.13, 0.13) - st.lean) - 7 * st.leaning) * h; st.lean += st.leaning * h; }
    st.limp += ((guard.stunned ? 1 : 0) - st.limp) * min(1, 4 * dt);
    const since = now - (guard.fired ?? -1e9), back = kick(since), rocks = 0.06 * kick(since - 0.07), shoves = 0.07 * kick(since - 0.15), jolts = 0.22 * kick(now - st.struck), drops = sinks(st.open), a = GUARD_WIDE * 0.75;
    // The drum, on the slope it is on; its core on the ground once its shells are out of its way.
    const x = st.x, z = st.z, sy = sin(st.yaw), cy = cos(st.yaw), aside = atan2(high(x + a * cy, z - a * sy) - high(x - a * cy, z + a * sy), 2 * a), steep = (high(x - 2 * sy, z - 2 * cy) - high(x + 2 * sy, z + 2 * cy)) / 4;
    const tall = lerp(GUARD_DRUM, GUARD_CORE, drops) * sqrt(1 + steep * steep) / cos(aside), drum = st.at[DRUM].set(x, high(x, z) + tall, z);
    q2.setFromAxisAngle(Y, st.yaw).multiply(q.setFromAxisAngle(Z, aside));
    st.turn[DRUM].copy(q2).multiply(q.setFromAxisAngle(X, -st.rolled + shoves * cos(aim.yaw - st.yaw)));
    for (let i = 0; i < 3; i++) {
      const o = RIND + i, p = st.at[o], r = st.turn[o], k = clamp(st.open * 1.16 - 0.08 * i, 0, 1), s = k * k * (1.6 - 0.6 * k), before = clamp(was * 1.16 - 0.08 * i, 0, 1);
      if (k === 0) { p.copy(drum); r.copy(st.turn[DRUM]); continue; }
      p.lerpVectors(drum, st.rest[o], s); r.copy(q2).multiply(q.setFromAxisAngle(X, -st.rolled)).slerp(st.lain[o], s);
      if (k < 1) { p.y += 1.3 * sin(PI * k); p.y += max(0, -clears(o, p, r) - BITES * s); }
      else if (before < 1) { breaks(st, i, now); st.struck = now; }
    }
    // The cradle over it, upright, on its light; the gun in that.
    const c = st.at[CRADLE], stands = GUARD_AXLE - lerp(GUARD_DRUM, GUARD_CORE, drops), up = stands - jolts + drops * max(0, GUARD_CORE + 0.6 + BREECH[0] * sin(aim.pitch) + BREECH[1] * cos(aim.pitch) - stands), // (looking up it rises on its light, by what takes its gun's breech clear of the drum)
      lx = -st.lean * sy + rocks * sin(aim.yaw), lz = -st.lean * cy + rocks * cos(aim.yaw), tip = hypot(lx, lz);
    slope.identity(); if (tip > 1e-5) slope.setFromAxisAngle(axis.set(lz / tip, 0, -lx / tip), tip);
    c.set(0, up, 0).applyQuaternion(slope).add(drum);
    const turn = st.turn[CRADLE].copy(slope).multiply(q.setFromAxisAngle(Y, aim.yaw));
    for (let i = 0; i < 2; i++) { st.at[HALF + i].copy(c); st.turn[HALF + i].copy(turn); }
    const top = lerp(GUARD_DRUM, GUARD_CORE, drops) - 0.1, o = HALF + 2;
    st.at[o].set(0, top, 0).applyQuaternion(slope).add(drum); st.turn[o].copy(turn); st.size[o] = up - GUARD_BORNE - top;
    const g = st.turn[GUN].copy(turn).multiply(q.setFromAxisAngle(X, lerp(aim.pitch, -0.22, st.limp)));
    st.at[GUN].set(0, 0, 1.3 * back).applyQuaternion(g).add(c);
  }

  /** Lost: where each of its bodies will lie, from where they are. */
  function falls(st, yaw) {
    const { x, z } = st, ground = high(x, z), sx = -sin(yaw), sz = -cos(yaw);
    st.rest[DRUM].set(x, ground + GUARD_CORE + (st.at[DRUM].y - ground - lerp(GUARD_DRUM, GUARD_CORE, sinks(st.open))), z); st.lain[DRUM].copy(st.turn[DRUM]);
    const rolled = st.open === 0, off = 2 + 3.2 * abs(sin(yaw - st.yaw)); // (clear of the drum, however that lies to them)
    if (rolled) st.side = -1; // its great shell behind it and one to either side, none where its gun comes down
    for (let i = 0; i < 3; i++) if (rolled) opened(st, i, true, yaw, off, 1.45); else opened(st, i, true, st.yaw, 1.2);
    // The gun goes down by its mouth, over the drum, and takes the ring it turned on over with it.
    const drum = st.rest[DRUM], long = GUARD_MOUTH - 0.9; let tip = 0.37;
    for (let i = 0; i < 8; i++) { const on = 5.3 * sin(tip) + long * cos(tip), mouth = high(x + sx * on, z + sz * on) + 2.35 * cos(tip); tip = clamp(tip + (drum.y + 5.3 * cos(tip) - long * sin(tip) - mouth) / 16, -0.2, 0.8); }
    const r = st.lain[CRADLE].setFromAxisAngle(Y, yaw).multiply(q.setFromAxisAngle(X, -tip));
    st.rest[CRADLE].set(0, GUARD_CORE + GUARD_BORNE, 0).applyQuaternion(r).add(drum);
    st.lain[GUN].copy(r); st.rest[GUN].set(0, GUARD_CORE + GUARD_BORNE - 0.3, 0).applyQuaternion(r).add(drum);
    st.rest[GUN].y += max(0, -clears(GUN, st.rest[GUN], r) - 0.1);
    for (let i = 0; i < 2; i++) { // each half ring over outward, onto its boss, or against a shell that lies there: leant no more, and no farther out, than takes it over that
      const k = SIDES[i], o = HALF + i, p = st.rest[o], l = st.lain[o];
      for (let n = 0; n < 64; n++) {
        const out = 10.4 + Math.floor(n / 8);
        lay(p.set(x + k * out * cos(yaw), 0, z - k * out * sin(yaw)).x, p.z, l, 5).multiply(q.setFromAxisAngle(Y, yaw)).multiply(q.setFromAxisAngle(Z, -k * (PI / 2 + 0.08 * (n % 8))));
        p.y = high(p.x, p.z) + 6; p.y -= clears(o, p, l) + 0.15;
        if (!through(st, o, p, l)) break;
      }
    }
  }

  /** The seams of a gun that stands at `gun`, lit from its back end as far as the light has come. */
  function sews(gun, gathers) {
    if (sewn + STITCHES > seams.instanceMatrix.count) return;
    sewing.forEach((on, i) => {
      const l = clamp(gathers * (LENGTHS + 0.5) - (i % LENGTHS), 0, 1);
      seams.setMatrixAt(sewn, place.makeScale(lerp(0.22, 0.5, l), 1, 1).premultiply(on).premultiply(gun));
      seams.setColorAt(sewn++, tint.lerpColors(UNLIT, HEART, l));
    });
  }

  function draw(b, dt, time, eye) {
    const ship = b.ship, guard = ship.skyguard, yaw = b.yaw ?? 0, now = sim.time;
    let st = seen.get(ship.id);
    if (!st) seen.set(ship.id, (st = first(ship, yaw)));
    if (ship.alive || st.died === null) lives(st, b, yaw, ship.alive ? dt : 0, now);
    if (!ship.alive && st.died === null) { st.died = now; falls(st, guard.aim.yaw); effects.sapBurst(v.copy(st.at[CRADLE]).setY(v.y + st.up), 1.5); }
    const t = st.died === null ? 0 : now - st.died, rests = b.lies ?? LOST.lies;
    if (t > rests + LOST.sinks) return;
    const sunk = 7 * smoothstep(t, rests, rests + LOST.sinks), dead = st.died === null ? 0 : min(1, t * 4), up = max(0, st.up - 0.5 * FALL * t * t), apart = t - sqrt((2 * st.up) / FALL), off = eye.distanceTo(st.at[CRADLE]);
    st.whole = off < FAR * (st.whole ? 1 : KEEPS);
    st.hurt = ship.dmg.hull < st.hull ? 1 : max(0, st.hurt - 4 * dt); st.hull = ship.dmg.hull;
    const gathers = st.died === null && guard.fires != null && !guard.stunned ? clamp(1 - (guard.fires - now) / GATHERS, 0, 1) : 0, flicker = lerp(1, 0.12 + 0.9 * rand(Math.floor(now * 13), st.salt), st.limp);
    const bright = (1.05 + 0.08 * sin(time * 1.4 + st.salt) + 0.5 * st.hurt + 0.5 * gathers) * flicker, herds = st.whole ? near : far;
    for (let i = 0; i < NAMES.length; i++) {
      const light = i === HALF + 2;
      if (light && st.died !== null) continue;
      if (st.died === null) m.compose(axis.copy(st.at[i]).setY(axis.y + up), st.turn[i], s3.set(1, st.size[i], 1));
      else {
        const k = clamp((apart - DROPS[i]) / FALLS[i], 0, 1), f = k * k, after = apart - DROPS[i] - FALLS[i];
        v.lerpVectors(st.at[i], st.rest[i], f); q2.slerpQuaternions(st.turn[i], st.lain[i], f); axis.copy(v);
        if (k < 1 && i !== DRUM) axis.y += max(0, -clears(i, axis, q2) - 0.15); else if (after > 0 && after < 0.22) axis.y += (i === DRUM || i === CRADLE ? 0.05 : 0.3) * sin((PI * after) / 0.22);
        axis.y += up - sunk;
        m.compose(axis, q2, s3.set(1, 1, 1));
      }
      if (i === GUN) sews(m, gathers);
      herds[i].put(m, i === GUN ? gathers * 0.9 : 0, dead, light ? bright * 1.2 : bright);
    }
    if (gathers > 0.02 && lit < MOST) { // the light that gathers in its bore, never wider than that
      const wide = GUARD_BORE * (guard.heavy ? 0.94 : 0.6) * sqrt(gathers);
      v.set(0, 0, -lerp(9.7, 11.6, gathers)).applyQuaternion(st.turn[GUN]).add(st.at[GUN]);
      hearts.setMatrixAt(lit++, m.compose(v, st.turn[GUN], s3.set(wide, wide, wide)));
    }
    const shades = (1 - 0.7 * min(1, up / 12)) * (1 - smoothstep(off, 420, 640)) * (1 - smoothstep(t, rests, rests + LOST.sinks));
    if (!under || shades <= 0) return;
    under.put(st.x, st.z, st.yaw, 6.2, 4.6, 0.3 * bright * (1 - dead), 0.85 * shades, 0, st.salt);
    for (let n = min(st.treads, TREADS), k = 1; k <= n; k++) { // the ground its drum has pressed, which stays where it was
      const i = 3 * ((st.treads - k) % TREADS);
      under.put(st.trod[i], st.trod[i + 1], st.trod[i + 2], 5.6, 4.4, 0, 0.42 * shades * (1 - k / (n + 1)), 0, st.salt);
    }
    const g = st.died === null ? st.at[GUN] : st.rest[GUN], turned = guard.aim.yaw;
    under.put(g.x - 4 * sin(turned), g.z - 4 * cos(turned), turned, 4, 10, 0, 0.45 * shades, 0, st.salt);
  }

  return {
    draw,
    begin() { lit = 0; sewn = 0; for (const h of all) h.begin(); },
    end() {
      for (const h of all) h.end();
      if (lit === 0) hearts.setMatrixAt(0, none);
      hearts.count = max(1, lit); hearts.instanceMatrix.needsUpdate = true;
      if (sewn === 0) seams.setMatrixAt(0, none);
      seams.count = max(1, sewn); seams.instanceMatrix.needsUpdate = true; seams.instanceColor.needsUpdate = true;
      turf.draw(sim.time); bare.draw(sim.time);
    },
    dispose() { for (const { mesh } of all) { mesh.geometry.dispose(); mesh.dispose(); } for (const mesh of [sods, clods, hearts, seams]) { mesh.geometry.dispose(); mesh.material.dispose(); mesh.dispose(); } shell.dispose(); },
  };
}
