// What the three rogue bosses are built of: plated blocks, lattice girders, cabins, hazard paint, cables, belts, lamps, and rock.
// Kit lengths, 10 world units to one; forward -z, up +y.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createNoise3D, fbm3 } from '../../../src/core/noise.js';
import { createRng } from '../../../src/core/rng.js';
import { cable, lights, litter, loft, louvres, panel, quads, stood } from '../../../src/gen/warships/ringwork.js';
import { NOISE_GLSL } from '../../../src/render/glsl.js';
import { TAU, clamp, hash, mix } from '../starwake-boss/blocks.js';

export { TAU, cable, clamp, hash, lights, litter, loft, louvres, mix, panel, quads, stood };
/** The rogues' own black over what they stole: worn hazard yellow (accent), Hegemony rust (primer), Compact white (iron), bare edges (keen). */
export const PAINTS = { body: 0x676971, patch: 0x7d766a, dark: 0x2b2c31, metal: 0x9a968c, accent: 0xc08a22, mark: 0xe6dcc4, primer: 0x9a4a28, iron: 0xb4c0c8, keen: 0xd8dade, soot: 0x0b0b0d, glass: 0x101820, vein: 0xffc987, lamp: 0xff8a2a, fire: 0xff6a18 };

const sub = (a, b) => a.map((v, i) => v - b[i]), len = (a) => Math.hypot(...a);
export const along = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
/** `draw` with its z laid along x (its x forward), a true turn. */
export const crosswise = (k, draw) => k.turned(([x, y, z]) => [z, y, -x], draw);
/** `draw` put at `p`, turned `a` about x. */
export const pitched = (k, p, a, draw) => { const c = Math.cos(a), s = Math.sin(a); k.turned(([x, y, z]) => [p[0] + x, p[1] + y * c - z * s, p[2] + y * s + z * c], draw); };
/** `draw` put at `p`, turned `a` about z. */
export const rolled = (k, p, a, draw) => { const c = Math.cos(a), s = Math.sin(a); k.turned(([x, y, z]) => [p[0] + x * c - y * s, p[1] + x * s + y * c, p[2] + z], draw); };

