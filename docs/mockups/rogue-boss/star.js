// 2. The caged star: a freighter whose belly has been cut out to hold a small burning star. Five ribs with magnet coils on them hold
// it over the old keel, each hinged at its after end so that it can swing away and let the fire out; a slab of a heat shield keeps the
// bow alive, and four great vanes aft glow with what they carry off.
import * as THREE from 'three';
import { tinyGun } from '../../../src/gen/capitals/works.js';
import { NOISE_GLSL } from '../../../src/render/glsl.js';
import { mainGun } from '../capital-look/parts.js';
import { PAINTS, TAU, armoured, beam, cabin, cable, clamp, cutBox, flood, hash, hazard, lampOf, lights, litter, loft, louvres, mix, panel, pipes, plates, rolled, stood, truss } from './parts.js';

export const STAR = 10, HINGE = [7.5, 19.5];
/** Round from the top: the five ribs, the keel in the gap below. */
export const RIBS = [0, 64, 128, -128, -64].map((d) => (d * Math.PI) / 180);
const STEEL = [['body', 0.66], ['patch', 0.22], ['primer', 0.08], ['iron', 0.04]], COPPER = 'mark', OLD = [['body', 0.52], ['patch', 0.24], ['primer', 0.19], ['iron', 0.05]];
const path = [[7.5, 19.5], [12.2, 15], [15.6, 8.4], [16.6, 0], [15.6, -8.4], [12.2, -15], [7.9, -19.8]]; // out from the middle, along the ship
const mirrored = (half) => [...half, ...half.toReversed().map(([x, y]) => [-x, y])];

