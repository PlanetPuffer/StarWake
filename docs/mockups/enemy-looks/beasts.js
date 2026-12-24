// Group 3's animals, redrawn as the good ones are (src/render/creature.js): one skin of flesh a beast, its bone, teeth
// and lights in its vertices, swimming on the GPU in creature.js's own hide. In the game these become builders in
// creature.js beside the skimmer's; `sheet`, `cord`, `bead` and `grain` below are its own (its
// `flesh` is this `grain`), which it does not hand out. The
// wild spore jelly is creature.js's jelly as it stands: only a brood's is drawn so today.
// Each is drawn at radius 1, nose along -Z, `aShell` marking what hinges: a jaw, a valve.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { creatureGeometry, creatureMaterial } from '../../../src/render/creature.js';
import { cells, noise } from '../../../src/render/flesh.js';
import { createRng } from '../../../src/core/rng.js';
import { planShip } from '../../../src/gen/shipplan.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), { clamp, lerp, smoothstep, degToRad } = THREE.MathUtils, TAU = 2 * Math.PI;

function sheet(nu, nv, at, paint, flip = false) {
  const n = (nu + 1) * (nv + 1), position = new Float32Array(n * 3), color = new Float32Array(n * 3), glow = new Float32Array(n), p = V(), c = new THREE.Color(), index = [];
  for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) {
    at(i / nu, j / nv, p);
    p.toArray(position, k * 3);
    glow[k] = paint(i / nu, j / nv, p, c) ?? 0;
    c.toArray(color, k * 3);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1; if (flip) index.push(a, b, d, b, e, d); else index.push(a, d, b, b, d, e); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1));
  g.setAttribute('aShell', new THREE.BufferAttribute(new Float32Array(n), 1));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
function cord(points, girth, color, { tip = 0.25, glow = 0, segments = 8, sides = 5 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points), mid = V();
  return sheet(sides, segments, (u, v, out) => {
    curve.getPoint(v, mid);
    const t = curve.getTangent(v), side = V(0, 1, 0).cross(t);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    side.normalize();
    const up = t.clone().cross(side), r = girth * lerp(1, tip, v), a = u * TAU;
    out.copy(mid).addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r);
  }, (u, v, p, c) => { c.copy(color); return glow; });
}
const bead = (at, rx, ry, rz, color, glow = 0, sides = 8) => sheet(sides, Math.round(sides * 0.7), (u, v, out) => {
  const a = u * TAU, b = (v - 0.5) * Math.PI;
  out.set(at.x + Math.cos(a) * Math.cos(b) * rx, at.y + Math.sin(b) * ry, at.z + Math.sin(a) * Math.cos(b) * rz);
}, (u, v, p, c) => { c.copy(color); return glow; });
/** The flesh's mottling at (a, b). */
function grain(c, a, b, size, depth) { const k = cells(a / size, b / size, 1000); c.multiplyScalar(1 + depth * (0.45 * (k.own - 0.5) + 0.35 * k.dome - 0.7 * k.crease)); }
/** `parts` hinged: turned `s` of the way with the shell (creature.js aShell). */
const hinged = (s, parts) => { for (const g of parts) g.attributes.aShell.array.fill(s); return parts; };
/** A smooth line through `keys` ([z, ...values], z rising). */
const along = (keys) => (z) => { let i = 0; while (i < keys.length - 2 && z > keys[i + 1][0]) i++; const [a, b] = [keys[i], keys[i + 1]], t = smoothstep(z, a[0], b[0]); return a.slice(1).map((v, k) => lerp(v, b[k + 1], t)); };
const mirror = (draw) => [-1, 1].flatMap(draw);
/** A body through `keys` ([z, half width, top, bottom, y]): backs dark and marked, bellies pale, ringed with muscle. */
function trunk(keys, tones, { nu = 24, nv = 24, rings = 6, lumps = 0.05, back = 'dark' } = {}) {
  const at = along(keys), z0 = keys[0][0], z1 = keys.at(-1)[0];
  return sheet(nu, nv, (u, v, out) => {
    const a = u * TAU, z = lerp(z0, z1, v), [w, t, b, y = 0] = at(z), s = Math.sin(a), k = 1 - lumps * Math.pow(Math.max(0, Math.cos(v * TAU * rings)), 5) + 0.05 * (noise(u * 9, v * 14, 9) - 0.5);
    out.set(Math.cos(a) * w * k, y + s * (s > 0 ? t : b) * k, z);
  }, (u, v, p, c) => {
    const s = Math.sin(u * TAU);
    c.copy(tones.body).lerp(tones.belly, smoothstep(-s, 0.1, 0.8)).lerp(tones[back], 0.55 * smoothstep(s, 0.3, 0.95));
    c.lerp(tones.dark, 0.5 * Math.pow(Math.max(0, Math.cos(v * TAU * rings)), 4));
    grain(c, u * 3, v * (z1 - z0) * 1.6, 0.15, 0.75);
    return 0;
  });
}
/** A plate of bone `at(u, v)`, its edges pale and ridged. */
const plate = (nu, nv, at, tones, flip) => sheet(nu, nv, at, (u, v, p, c) => {
  c.copy(tones.bone).lerp(tones.dark, 0.5 * (1 - v)).lerp(tones.pale, 0.8 * smoothstep(v, 0.82, 1));
  grain(c, u * 2, v, 0.22, 0.8);
  return 0;
}, flip);