/** An outline with cut corners: faces 0 top, 2 right, 4 under, 6 left, the odd ones the cuts. */
export const cutBox = (w, h, c = Math.min(w, h) * 0.22, x = 0, y = 0) => [[-w + c, h], [w - c, h], [w, h - c], [w, -h + c], [w - c, -h], [-w + c, -h], [-w, -h + c], [-w, h - c]].map(([a, b]) => [a + x, b + y]);
const choose = (v, of) => { for (const [name, share] of of) { if (v < share) return name; v -= share; } return of[0][0]; };
/** Armour on face `j` of `h` in staggered strakes, each plate's paint drawn from `of` ([[paint, share], ...]); some missing, some doubled. */
export function plates(k, h, j, [z0, z1], { across = 2, long = 3, gap = 0.07, salt = 0, rise = 0.16, edge = 0.03, of = [['body', 0.8], ['patch', 0.2]], gone = 0.04, cut = 0.06 } = {}) {
  for (let s = 0; s < across; s++) {
    const [u0, u1] = [edge + ((1 - 2 * edge) * s) / across, edge + ((1 - 2 * edge) * (s + 1)) / across];
    for (let z = z0, i = 0, to; z < z1 - 0.2; z = to, i++) {
      to = z + long * (0.6 + 0.8 * hash(i, salt + s * 7 + j));
      if (to > z1 - long * 0.35) to = z1;
      if (hash(i * 5 + s, salt + j * 3 + 1) < gone) continue;
      const up = rise * (0.75 + 0.6 * hash(i, salt + s + 3)), paint = choose(hash(i * 3 + s, salt + j * 5), of), seam = 0.012;
      panel(k, h, j, [z + gap, to - gap], [u0 + seam, u1 - seam], { rise: up, paint, cut });
      if (hash(i, salt + s * 3 + j) > 0.72 && to - z > 1.4) panel(k, h, j, [z + (to - z) * 0.2, z + (to - z) * 0.65], [mix(u0, u1, 0.2), mix(u0, u1, 0.75)], { rise: up + 0.13, paint: hash(i, j) > 0.5 ? 'dark' : paint, cut: 0.04 });
    }
  }
}
/** A plated solid: `secs` as `loft` has them, `faces` those armoured, with small things on them. */
export function armoured(k, secs, { faces = null, across = 2, long = 3, salt = 0, of, rise, small = 0.5, paint = 'dark', ends, gone, big = 1.6 } = {}) {
  const h = loft(k, secs, { paint: () => paint, ends, step: 99 }), n = secs[0][1].length;
  for (let i = 0; i < secs.length - 1; i++) for (let j = 0; j < n; j++) {
    if (faces && !faces.includes(j)) continue;
    const [z0, z1] = [secs[i][0], secs[i + 1][0]], wide = len(sub(h.at(j, 1, z0), h.at(j, 0, z0)));
    if (z1 - z0 < 0.6 || wide < 0.5) continue;
    plates(k, h, j, [z0 + 0.05, z1 - 0.05], { across: Math.max(1, Math.min(across, Math.round(wide / 1.4))), long, salt: salt + i * 11, of, rise, gone });
    if (small && wide > 1.5) litter(k, h, j, [z0 + 0.3, z1 - 0.3], [0.12, 0.88], Math.round((z1 - z0) * small), salt + j + i * 5, big);
  }
  return h;
}
/** Hazard paint: slanted black bars over yellow on face `j`. */
export function hazard(k, h, j, [z0, z1], [u0, u1], { bar = 0.8, rise = 0.24, lean = 0.7 } = {}) {
  panel(k, h, j, [z0, z1], [u0, u1], { rise, paint: 'accent', cut: 0.05 });
  const list = [], up = rise + 0.02, n = Math.floor((z1 - z0) / (bar * 2));
  for (let i = 0; i < n; i++) { const a = z0 + 0.1 + i * bar * 2, put = (u, z) => h.at(j, u, Math.min(z1 - 0.05, z), up), U = [u0 + 0.02, u1 - 0.02], q = [put(U[0], a), put(U[1], a + bar * lean), put(U[1], a + bar * (1 + lean)), put(U[0], a + bar)]; list.push(h.turn > 0 ? q : q.toReversed()); }
  quads(k, list, 'soot');
}
/** A plated beam from `a` to `b`, half `w` by `h` thick (`w1`, `h1` at `b`), its upper face toward `up`; `then(h, long)` dresses it. */
export function beam(k, a, b, w, h, { w1 = w, h1 = h, up = [0, 1, 0], of = [['accent', 0.75], ['patch', 0.15], ['dark', 0.1]], across = 1, long = 3.2, salt = 0, small = 0.3, rise = 0.1, then = null } = {}) {
  const d = sub(b, a), l = len(d), ref = Math.abs(d[1] / l) > 0.96 && !up[0] && !up[2] ? [0, 0, 1] : up, dot = ref.reduce((s, v, i) => s + (v * d[i]) / l, 0), n = ref.map((v, i) => v - (dot * d[i]) / l);
  stood(k, a, n, d.map((v) => -v), 1, () => { const body = armoured(k, [[0, cutBox(w, h)], [l, cutBox(w1, h1)]], { faces: [0, 2, 4, 6], across, long, salt, of, rise, small }); then?.(body, l); });
}
/** An open box girder from `a` to `b`, `w` by `hi` across (`w1`, `h1` at `b`) in `n` bays: four heavy chords, posts and one brace a bay on each side. */
export function truss(k, a, b, w, hi, n, { w1 = w, h1 = hi, up = [0, 1, 0], r = 0.34, paint = 'accent', brace = 'metal', skip = null } = {}) {
  const d = sub(b, a), l = len(d);
  stood(k, a, up, d, 1, () => {
    const p = (i, x, y) => { const t = i / n; return [(x * mix(w, w1, t)) / 2, (y * mix(hi, h1, t)) / 2, -l * t]; }, C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const [x, y] of C) k.rod(p(0, x, y), p(n, x, y), r, { seg: 4, paint });
    for (let i = 0; i <= n; i++) for (let c = 0; c < 4; c++) {
      const [q, s] = [C[c], C[(c + 1) % 4]];
      k.rod(p(i, ...q), p(i, ...s), r * 0.72, { seg: 4, paint: hash(i, c) > 0.8 ? 'patch' : paint, ends: false });
      if (i < n && !skip?.(i, c)) k.rod(p(i, ...(i % 2 ? q : s)), p(i + 1, ...(i % 2 ? s : q)), r * 0.52, { seg: 4, paint: brace, ends: false });
      if (i < n) k.box([r * 3, r * 3, r * 3.4], p(i, ...q), { paint: 'dark', both: false, cut: r * 0.4 }); // the gusset where they meet
    }
  });
}
/** A crew block [w, h, l] about `p`: a plated box with lit windows along its sides, a door, and what stands on its roof. */
export function cabin(k, [w, h, l], p, { salt = 0, paint = 'body', on = 0.55, rows = 1, turn = 0 } = {}) {
  const c = Math.cos(turn), s = Math.sin(turn);
  k.turned(([x, y, z]) => [p[0] + x * c + z * s, p[1] + y, p[2] + z * c - x * s], () => {
    const b = armoured(k, [[-l / 2, cutBox(w / 2, h / 2, 0.16)], [l / 2, cutBox(w / 2, h / 2, 0.16)]], { faces: [0, 2, 6], across: 1, long: 2.4, salt, of: [[paint, 0.86], ['patch', 0.14]], rise: 0.07, small: 0.7, gone: 0, big: 1.1 });
    for (const j of [2, 6]) for (let r = 0; r < rows; r++) lights(k, b, j, (r + 0.42) / rows, [-l / 2 + 0.4, l / 2 - 0.6], { gap: 0.62, wide: 0.36, tall: Math.min(0.42, h * 0.24), off: 0.1, on, salt: salt + j + r });
    for (const e of [-1, 1]) for (let i = 0; i < Math.round(w / 0.9); i++) if (hash(i, salt + e) < on) k.box([0.42, 0.34, 0.06], [-w / 2 + 0.55 + i * 0.9, h * 0.1, e * (l / 2 + 0.02)], { paint: 'vein', both: false, cut: 0 });
    k.rod([w * 0.3, h / 2, -l * 0.3], [w * 0.3, h / 2 + 1.6 + hash(salt) * 2, -l * 0.3], 0.06, { r1: 0.02, seg: 4, paint: 'metal' });
  });
}
/** A lamp in a cowl at `p`, looking along `way`. */
export const flood = (k, p, way, s = 0.5) => stood(k, p, way, [0.1, 0.2, 1], s, () => { k.drum([0, 0], [[-1, 0.5, 0.5, 'dark'], [0, 1, 1, 'dark'], [0.5, 1.1, 1.1, 'metal'], [0.5, 0.9, 0.9, 'vein'], [0.45, 0.01, 0.01, 'vein']], { stand: [0, 0], seg: 10, both: false }); });
/** A bundle of pipes through `way`, each `r` thick, with a clamp at every bend. */
export function pipes(k, way, r, n = 3, { paint = 'metal', side = [1, 0, 0] } = {}) {
  for (let i = 0; i < way.length - 1; i++) for (let j = 0; j < n; j++) { const o = (j - (n - 1) / 2) * r * 2.5, p = (q) => q.map((v, c) => v + side[c] * o); k.rod(p(way[i]), p(way[i + 1]), r, { seg: 6, paint: j % 3 === 2 ? 'accent' : paint }); k.box([r * 3, r * 3, r * 3], p(way[i]), { paint: 'dark', both: false, cut: r * 0.5 }); }
}
/** The inside of a mouth through `secs`, faced inward. */
export function throat(k, secs, paint = 'soot') {
  for (let i = 0; i < secs.length - 1; i++) { const [[z0, a], [z1, b]] = [secs[i], secs[i + 1]], n = a.length, turn = THREE.ShapeUtils.area(a.map(([x, y]) => new THREE.Vector2(x, y))) > 0; quads(k, a.map((p, j) => { const q = [[...p, z0], [...a[(j + 1) % n], z0], [...b[(j + 1) % n], z1], [...b[j], z1]]; return turn ? q.toReversed() : q; }), typeof paint === 'function' ? paint(i) : paint); }
}
/** A lump of rock (or slag) about `p`, `r` across, in `paint`. */
export function lump(k, p, r, salt, paint = 'patch') {
  const g = new THREE.IcosahedronGeometry(r, 1), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) { const f = 0.72 + 0.55 * hash(Math.round(a.getX(i) * 40 / r) + salt, Math.round(a.getY(i) * 40 / r) + Math.round(a.getZ(i) * 40 / r) * 3); a.setXYZ(i, a.getX(i) * f + p[0], a.getY(i) * f + p[1], a.getZ(i) * f + p[2]); }
  k.other(g, paint);
}
/** A light of its own, that lies on what is near it. `power` at 100 world units off. */
export const lampOf = (hex, power, reach, at = [0, 0, 0]) => () => { const l = new THREE.PointLight(hex, power * 100, reach, 1); l.position.fromArray(at); return l; };