/** One rib, out along +y, its hinge at the origin. */
function rib(k, i) {
  const P = path.map(([r, z]) => [0, r - HINGE[0], z - HINGE[1]]);
  for (let j = 0; j < P.length - 1; j++) {
    const a = P[j], b = P[j + 1], d = b.map((v, c) => v - a[c]), l = Math.hypot(...d), out = [0, -d[2], d[1]], mid = 1 - Math.abs(j - 2.5) / 3.2, w = mix(1.25, 2.1, mid), t = mix(1.1, 1.6, mid);
    stood(k, a, out, d.map((v) => -v), 1, () => { // (its length along +z)
      const h = armoured(k, [[-0.5, cutBox(w * 0.94, t * 0.92, 0.45)], [l * 0.5, cutBox(w * 1.08, t * 1.08, 0.5)], [l + 0.3, cutBox(w * 0.96, t * 0.94, 0.45)]], { faces: [0, 1, 2, 6, 7], across: 2, long: 2.6, of: j % 2 ? STEEL : [['body', 0.8], ['accent', 0.2]], salt: i * 9 + j, rise: 0.2, small: 0.6 });
      for (let g = 0; g < 2; g++) for (const [z0, z1] of [[0.1, l * 0.5 - 0.25], [l * 0.5 + 0.25, l - 0.1]]) panel(k, h, 4, [z0, z1], [0.14 + g * 0.4, 0.46 + g * 0.4], { rise: 0.12, paint: 'lamp' }); // its lit inner face
      for (const s of [-1, 1]) k.rod([s * (w + 0.35), 0.3, -0.4], [s * (w + 0.4), 0.3, l + 0.3], 0.3, { seg: 6, paint: s > 0 ? COPPER : 'metal' });
      if (j === 0 || j === 5) hazard(k, h, 0, [l * 0.55, l - 0.1], [0.06, 0.94], { bar: 0.45, rise: 0.3 });
    });
    k.box([w * 2 + 1.3, t * 2 + 1.1, 1.5], a, { paint: 'dark', both: false, rot: [Math.atan2(d[1], -d[2]) * 0.5 - (j ? 0.1 : 0), 0, 0] }); // the knuckle
  }
  // The magnet on its middle: a thick winding, and a pole that reaches in at the star.
  const y = 16.6 - HINGE[0], z = -HINGE[1];
  for (let c = -3; c <= 3; c++) k.box([6 - Math.abs(c) * 0.12, 5.4, 0.98], [0, y, z + c * 1.08], { paint: c === 0 ? 'dark' : COPPER, both: false, cut: 0.5 });
  for (const e of [-1, 1]) k.box([6.8, 6.2, 0.8], [0, y, z + e * 4.3], { paint: e > 0 ? 'accent' : 'body', both: false, cut: 0.7 });
  stood(k, [0, y - 2.2, z], [0, -1, 0], [0, 0, 1], 1, () => { k.drum([0, 0], [[0, 2.6, 2.6, 'body'], [1.2, 2.5, 2.5, 'metal'], [1.6, 1.9, 1.9, 'dark'], [2.8, 1.5, 1.5, 'lamp'], [3.1, 0.01, 0.01, 'lamp']], { stand: [0, 0], ring: 'square', both: false }); });
  k.box([2.6, 1.4, 4], [0, y + 3.2, z], { paint: 'body', both: false }); for (const s of [-1, 1]) k.rod([s * 0.8, y + 3.6, z - 1.4], [s * 0.8, y + 5.4, z - 1.4], 0.16, { seg: 5, paint: 'metal' });
}
const collarRows = (z0, z1, r, inner) => [[z0, inner, inner, 'dark'], [z0, r * 0.94, r * 0.94, 'body'], [z0 + 0.7, r, r, 'patch'], [z1 - 0.7, r, r, 'body'], [z1, r * 0.94, r * 0.94, 'dark'], [z1, inner, inner, 'soot'], [z0, inner, inner, 'soot']];
function hull(k) {
  // The old keel under the star, and what is left of her frames, burnt off short.
  const keel = armoured(k, [[-27, cutBox(6.4, 2.4, 0.8, 0, -17)], [-12, cutBox(5.4, 2, 0.8, 0, -18.4)], [12, cutBox(5.4, 2, 0.8, 0, -18.4)], [28, cutBox(6.4, 2.4, 0.8, 0, -16)]], { across: 3, long: 3.2, of: OLD, salt: 60, faces: [0, 1, 2, 3, 4, 5, 6, 7] });
  for (const s of [-1, 1]) for (let i = 0; i < 11; i++) { const z = -22 + i * 4.4, tall = 2.5 + 8 * Math.abs(i / 5 - 1) ** 1.6 * (0.7 + 0.6 * hash(i, s)), lean = 0.5; beam(k, [s * 5.2, -17.6, z], [s * (5.2 + tall * lean + 1.4), -17.6 + tall, z + (hash(i, 3) - 0.5) * 1.2], 0.4, 0.75, { w1: 0.3, h1: 0.5, up: [0, 0, 1], of: [['primer', 0.5], ['dark', 0.5]], salt: i, small: 0 }); if (i % 3 === 0) flood(k, [s * 6.2, -15.6, z + 2], [-s * 0.3, 1, 0], 0.5); }
  lights(k, keel, 2, 0.5, [-25, 26], { gap: 1.1, wide: 0.5, tall: 0.35, off: 0.3, on: 0.5 }); lights(k, keel, 6, 0.5, [-25, 26], { gap: 1.1, wide: 0.5, tall: 0.35, off: 0.3, on: 0.5, salt: 9 });
  // The collars its ribs are held in, fore and aft, with a jaw for each.
  k.drum([0, 0], collarRows(-23.6, -19.4, 9.4, 5.6), { seg: 30, both: false }); k.drum([0, 0], collarRows(19, 24.4, 9.8, 5.6), { seg: 30, both: false });
  for (const a of RIBS) rolled(k, [0, 0, 0], -a, () => {
    for (const s of [-1, 1]) { k.box([1, 3.4, 4.4], [s * 2.3, 8.6, -21], { paint: 'accent', both: false }); k.box([1.2, 3.8, 4.4], [s * 2.4, 8.4, 21], { paint: 'accent', both: false }); k.rod([s * 2.4, 9.6, 24], [s * 1.8, 13.4, 17.4], 0.4, { seg: 8, paint: 'metal' }); }
    k.rod([-2.8, 8.2, 20], [2.8, 8.2, 20], 0.9, { seg: 10, paint: 'metal' });
  });
  // The heat shield, scorched, on struts.
  loft(k, [[-26, cutBox(13.4, 13.4, 5.6)], [-24.6, cutBox(14.4, 14.4, 6)]], { paint: () => 'body', ends: ['dark', 'dark'] });
  for (let x = -6; x <= 6; x++) for (let y = -6; y <= 6; y++) { const X = x * 2.15 + (y % 2) * 0.5, Y = y * 2.1; if (Math.abs(X) + Math.abs(Y) > 21.5 || Math.abs(X) > 13.2 || Math.abs(Y) > 13.2 || Math.hypot(X, Y) < 8.6 || hash(x, y) < 0.06) continue; k.box([2, 1.95, 0.5 + 0.5 * hash(x, y)], [X, Y, -24.4], { paint: ['iron', 'keen', 'patch', 'metal'][Math.floor(hash(x, y + 9) * 4)], both: false, cut: 0.12 }); }
  bow(k); stern(k);
}
function bow(k) {
  const O = mirrored([[4, 8.4], [7.4, 6], [8.6, 0.5], [7.6, -6], [3.6, -9]]), at = (w, h, y = 0) => O.map(([a, b]) => [a * w, b * h + y]);
  const h = armoured(k, [[-55, at(0.2, 0.34, -2.4)], [-51, at(0.62, 0.6, -1.4)], [-43, at(0.95, 0.9)], [-33, at(1, 1)], [-26, at(0.94, 0.94)]], { across: 3, long: 3.4, of: OLD, salt: 80, rise: 0.2, small: 0.7 });
  for (const j of [1, 7]) { lights(k, h, j, 0.35, [-48, -27], { gap: 0.95, wide: 0.46, tall: 0.42, off: 0.28, on: 0.62 }); lights(k, h, j, 0.62, [-45, -27], { gap: 0.95, wide: 0.46, tall: 0.42, off: 0.28, on: 0.5, salt: 4 }); hazard(k, h, j, [-32.6, -30.6], [0.05, 0.95], { bar: 0.4 }); }
  for (const j of [2, 6]) louvres(k, h, j, [-41, -36], [0.2, 0.75], 6, 0.4);
  // Her house, her masts, and what the gang has stood on her.
  armoured(k, [[-39, cutBox(4.6, 1.6, 0.5, 0, 9.4)], [-29, cutBox(5.4, 1.6, 0.5, 0, 9.4)]], { of: STEEL, salt: 90, across: 2 });
  cabin(k, [7, 2.8, 6.4], [0, 12.2, -33.4], { salt: 31, paint: 'body', rows: 1, on: 0.8 }); cabin(k, [9, 2, 3], [0, 14.5, -34.6], { salt: 32, paint: 'patch', on: 0.9 }); cabin(k, [3.4, 2.4, 5], [-3.4, 12, -28.6], { salt: 33, paint: 'iron' });
  k.rod([1.6, 15, -32], [1.6, 24, -30.6], 0.24, { r1: 0.06, seg: 5, paint: 'metal' }); k.box([4, 0.16, 0.2], [1.6, 20, -31.2], { paint: 'metal', both: false }); k.box([0.5, 0.5, 0.5], [1.6, 24, -30.6], { paint: 'lamp', both: false });
  mainGun(k, [0, 8, -44.5], [0, 1, -0.06], { r: 2.5, yaw: 0.2, pitch: 0.16, square: true }); mainGun(k, [0, -9, -36], [0, -1, 0], { r: 2.3, yaw: 0.2, pitch: 0.1 });
  for (const s of [-1, 1]) { tinyGun(k, [s * 7.4, 6.6, -28.4], [s * 0.7, 1, 0], s * 0.5, 1.2); tinyGun(k, [s * 6.6, 6.2, -47], [s * 0.7, 1, 0], s * 0.2, 1.1);
    for (const [x, y] of [[9, 9], [12.4, 3], [12.4, -6]]) k.rod([s * x * 0.62, y * 0.8, -31], [s * x, y, -25.6], 0.42, { seg: 6, paint: 'metal' });
    cable(k, [s * 3, 14.6, -31], [s * 5.4, 12.6, -25.4], 0.3, [0, -1, 0], { r: 0.13 }); pipes(k, [[s * 8.4, -3, -27], [s * 9.4, -8, -24.6], [s * 7.6, -13.4, -18]], 0.32, 3); }
}
function stern(k) {
  const core = armoured(k, [[24, cutBox(7, 7, 2.4)], [32, cutBox(8.2, 8.2, 2.8)], [41, cutBox(8.2, 8.2, 2.8)], [46, cutBox(6.4, 6.4, 2.2)]], { across: 3, long: 3, of: STEEL, salt: 120, faces: [0, 2, 4, 6] });
  for (const j of [0, 2, 4, 6]) { louvres(k, core, j, [33, 39.5], [0.3, 0.7], 8, 0.45); lights(k, core, j, 0.15, [25, 44], { gap: 1.2, wide: 0.5, tall: 0.4, off: 0.3, on: 0.4, salt: j }); }
  for (let i = 0; i < 4; i++) rolled(k, [0, 0, 0], (i / 4) * TAU, () => { k.drum([0, 0], [[25.4, 0.01, 0.01, 'dark'], [25.4, 0.01, 0.01, 'dark']], { both: false }); k.rod([0, 9.4, 25], [0, 9.6, 31.4], 1.9, { seg: 14, paint: i % 2 ? 'iron' : 'patch' }); for (const z of [26.6, 29.8]) k.rod([0, 9.44, z], [0, 9.46, z + 0.5], 2.1, { seg: 14, paint: 'accent' }); });
  for (const [x, y, r] of [[0, 3.4, 2.9], [-3.2, -2.2, 2.7], [3.2, -2.2, 2.7]]) k.bell([x, y, 50.6], r, r, { still: true, both: false, long: 1.3 });
  for (const s of [-1, 1]) { k.box([4.4, 1.8, 3], [s * 7.6, -15.6, 25], { paint: 'accent', both: false }); k.drum([s * 11.6, -15.6], [[17, 0.01, 0.01, 'body'], [17, 1.6, 1.6, 'body'], [19, 2.8, 2.8, s > 0 ? 'iron' : 'primer'], [29, 3, 3, 'dark'], [30, 2.6, 2.6, 'dark'], [30, 0.01, 0.01, 'dark']], { seg: 18, both: false }); k.bell([s * 11.6, -15.6, 33], 2.6, 2.6, { still: true, both: false, long: 1.2 }); }
}
/** The four vanes that carry its heat off, in an X. */
function vanes(k) {
  for (let i = 0; i < 4; i++) rolled(k, [0, 0, 0], TAU / 8 + (i / 4) * TAU, () => {
    const at = (u, v) => [0, mix(8, 29 - (i % 2) * 3, u), mix(mix(27, 45, u), mix(45, 57, u), v)], n = 9, short = i === 2 ? 0.62 : 1; // one is broken off
    for (let j = 0; j < n; j++) { const v0 = (j + 0.08) / n, v1 = (j + 0.8) / n, end = short * (hash(i, j) > 0.9 ? 0.75 : 1), a = at(0, (v0 + v1) / 2), b = at(end, (v0 + v1) / 2), wide = (at(0.5, v1)[2] - at(0.5, v0)[2]) / 2; stood(k, a, [1, 0, 0], b.map((v, c) => a[c] - v).map((v) => v), 1, () => { const l = Math.hypot(b[1] - a[1], b[2] - a[2]); const h = loft(k, [[-0, cutBox(wide, 0.34, 0.1)], [l, cutBox(wide, 0.2, 0.08)]], { paint: () => 'dark', ends: ['dark', 'dark'] }); for (const f of [0, 4]) for (let q = 0; q < 8; q++) panel(k, h, f, [l * (q / 8) + 0.12, l * ((q + 1) / 8) - 0.12], [0.1, 0.9], { rise: 0.08, paint: q < 2 ? 'lamp' : q < 4 + (j % 2) ? 'vein' : 'body' }); }); }
    for (const v of [0, 1]) beam(k, at(0, v), at(short, v), 0.6, 0.8, { w1: 0.4, h1: 0.5, up: [1, 0, 0], of: STEEL, salt: i * 3 + v });
    if (short === 1) beam(k, at(1, 0), at(1, 1), 0.5, 0.6, { up: [1, 0, 0], of: [['accent', 0.7], ['dark', 0.3]], salt: i });
  });
}