/** The leviathan's head (its body is `coil`s behind it): a long toothed skull under a crown of horns and torn skin. */
function leviathan(tones) {
  const skull = [[-1, 0.1, 0.07, 0.02], [-0.92, 0.17, 0.17, 0.05], [-0.7, 0.19, 0.13, 0.05], [-0.35, 0.29, 0.2, 0.05], [-0.05, 0.46, 0.4, 0.08], [0.25, 0.5, 0.5, 0.35], [0.6, 0.55, 0.55, 0.5], [0.8, 0.5, 0.48, 0.45]];
  const jaw = [[-0.96, 0.06, 0.02, 0.05, -0.08], [-0.85, 0.15, 0.03, 0.12, -0.09], [-0.4, 0.22, 0.03, 0.13, -0.1], [0.0, 0.38, 0.03, 0.22, -0.1], [0.4, 0.42, 0.05, 0.38, -0.08], [0.55, 0.2, 0.05, 0.2, -0.1]];
  const lip = along(skull), low = along(jaw), parts = [trunk(skull, tones, { nu: 30, nv: 34, rings: 4, lumps: 0.03 })], lower = [trunk(jaw, tones, { nu: 22, nv: 18, rings: 3, lumps: 0.02 })];
  parts.push(bead(V(0, -0.02, 0.02), 0.3, 0.1, 0.3, tones.body, -1.5, 10)); // what burns in its throat
  parts.push(...mirror((s) => {
    const own = [];
    for (let i = 0; i < 9; i++) { // its teeth, the front ones fangs
      const z = -0.93 + i * 0.1, w = lip(z)[0] * 0.9, l = i === 1 ? 0.24 : 0.11 + 0.05 * Math.sin(i * 2.4);
      own.push(cord([V(s * w, -0.02, z), V(s * w * 1.04, -0.02 - l * 0.6, z + 0.01), V(s * w * 0.96, -0.02 - l, z + 0.05)], 0.026, tones.pale, { tip: 0.05, sides: 4, segments: 4 }));
      const z2 = z + 0.05, w2 = low(z2)[0] * 0.92, l2 = i === 0 ? 0.2 : 0.09 + 0.04 * Math.sin(i * 3.1);
      if (i < 8) lower.push(cord([V(s * w2, -0.09, z2), V(s * w2 * 1.1, -0.09 + l2 * 0.6, z2), V(s * w2 * 1.05, -0.09 + l2, z2 + 0.04)], 0.024, tones.pale, { tip: 0.05, sides: 4, segments: 4 }));
    }
    own.push(cord([V(s * 0.12, 0.17, -0.8), V(s * 0.24, 0.23, -0.4), V(s * 0.4, 0.36, -0.08), V(s * 0.44, 0.46, 0.2)], 0.05, tones.pale, { tip: 0.9, sides: 6, segments: 12 })); // its brow
    own.push(bead(V(s * 0.35, 0.2, -0.16), 0.055, 0.045, 0.085, tones.body, 1, 10), bead(V(s * 0.43, 0.1, -0.02), 0.03, 0.028, 0.045, tones.body, 1, 8));
    for (const z of [0.22, 0.34, 0.46]) own.push(cord([V(s * 0.46, 0.22, z), V(s * 0.535, 0.02, z + 0.03), V(s * 0.47, -0.2, z)], 0.017, tones.body, { glow: -0.5, sides: 4, segments: 8, tip: 0.6 })); // gills
    for (const [deg, l] of [[78, 1], [52, 0.92], [26, 0.86], [0, 0.72], [-26, 0.6]]) { // its crown
      const a = degToRad(deg), d = (r, z) => V(s * Math.cos(a) * r, Math.sin(a) * r, z);
      own.push(cord([d(0.42, 0.26), d(0.42 + 0.22 * l, 0.42), d(0.48 + 0.27 * l, 0.62 + 0.08 * l)], 0.062 * (0.6 + 0.4 * l), tones.pale, { tip: 0.06, sides: 6, segments: 8 }));
    }
    lower.push(cord([V(s * 0.07, -0.2, -0.78), V(s * 0.16, -0.42, -0.6), V(s * 0.13, -0.5, -0.25)], 0.02, tones.mark, { tip: 0.1 })); // barbels
    return own;
  }));
  for (const [z, h] of [[-0.55, 0.06], [-0.3, 0.09], [-0.05, 0.12]]) parts.push(cord([V(0, lip(z)[1] * 0.9, z), V(0, lip(z)[1] + h, z + 0.08), V(0, lip(z)[1] + h, z + 0.2)], 0.04, tones.pale, { tip: 0.08, segments: 5 }));
  const frill = (u, v, out) => { const a = lerp(degToRad(-30), degToRad(210), u), hold = Math.abs(Math.sin(u * 9 * Math.PI)), r = 0.42 + (0.36 - 0.12 * hold) * v; out.set(Math.cos(a) * r, Math.sin(a) * r, 0.24 + 0.42 * v - 0.06 * hold * v); };
  parts.push(sheet(54, 6, frill, (u, v, p, c) => { c.copy(tones.skin).lerp(tones.mark, 0.7 * smoothstep(v, 0.5, 1)).lerp(tones.dark, 0.6 * Math.pow(Math.abs(Math.cos(u * 27 * Math.PI)), 8)); grain(c, u * 6, v, 0.2, 0.6); return 0; }));
  return [...hinged(-1, lower), ...parts];
}