// ---------- rock ----------

/** Stone: grain, layers and dark hollows worked out in the shader, broken into the light by its slope. `ore`: veins that show in a `cut` face (its vertex's `raw`). */
export function stone({ base = 0x7d7268, dark = 0x3a332e, raw = 0x5b4a40, ore = 0xd8a24a, scale = 0.22, bump = 3.2 } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.94, metalness: 0.03 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uA: { value: new THREE.Color(base) }, uB: { value: new THREE.Color(dark) }, uC: { value: new THREE.Color(raw) }, uD: { value: new THREE.Color(ore) } });
    s.vertexShader = `attribute float raw; attribute float glow; varying float vRaw, vGlow; varying vec3 vAt;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vAt = position; vRaw = raw; vGlow = glow;');
    s.fragmentShader = `${NOISE_GLSL}\nuniform vec3 uA, uB, uC, uD; varying float vRaw, vGlow; varying vec3 vAt;
      float rough3(vec3 p) { return fbm(p * ${scale.toFixed(3)}, 4) + 0.5 * abs(fbm(p * ${(scale * 3.1).toFixed(3)} + 7.0, 4)) + 0.25 * fbm(p * ${(scale * 9).toFixed(3)}, 3); }\n${s.fragmentShader}`
      .replace('#include <color_fragment>', `float gR = rough3(vAt); float lay = 0.5 + 0.5 * sin(vAt.y * 2.1 + 3.0 * fbm(vAt * 0.14, 3));
        vec3 out_ = mix(uB, uA, smoothstep(-0.35, 0.55, gR)); vec3 in_ = mix(uB * 0.8, uC, smoothstep(-0.4, 0.5, gR)) * (0.75 + 0.4 * lay);
        float seam = smoothstep(0.05, 0.0, abs(fbm(vAt * 0.21 + 3.0, 4))) * smoothstep(0.0, 0.3, fbm(vAt * 0.09, 2) + 0.1);
        in_ = mix(in_, uD, seam * 0.55); diffuseColor.rgb = mix(out_, in_, vRaw);`)
      .replace('#include <normal_fragment_maps>', `vec3 dx = dFdx(vViewPosition), dy = dFdy(vViewPosition); float hx = dFdx(gR), hy = dFdy(gR); vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1) * 1.0;
        vec3 g3 = sign(det) * (hx * r1 + hy * r2); normal = normalize(abs(det) * normal - g3 * ${bump.toFixed(1)});`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(1.0, 0.32, 0.06) * vGlow * vGlow * (1.4 + 1.6 * gR);');
  };
  return m;
}
/** The noise rock `seed` is shaped by. */
export const noiseOf = (seed) => { const noise = createNoise3D(createRng(seed)); return (x, y, z, o = 4) => fbm3(noise, x, y, z, { octaves: o }); };
/** A rock as a geometry: a ball of `detail`, each point moved by `shape(way, noise)` => { p: [x, y, z], raw, glow }. */
export function rockOf(seed, detail, shape) {
  const ball = new THREE.IcosahedronGeometry(1, detail).deleteAttribute('uv').deleteAttribute('normal'), g = mergeVertices(ball, 1e-5), a = g.attributes.position, raw = new Float32Array(a.count), glow = new Float32Array(a.count), v = new THREE.Vector3();
  const n = noiseOf(seed);
  for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).normalize(); const s = shape(v, n); a.setXYZ(i, ...s.p); raw[i] = s.raw ?? 0; glow[i] = s.glow ?? 0; }
  g.setAttribute('raw', new THREE.BufferAttribute(raw, 1)); g.setAttribute('glow', new THREE.BufferAttribute(glow, 1));
  g.computeVertexNormals();
  return g;
}
/** How far out the skin of a rock 1 across is along `v`: great facets, ridges, bites. */
export const skinOf = (v, n) => { const big = n(v.x * 1.1, v.y * 1.1, v.z * 1.1, 3), ridge = 1 - Math.abs(n(v.x * 2.1 + 5, v.y * 2.1, v.z * 2.1, 4)) * 2, bite = Math.max(0, n(v.x * 1.7 + 9, v.y * 1.7, v.z * 1.7, 2) - 0.18); return 1 + big * 0.34 + ridge * 0.1 + n(v.x * 6, v.y * 6, v.z * 6, 4) * 0.04 - bite * 0.75; };
/** A plain rock of the field, `r` its size in the model's lengths. */
export const plainRock = (seed, r, look) => () => new THREE.Mesh(rockOf(seed, 40, (v, n) => ({ p: v.clone().multiplyScalar(r * (1 + (skinOf(v, n) - 1) * 0.8) / (1 + 0.25 * Math.abs(v.y))).toArray() })), stone({ scale: 1.3 / r, bump: 24 / r, ...look }));