// ---------- the star ----------

const VERT = 'varying vec3 vP, vN, vV; void main() { vP = position; vec4 m = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix * m; }';
/** The star itself: cells of white heat with darker lanes, brighter spots, a ragged skin of fire over it, and loops of it standing out. */
function star() {
  const g = new THREE.Group(), uTime = { value: 0 }, uWild = { value: 0 };
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(STAR, 24), new THREE.ShaderMaterial({ toneMapped: false, uniforms: { uTime, uWild }, vertexShader: VERT, fragmentShader: `${NOISE_GLSL} varying vec3 vP, vN, vV; uniform float uTime, uWild;
    void main() { vec3 p = vP * 0.34; vec3 q = p + 0.7 * vec3(fbm(p + uTime * 0.05, 3), fbm(p + 4.0, 3), fbm(p + 9.0, 3)); float cell = 1.0 - abs(fbm(q * 1.5, 4)) * 2.6, slow = fbm(q * 0.6 + 3.0, 3), rim = 1.0 - max(dot(vN, vV), 0.0);
      float heat = clamp(0.52 + 0.42 * cell + 0.75 * slow, 0.0, 1.35); vec3 c = mix(vec3(0.42, 0.05, 0.01), vec3(1.0, 0.34, 0.05), smoothstep(0.1, 0.6, heat)); c = mix(c, vec3(1.0, 0.82, 0.48), smoothstep(0.55, 1.1, heat)); c += vec3(1.0, 0.4, 0.1) * pow(rim, 2.5) * 0.9; gl_FragColor = vec4(c * (0.62 + 0.3 * uWild), 1.0); }` }));
  const skin = new THREE.Mesh(new THREE.IcosahedronGeometry(STAR * 1.32, 20), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.BackSide, uniforms: { uTime, uWild }, vertexShader: VERT, fragmentShader: `${NOISE_GLSL} varying vec3 vP, vN, vV; uniform float uTime, uWild;
    void main() { float edge = abs(dot(vN, vV)), n = fbm(normalize(vP) * 5.0 + uTime * 0.2, 4); float k = pow(edge, 2.2) * (0.9 + 1.5 * n); gl_FragColor = vec4(mix(vec3(1.0, 0.25, 0.04), vec3(1.0, 0.7, 0.3), edge) * max(k, 0.0) * 0.55, 1.0); }` }));
  g.add(ball, skin);
  const M = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, vertexColors: true });
  for (let i = 0; i < 9; i++) { // loops of fire
    const a = new THREE.Vector3(hash(i, 1) - 0.5, hash(i, 2) - 0.5, hash(i, 3) - 0.5).normalize(), b = a.clone().applyAxisAngle(new THREE.Vector3(hash(i, 4) - 0.5, hash(i, 5) - 0.5, hash(i, 6) - 0.5).normalize(), 0.45 + 0.4 * hash(i, 7)), m = a.clone().add(b).normalize(), top = STAR * (1.25 + 0.5 * hash(i, 8));
    for (let s = 0; s < 3; s++) { const c = new THREE.CatmullRomCurve3([a.clone().multiplyScalar(STAR * 0.97), a.clone().lerp(m, 0.35).normalize().multiplyScalar(mix(STAR, top, 0.7) + s * 0.3), m.clone().multiplyScalar(top + s * 0.55), b.clone().lerp(m, 0.35).normalize().multiplyScalar(mix(STAR, top, 0.7) + s * 0.3), b.clone().multiplyScalar(STAR * 0.97)]), t = new THREE.TubeGeometry(c, 40, 0.16 - s * 0.03, 6), col = new Float32Array(t.attributes.position.count * 3); for (let q = 0; q < col.length / 3; q++) col.set([0.95, 0.36 - s * 0.08, 0.1 - s * 0.03], q * 3); t.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.add(new THREE.Mesh(t, M)); }
  }
  g.userData.tick = (t, wild) => { uTime.value = t; uWild.value = wild; };
  return g;
}