/** One length of the leviathan: a barrel of muscle under two lapped plates of bone, a spine, a fin a side, a line of lights. */
function coil(tones) {
  const parts = [trunk([[-0.78, 0.62, 0.6, 0.58], [-0.45, 0.76, 0.7, 0.66], [0.2, 0.74, 0.68, 0.64], [0.78, 0.58, 0.56, 0.54]], tones, { nu: 20, nv: 12, rings: 3, lumps: 0.07 })];
  for (const [z0, z1, r] of [[-0.72, 0.0, 0.7], [-0.16, 0.62, 0.72]]) parts.push(plate(14, 6, (u, v, out) => {
    const a = lerp(degToRad(22), degToRad(158), u), over = Math.abs(u - 0.5) * 2, k = r + 0.13 * v + 0.05 * Math.pow(1 - over, 3);
    out.set(Math.cos(a) * k * 1.04, Math.sin(a) * k * 0.98, lerp(z0, z1, v) - 0.16 * over * over * v);
  }, tones, true));
  parts.push(cord([V(0, 0.72, 0.1), V(0, 0.88, 0.24), V(0, 0.93, 0.36)], 0.09, tones.pale, { tip: 0.06, sides: 6, segments: 6 }));
  parts.push(...mirror((s) => [
    sheet(12, 5, (u, v, out) => out.set(s * (0.62 + 0.36 * u * (1 - 0.3 * v)), -0.22 - 0.16 * u, lerp(-0.42 + 0.5 * u, 0.34 + 0.16 * u - 0.1 * Math.abs(Math.sin(u * 3 * Math.PI)), v)), (u, v, p, c) => { c.copy(tones.skin).lerp(tones.pale, 0.8 * (1 - smoothstep(v, 0, 0.15))).lerp(tones.mark, 0.6 * u); grain(c, u, v, 0.18, 0.6); return 0; }),
    ...[-0.42, 0, 0.42].map((z) => bead(V(s * 0.72, 0.0, z), 0.035, 0.05, 0.085, tones.body, -1.1, 6)),
  ]));
  return parts;
}

/** What you shoot along its back: a lit sac held in a claw of bone. */
function node(tones) {
  const parts = [bead(V(0, 0.12, 0), 0.62, 0.66, 0.62, tones.body, -1.7, 14), bead(V(0, -0.55, 0), 0.8, 0.3, 0.8, tones.skin, 0, 12)];
  for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6, d = (r, y) => V(Math.sin(a) * r, y, Math.cos(a) * r); parts.push(cord([d(0.7, -0.55), d(0.82, 0.05), d(0.5, 0.68), d(0.22, 0.8)], 0.11, tones.pale, { tip: 0.12, sides: 6, segments: 9 })); }
  return parts;
}

/** A lamprey: all mouth, a funnel ringed with teeth, and a finned tail behind it. */
function leech(tones) {
  const body = [[-0.86, 0.45, 0.45, 0.45], [-0.62, 0.3, 0.3, 0.3], [-0.25, 0.33, 0.33, 0.31], [0.25, 0.23, 0.24, 0.22], [0.7, 0.1, 0.13, 0.12], [1, 0.012, 0.03, 0.03]], parts = [trunk(body, tones, { nu: 20, nv: 34, rings: 11, lumps: 0.13 })];
  parts.push(sheet(24, 8, (u, v, out) => { const a = u * TAU, r = lerp(0.45, 0.09, Math.pow(v, 0.7)); out.set(Math.cos(a) * r, Math.sin(a) * r, -0.86 - 0.09 * Math.sin(Math.PI * Math.min(1, v * 3)) + 0.34 * v); }, (u, v, p, c) => { c.copy(tones.mark).lerp(tones.belly, v).lerp(tones.dark, v * v); grain(c, u * 3, v, 0.16, 0.7); return 0; }, true));
  parts.push(bead(V(0, 0, -0.5), 0.13, 0.13, 0.07, tones.body, 1, 10));
  for (const [n, r, z, l] of [[12, 0.4, -0.92, 0.15], [9, 0.27, -0.8, 0.12], [6, 0.16, -0.68, 0.08]]) for (let i = 0; i < n; i++) { const a = ((i + (n % 2) / 2) * TAU) / n, d = (k, zz) => V(Math.cos(a) * k, Math.sin(a) * k, zz); parts.push(cord([d(r, z), d(r - l * 0.35, z - l * 0.5), d(r - l, z - l * 0.35)], 0.034, tones.pale, { tip: 0.06, sides: 4, segments: 4 })); }
  for (const up of [1, -1]) parts.push(sheet(22, 4, (u, v, out) => { const z = lerp(0.0, 1.0, u), h = along(body)(z)[1]; out.set(0, up * (h * 0.8 + 0.2 * v * Math.sin(Math.PI * Math.pow(u, 0.7)) * (1 - 0.3 * Math.abs(Math.sin(u * 8 * Math.PI)))), z + 0.05 * v); }, (u, v, p, c) => { c.copy(tones.skin).lerp(tones.mark, v); grain(c, u * 2, v, 0.12, 0.6); return 0; }));
  parts.push(...mirror((s) => [...[-0.44, -0.3, -0.16, -0.02].map((z, i) => bead(V(s * (0.29 + 0.03 * (i === 1 || i === 2)), 0.08, z), 0.035, 0.05, 0.04, tones.body, -1.6, 6)), cord([V(s * 0.28, -0.12, -0.12), V(s * 0.5, -0.2, 0.04), V(s * 0.52, -0.2, 0.3)], 0.05, tones.pale, { tip: 0.08 })]));
  return parts;
}