const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
export const STARSHIP = {
  name: 'the caged star', origin: true, unit: 8, radius: 60, paints: { ...PAINTS, mark: 0xb06a38, lamp: 0xff7424 }, travel: { open: [0, 1] },
  pieces: {
    body: { draw: hull }, vanes: { draw: vanes, on: 'body', paints: { lamp: 0xb03410, vein: 0x5e1608 } }, star: { object: star, on: 'body' },
    ...Object.fromEntries(RIBS.map((_, i) => [`rib${i}`, { draw: (k) => rib(k, i), on: 'body' }])),
    glare: { object: lampOf(0xff8038, 15, 0), on: 'body' }, aft: { object: lampOf(0xff5020, 10, 330, [0, 0, 47]), on: 'body' },
  },
  /** `open`: how far each rib stands away (one number, or five); `lost`: those shot off; `swell`: how large the star has grown. */
  pose({ open = 0, lost = [], swell = 1, time = 0, wild = 0 }, p) {
    RIBS.forEach((a, i) => { const r = p[`rib${i}`], u = Array.isArray(open) ? open[i] : open; r.visible = !lost.includes(i); r.position.set(Math.sin(a) * HINGE[0], Math.cos(a) * HINGE[0], HINGE[1]); r.quaternion.setFromAxisAngle(Z, -a).multiply(new THREE.Quaternion().setFromAxisAngle(X, clamp(u) * 0.95)); });
    p.star.scale.setScalar(swell); p.star.children[0].userData.tick(time, wild);
  },
};