/** What rides a ship: a horseshoe of shell, jointed legs hooked under it, a spine of a tail. */
function rider(tones) {
  const half = (z) => (z < -0.1 ? 0.6 * Math.sqrt(Math.max(0, 1 - ((z + 0.1) / 0.56) ** 2)) : 0.6 - 0.12 * smoothstep(z, -0.1, 0.3)), parts = [];
  parts.push(sheet(26, 16, (u, v, out) => { const z = lerp(-0.66, 0.32, v), k = u * 2 - 1, w = half(z); out.set(k * w, 0.34 * (1 - k * k) * Math.pow(Math.sin(Math.PI * clamp(v * 0.62 + 0.03, 0, 1)), 0.8) + 0.04 * Math.exp(-(((Math.abs(k) - 0.42) / 0.07) ** 2)) - 0.12 * k ** 6, z + 0.22 * Math.abs(k) ** 3 * v); }, (u, v, p, c) => { const k = Math.abs(u * 2 - 1); c.copy(tones.body).lerp(tones.dark, 0.6 * smoothstep(k, 0.5, 0.8)).lerp(tones.pale, 0.8 * smoothstep(k, 0.92, 1)).lerp(tones.mark, 0.5 * Math.exp(-(((k - 0.42) / 0.09) ** 2))); grain(c, p.x, p.z, 0.13, 0.8); return 0; }, true));
  parts.push(bead(V(0, -0.03, -0.14), 0.48, 0.12, 0.46, tones.belly, 0, 14));
  for (let i = 0; i < 4; i++) { const z = 0.3 + i * 0.12, w = 0.42 - i * 0.085; parts.push(plate(12, 3, (u, v, out) => { const a = lerp(degToRad(-8), degToRad(188), u); out.set(Math.cos(a) * w * (1 + 0.12 * v), Math.sin(a) * (0.2 - i * 0.03) * (1 + 0.2 * v) - 0.02, z + 0.17 * v); }, tones, true)); }
  parts.push(cord([V(0, 0.02, 0.66), V(0, 0.08, 0.84), V(0, 0.05, 1)], 0.06, tones.pale, { tip: 0.05, sides: 6 }));
  parts.push(...mirror((s) => {
    const own = [cord([V(s * 0.24, 0.27, -0.42), V(s * 0.25, 0.29, -0.15), V(s * 0.21, 0.24, 0.2)], 0.022, tones.body, { glow: -1, sides: 4 }), bead(V(s * 0.27, 0.2, -0.47), 0.05, 0.04, 0.07, tones.body, 1, 8)];
    for (const [z, out, back] of [[-0.34, 0.86, -0.5], [-0.14, 0.92, -0.2], [0.06, 0.9, 0.16], [0.24, 0.78, 0.46]]) { // four legs a side, each to a hook
      const knee = V(s * out * 0.82, 0.12, (z + back) / 2 - 0.02), foot = V(s * out * 0.9, -0.34, back);
      own.push(cord([V(s * 0.36, -0.06, z), knee.clone().lerp(V(s * 0.36, -0.06, z), 0.45).add(V(0, 0.07, 0)), knee], 0.05, tones.bone, { tip: 0.7, segments: 5 }), cord([knee, foot.clone().lerp(knee, 0.4).add(V(s * 0.05, 0, 0)), foot, foot.clone().add(V(-s * 0.13, -0.05, 0))], 0.036, tones.pale, { tip: 0.1, segments: 6 }));
    }
    const wrist = V(s * 0.5, 0, -0.72); // the arms it holds on by
    own.push(cord([V(s * 0.3, -0.05, -0.4), V(s * 0.52, 0.06, -0.52), wrist], 0.062, tones.bone, { tip: 0.9, segments: 6 }), cord([wrist, V(s * 0.44, -0.06, -0.9), V(s * 0.26, -0.16, -0.93)], 0.06, tones.pale, { tip: 0.06, segments: 6 }), cord([wrist, V(s * 0.32, -0.02, -0.76), V(s * 0.22, -0.12, -0.82)], 0.04, tones.pale, { tip: 0.06, segments: 5 }));
    return own;
  }));
  return parts;
}

/** A thorny oyster: two ribbed fans hinged astern, barbs along every rib, a row of eyes round its lip and a lit throat. */
function barbshell(tones) {
  const RIBS = 9, WIDE = degToRad(98), out_ = V();
  const fan = (s) => (u, v, out) => { // u across the fan, v from the hinge to the lip
    const f = lerp(-WIDE, WIDE, u), rib = Math.pow(Math.abs(Math.cos(u * RIBS * Math.PI)), 0.8), r = 1.36 * Math.cos(f * 0.6) * (0.95 + 0.05 * rib) * v;
    out.set(Math.sin(f) * r, s * (0.02 + (0.4 * (1 - Math.pow(v, 2.4)) * smoothstep(v, -0.12, 0.3) + 0.045 * rib * v * (1.2 - v)) * (s > 0 ? 1 : 0.8)), 0.55 - Math.cos(f) * r);
  };
  const shell = (s) => {
    const own = [sheet(45, 9, fan(s), (u, v, p, c) => { const rib = Math.pow(Math.abs(Math.cos(u * RIBS * Math.PI)), 2); c.copy(tones.dark).lerp(tones.body, 0.35 + 0.65 * rib).lerp(tones.bone, 0.45 * Math.pow(Math.max(0, Math.cos(v * 5 * TAU)), 3)).lerp(tones.pale, 0.7 * smoothstep(v, 0.93, 1)); grain(c, u * 3, v, 0.16, 0.8); return 0; }, s > 0), sheet(24, 6, (u, v, out) => { fan(s)(u, v, out); out.y *= 0.86; out.y -= s * 0.012; }, (u, v, p, c) => { c.copy(tones.belly).lerp(tones.mark, 0.6 * v); return 0; }, s < 0)];
    for (let i = 0; i <= RIBS; i++) for (const [v, l] of [[0.5, 0.15], [0.76, 0.24], [0.97, 0.2]]) {
      if ((i + (v > 0.6 ? 1 : 0)) % 2 && v < 0.9) continue;
      fan(s)(clamp(i / RIBS, 0.01, 0.99), v, out_);
      const from = out_.clone(), way = V(from.x * 0.9, s * (v > 0.9 ? 0.12 : 0.62), (from.z - 0.55) * 0.62).normalize();
      own.push(cord([from, from.clone().addScaledVector(way, l * 0.55), from.clone().addScaledVector(way, l).add(V(0, 0, 0.05))], 0.04, tones.pale, { tip: 0.05, sides: 4, segments: 4 }));
    }
    return own;
  };
  const parts = [...hinged(1, shell(1)), ...shell(-1)];
  parts.push(bead(V(0, 0, 0.0), 0.56, 0.13, 0.5, tones.skin, 0, 16), bead(V(0, 0.03, -0.24), 0.2, 0.12, 0.2, tones.body, -1.5, 12));
  for (let i = 0; i < 11; i++) { fan(-1)(0.1 + 0.08 * i, 0.9, out_); parts.push(bead(V(out_.x, 0.02, out_.z), 0.028, 0.028, 0.028, tones.body, 1, 6)); }
  parts.push(cord([V(0, 0, -0.2), V(0, 0.01, -0.5), V(0, 0, -0.7)], 0.09, tones.mark, { tip: 0.55, sides: 8 }), bead(V(0, 0, -0.7), 0.04, 0.04, 0.03, tones.body, 1, 8)); // what it fires from
  for (const x of [-0.16, 0, 0.16]) parts.push(cord([V(x, -0.02, 0.5), V(x * 1.6, -0.06, 0.72), V(x * 1.2, 0.02, 0.95)], 0.045, tones.skin, { tip: 0.12 }));
  return parts;
}

const BUILD = { leviathan, coil, node, leech, rider, barbshell };
/** How each swims: its tail's wave, the ripple's lag, a bell's pulse; how far its shell or jaw opens; how it is lit at rest and when it acts. */
const LIFE = { leviathan: { open: 0.62, shine: [0.5, 1.6] }, coil: { shine: [0.8, 0.8] }, node: { shine: [0.9, 1.3] }, leech: { wave: 0.17, ripple: 4.5, shine: [0.8, 1.9] }, rider: { wave: 0.03, ripple: 2, shine: [0.7, 1.7] }, barbshell: { open: 1.4, shine: [0.35, 2] }, jelly: { wave: 0.13, ripple: 7, pulse: 0.1, shine: [0.75, 2.4] } };
export const BEASTS = Object.freeze(['leviathan', 'leech', 'jelly', 'barbshell', 'rider']);

function tonesOf(palette) { // creature.js's tones for a wild one
  const C = (hex) => new THREE.Color(hex), base = C(palette.body), accent = C(palette.accent), dark = C(palette.dark), skin = base.clone().lerp(accent, 0.65);
  return { body: base, skin, dark, mark: accent.clone().lerp(dark, 0.45), belly: base.clone().lerp(skin, 0.3).multiplyScalar(1.08), pale: base.clone().lerp(C(0xe8dcc0), 0.42), bone: base.clone().lerp(C(0xb8a884), 0.26) };
}
/** One mesh of `kind` in `palette`'s colours, `radius` big. `userData.pose(state)` swims it. */
function mesh(kind, palette, radius, far) {
  let g;
  if (kind === 'jelly') g = creatureGeometry(planShip(createRng(2), 'jelly'), palette);
  else {
    const list = BUILD[kind](tonesOf(palette)), over = new THREE.Color(palette.body), by = [over.r, over.g, over.b].map((x) => 1 / Math.max(0.004, x));
    g = mergeGeometries(list);
    const c = g.attributes.color; // shares of its body's colour, as creature.js keeps them
    for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * by[0], c.getY(i) * by[1], c.getZ(i) * by[2]);
  }
  const life = LIFE[kind], glow = new THREE.Color(palette.glow);
  const material = creatureMaterial({ color: palette.body, self: 0.65, eye: glow.clone().multiplyScalar(2.2), vein: glow.clone().multiplyScalar(0.95), rim: new THREE.Color(palette.rim ?? 0).multiplyScalar(0.1 + 0.3 * far) }); // its edge light, as the ships': faint near, where its hide shows it
  const u = material.userData.creature, m = new THREE.Mesh(g, material);
  u.uLife.value.w = 2; // no wings
  m.scale.setScalar(radius);
  m.userData.pose = (s, phase = 0) => {
    u.uGait.value.set(s.spin * 0.8 + phase, 0, life.wave ?? 0, life.ripple ?? 3);
    u.uShape.value.set(life.pulse ?? 0, (life.open ?? 0) * s.act, 0, 0);
    u.uShine.value.y = lerp(...life.shine, s.act) * (1 + 1.2 * far);
  };
  return m;
}

/** Where a leviathan's trail runs `d` behind its head, for a picture of it swimming. */
const trail = (d, out) => out.set(9 * Math.sin(d / 21) * Math.min(1, d / 30), 4 * Math.sin(d / 27 + 0.4) * Math.min(1, d / 30), d);
/** Stands `part` (sim/bossparts.js) of a body on that trail, facing up it. */
export function onTrail(object, d, up = 0) {
  const at = trail(d, V()), ahead = trail(d - 2, V()).sub(at).normalize();
  object.quaternion.setFromUnitVectors(V(0, 0, -1), ahead);
  object.position.copy(at).add(V(0, up, 0).applyQuaternion(object.quaternion));
  return object;
}
/** Beast `id` in `palette`, `radius` big; `parts` (sim/bossparts.js bossParts) its body, if it has one; `far` 0 near to 1. */
export function beast(id, palette, radius, { parts = [], far = 0 } = {}) {
  const object = new THREE.Group(), meshes = [mesh(id, palette, radius, far)];
  parts.forEach(({ role, plan, mount }) => {
    const m = mesh(role, palette, plan.radius, far), seg = role === 'node' ? parts[mount.on] : null;
    onTrail(m, seg ? seg.mount.dist : mount.dist, seg ? seg.plan.radius * 0.95 : 0);
    meshes.push(m);
  });
  object.add(...meshes);
  object.userData = {
    palette, parts: [], pose: (s) => meshes.forEach((m, i) => m.userData.pose(s, -i * 0.5)),
    count: { tris: meshes.reduce((n, m) => n + m.geometry.index.count / 3, 0), flame: 0, draws: meshes.length, moving: 0 },
  };
  return object;
}
