// The wild needlefin and the husk (the Bloom's growth on a wreck), two ways each, beside today's: for the owner to pick from.
//   npm run round -- docs/mockups/refresh-two/creatures.js <out> (ONLY=needlefin or ONLY=husk: the one sheet)
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { pickPalette } from '../../../src/gen/palettes.js';
import { planShip } from '../../../src/gen/shipplan.js';
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { BONE, DARK, HORN, IVORY, LIGHT, PLUM, each, hash, mix, round, shellwork, turnAbout } from '../../../src/gen/shipkit/shellparts.js';
import { finGeometry } from '../../../src/render/needlefins.js';
import { buildKitShip } from '../../../src/render/kitship.js';
import { shellPaints } from '../../../src/render/shellcoat.js';
import { buildShipMesh } from '../../../src/render/ships.js';
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';

const ACID = 0x86e010, Q = 0.1, { sin, cos, PI } = Math; // each is drawn ten units to its radius, nose at -z
const SIDES = [-1, 1], PLATE = { 'fin a': 2, 'fin b': 3, 'husk a': 5, 'husk b': 3 };

// ---------- the needlefin: one mesh, nothing of it moves but a bend down its length ----------
/** A blade: a flat horn from `a` by `b` to its point `c`, `w` broad along `side`. */
const blade = (s, a, b, c, w, paint, side = [0, 0, 1], rows = 2) => s.horn([a, b, c], [[w * 0.75, 0.12], [w, 0.1], [0.02, 0.02]], { side, n: 4, rows, paint, tip: null });

/** A: today's brood form in shell: a slim plated body under a crest of raked spines, a keel, swept side blades and a sting astern; no fish's tail. */
function finA(s) {
  s.horn([[0, 0, -5.6], [0, 0.15, -2.6], [0, 0, 2.6], [0, 0, 8]], [[0.45, 0.5], [1.0, 1.3], [0.62, 0.85], [0.1, 0.14]], { n: 6, rows: 5, tip: null, paint: (u) => (u < 0.5 ? BONE : PLUM) });
  s.horn([[0, 0, -5.2], [0, -0.1, -8], [0, 0, -11]], [[0.45, 0.45], [0.2, 0.2], [0.02, 0.02]], { n: 4, rows: 2 });
  for (const x of SIDES) {
    s.horn([[x * 0.85, 0.1, -4], [x * 1.05, 0.1, -1.6], [x * 0.78, 0, 2.2], [x * 0.35, 0, 6]], [[0.02, 0.02], [0.2, 0.36], [0.16, 0.26], [0.02, 0.02]], { n: 3, rows: 3, paint: LIGHT, tip: null });
    s.horn([[x * 0.42, 0.34, -5.3], [x * 0.72, 0.5, -4.3], [x * 0.7, 0.5, -3.6]], [[0.03, 0.03], [0.24, 0.24], [0.03, 0.03]], { n: 4, rows: 2, paint: LIGHT, tip: null });
    blade(s, [x * 0.7, -0.2, -2.4], [x * 3.1, -0.5, -0.6], [x * 5.6, -0.2, 3.2], 0.95, BONE);
    blade(s, [x * 0.6, -0.3, -0.4], [x * 2.2, -0.7, 1.4], [x * 3.5, -0.7, 4.8], 0.8, PLUM);
  }
  for (const [z, h, w, paint] of [[-3.4, 2.6, 0.5, BONE], [-2.1, 4.2, 0.6, PLUM], [-0.6, 5.2, 0.65, BONE], [1.1, 4.3, 0.6, PLUM], [2.8, 3.0, 0.5, BONE]]) blade(s, [0, 0.5, z], [0, h * 0.72, z + 1.1], [0, h, z + 4.6], w, paint);
  blade(s, [0, -0.5, -1.2], [0, -1.9, 0.6], [0, -2.5, 5.2], 0.6, PLUM);
  s.horn([[0, 0, 7.2], [0, 0.25, 9.4], [0, -0.2, 12.4]], [[0.16, 0.2], [0.14, 0.16], [0.02, 0.02]], { n: 3, rows: 2 }); // its sting
  for (const x of SIDES) blade(s, [x * 0.15, 0, 6], [x * 1.3, 0.2, 7.2], [x * 1.7, 0.1, 10.2], 0.34, BONE);
}

/** B: a hard shell: two long wing cases ajar over its light, a pair of needles for a mouth, long needles swept back under it. No fin and no leg. */
function finB(s) {
  s.horn([[0, 0, -4.4], [0, 0.1, 0], [0, 0, 7.4]], [[0.5, 0.45], [1.15, 0.85], [0.08, 0.08]], { n: 5, rows: 3, paint: LIGHT, tip: null });
  s.horn([[0, 0.1, -7], [0, 0.35, -5], [0, 0.3, -2.8]], [[0.1, 0.08], [0.85, 0.62], [1.1, 0.95]], { n: 5, rows: 2, tip: null, paint: PLUM });
  for (const x of SIDES) {
    const W = (v) => 2.35 * sin(PI * Math.min(1, 0.16 + 0.84 * v) ** 0.72) + 0.1;
    s.plate((u, v) => { const g = 0.06 + 1.85 * u, w = W(v); return [x * (0.12 + 1.5 * v * v + w * sin(g)), 0.25 + 0.9 * v + 0.82 * w * cos(g), mix(-4.4, 9.2 - 2.4 * u, v)]; }, { nu: 2, nv: 3, t: 0.28, out: [x, 1, 0], paint: (u) => (u > 0.72 ? PLUM : BONE) });
    s.horn([[x * 0.55, -0.1, -5], [x * 1.25, -0.25, -7.8], [x * 0.22, -0.2, -11.4]], [[0.34, 0.3], [0.24, 0.22], [0.02, 0.02]], { n: 4, rows: 3 });
    s.horn([[x * 0.35, 0.6, -6], [x * 0.78, 0.75, -5], [x * 0.9, 0.7, -4]], [[0.03, 0.03], [0.26, 0.24], [0.03, 0.03]], { n: 4, rows: 2, paint: LIGHT, tip: null });
    for (const [z, r, y] of [[-2.4, 3.9, -1.5], [0.6, 3.0, -2.3]]) s.horn([[x * 0.6, -0.4, z], [x * r * 0.8, y * 0.72, z + 2.0], [x * r, y, z + 7.6]], [[0.34, 0.3], [0.3, 0.2], [0.02, 0.02]], { n: 4, rows: 3, paint: (u, v) => (v < 0.4 ? PLUM : BONE) });
  }
}

// ---------- the husk, `c` of the way over its wreck (the wreck's nose at -z), 0 to 1 ----------
/** A: a bud of plates wound shut round the wreck from its stern, hooked at the lips, rooted in it by needles. */
const huskA = (c) => (s) => s.within(turnAbout([0, 0, 0], [1, 0, 0], -PI / 2), () => {
  const top = mix(-1, 9.4, c), Y = (v) => mix(-8.4, top, v), lip = mix(4.6, 1.7, c);
  s.core([0, mix(-6, -2.6, c), 0], [mix(2.4, 3.9, c), mix(3, 6.4, c), mix(2.4, 3.9, c)], { nu: 12, nv: 6, flow: 0.8 });
  each(5, (a) => s.leaf(a, [[1.2, Y(0)], [4.0, Y(0.25)], [5.0, Y(0.55)], [4.0, Y(0.8)], [lip * 0.8, Y(0.97)]], [0.2, 0.34, 0.34, 0.26, 0.03], { twist: 1.25, nu: 2, nv: 6, t: 0.3, keel: 0.3, paint: PLUM, rim: HORN, flow: [0.2, 1] }), 0.5);
  each(5, (a, i) => {
    const q = 1 + 0.08 * (hash(i, 3) - 0.5), y = (v) => Y(v) + 1.4 * (hash(i, 5) - 0.5) * v;
    s.leaf(a, [[1.5, y(0) - 0.5], [4.8 * q, y(0.22)], [6.3 * q, y(0.5)], [5.3 * q, y(0.78)], [lip, y(1)]], [0.22, 0.5, 0.53, 0.43, 0.04], { twist: 1.25, nu: 4, nv: 7, t: 0.5, keel: 1.1, flow: [0.1, 1], paint: (u, v) => (v < 0.22 || u < 0.12 ? PLUM : BONE) });
    for (const [v, l] of [[0.34, 2.1], [0.56, 2.7], [0.76, 2.0]]) { const g = a + 1.25 * v, r = 6.6 * q * (1 - 1.7 * (v - 0.5) ** 2), p = y(v); s.horn([round(g, r - 0.5, p), round(g + 0.05, r + l * 0.55, p + 0.7), round(g + 0.1, r + l * 0.75, p + l * 1.15)], [[0.5, 0.8], [0.34, 0.5], [0.02, 0.02]], { n: 4, rows: 3, side: [cos(g), 0, sin(g)], paint: HORN }); }
  });
  each(7, (a, i) => { const l = 3.6 + 3.2 * hash(i, 8), r = 2.2 + 2.4 * hash(i, 9); s.horn([round(a, 1.1, -7.6), round(a + 0.3, r + 0.6, -9.2), round(a + 0.7, r, -9.6 - l)], [[0.5, 0.5], [0.3, 0.3], [0.02, 0.02]], { n: 4, rows: 4, paint: i % 2 ? PLUM : BONE }); }, 0.3);
});

/** B: a cage: a ridge of shell along the wreck's back, its ribs closing round it like fingers, lit cups crusting where they root. */
const huskB = (c) => (s) => {
  const N = 7, Z = (i) => mix(-7.2, 7.6, i / (N - 1)), back = (z) => 3.5 - 0.035 * z * z, grown = (i) => Math.min(1, Math.max(0.12, c * 1.7 - 0.1 * (N - 1 - i)));
  s.core([0, 2.0, 0.6], [2.3, 1.1, 6.0], { nu: 10, nv: 5, flow: 0.7 });
  for (let i = 0; i < N; i++) {
    const g = grown(i), z = Z(i), y = back(z), size = 0.72 + 0.5 * sin((PI * (i + 0.6)) / N), far = 6.6 * size;
    s.plate((u, v) => { const x = 2 * u - 1, r = (2.9 + 0.7 * (1 - v)) * size; return [sin(x * 1.25) * r, y - 2.2 * size + cos(x * 1.25) * r * 1.02 + 0.8 * Math.max(0, 1 - Math.abs(x) * 2) + 0.9 * (1 - v), z - 1.1 + 2.9 * v - 1.1 * Math.abs(x)]; }, { nu: 6, nv: 2, t: 0.34, out: [0, 1, 0], flow: i / N, paint: (u) => (u < 0.2 || u > 0.8 ? PLUM : i % 2 ? IVORY : BONE) });
    s.horn([[0, y + 0.6, z - 0.4], [0, y + 1.9 * size, z + 0.5], [0, y + (2 + 1.9 * g) * size, z + 2.5]], [[0.34, 0.8], [0.26, 0.55], [0.02, 0.02]], { n: 4, rows: 3, paint: HORN });
    for (const x of SIDES) {
      const t = g * (0.88 + 0.12 * hash(i, x + 4)), arc = (q) => { const a = 0.75 + 2.25 * q * t; return [x * sin(a) * far * (1 - 0.1 * q), y - 3.4 * size + cos(a) * far * 0.9, z + 0.9 * sin(3 * q + i) - 0.8 * q]; };
      s.horn([arc(0), arc(0.25), arc(0.5), arc(0.75), arc(1)], [[0.75, 0.62], [0.6, 0.52], [0.66, 0.5], [0.42, 0.36], [0.02, 0.02]], { side: [0, 0, 1], n: 5, rows: 8, paint: (u, v) => (v < 0.22 ? PLUM : BONE) });
      const k = arc(0.5); s.horn([k, [k[0] * 1.16, k[1] + 0.5, k[2] + 0.6], [k[0] * 1.22, k[1] + 1.2, k[2] + 1.9]], [[0.34, 0.34], [0.22, 0.22], [0.02, 0.02]], { n: 3, rows: 2, paint: HORN });
    }
  }
  const cups = [[2.7, 2.6, -3.6, 1.2], [3.5, 1.5, -1.2, 1.5], [3.1, 2.3, 2.1, 1.25], [-2.9, 2.3, -0.2, 1.5], [-3.4, 1.2, 2.8, 1.2], [-2.3, 2.9, 4.7, 1.0], [2.2, 2.6, 5.2, 1.0]];
  for (const [i, [x, y, z, r]] of cups.entries()) if (i < 2 + 6 * c) {
    const way = new THREE.Vector3(x, y * 0.8, z * 0.15).normalize(), m = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way)).setPosition(x, y, z);
    s.within(m, () => { s.core([0, 0.75 * r, 0], [0.62 * r, 0.55 * r, 0.62 * r], { nu: 8, nv: 4, flow: 1 }); each(5, (a, j) => s.leaf(a, [[1.35 * r, -0.5], [1.15 * r, 0.7 * r], [0.72 * r, (1.3 + 0.4 * hash(i, j)) * r]], [0.64, 0.56, 0.16], { nu: 1, nv: 2, t: 0.16, lap: 0.12, paint: j % 2 ? HORN : BONE })); });
  }
};

// ---------- as the studio stands them ----------
const DRAW = { 'fin a': finA, 'fin b': finB, 'husk a': huskA(1), 'husk a half': huskA(0.35), 'husk b': huskB(1), 'husk b half': huskB(0.3) };
const made = new Map();
function grown(name, radius) {
  const size = PLATE[name.replace(' half', '')], k = createKit({ fine: true }), s = shellwork(k, { size, unit: 1 / Q });
  s.within(new THREE.Matrix4().makeScale(Q, Q, Q), () => DRAW[name](s));
  const { object } = buildKitShip(k, { palette: { ...pickPalette(createRng(1), 'creature', 'rider'), rim: 0x3c2a44, fill: 0.34 }, radius: 1, paints: shellPaints(ACID), shell: { inner: ACID, size: size * Q } });
  object.scale.setScalar(radius);
  return object;
}
const TODAY = {
  fin: () => new THREE.Mesh(finGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.3, emissive: 0xffa000, emissiveIntensity: 0.15 })),
  brood: () => { const r = createRng(2), m = buildShipMesh(planShip(r, 'needlefin', 1), pickPalette(r, 'creature', 'rider'), {}); return m.group ?? m; },
  husk: () => { const r = createRng(5), m = buildShipMesh(planShip(r, 'husk', 1), pickPalette(r, 'creature', 'husk'), {}); m.userData?.setGlow?.(0.8); return m.group ?? m; },
};
const thing = (name, radius) => { if (name in DRAW) return grown(name, radius); const o = TODAY[name](); o.scale.multiplyScalar(radius); return o; };
export const trianglesOf = (o) => { let n = 0; o.traverse((m) => { if (m.isMesh) n += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3; }); return n; };

/** Twenty as they turn together: along a bend, each banked into it and bent down its length as the shader would. */
function shoal(name) {
  const all = new THREE.Group(), one = thing(name, 1);
  for (let i = 0; i < 20; i++) {
    const o = i ? one.clone() : one, hold = new THREE.Group(), g = -0.55 + 1.5 * (i / 19) + 0.12 * (hash(i, 1) - 0.5), R = 26 + 9 * (hash(i, 2) - 0.5);
    hold.position.set(R * sin(g) - 8, 9 * (hash(i, 3) - 0.5) + 3 * g, R * cos(g) - 22);
    hold.rotation.set(0.12 * (hash(i, 4) - 0.5), g - PI / 2 + 0.16 * (hash(i, 5) - 0.5), -0.7 - 0.3 * hash(i, 6), 'YXZ');
    o.scale.setScalar(1.25); hold.add(o); all.add(hold);
  }
  return all;
}
const held = (name, object) => ({ name, pieces: { body: { object } }, pose() {} });
const wreck = ALL.find((m) => m.name === 'dart hegemony');
export const MODELS = [...['fin', 'fin a', 'fin b', 'brood', 'husk', ...Object.keys(DRAW).filter((n) => n.startsWith('husk'))].map((n) => held(n, () => thing(n, n.startsWith('husk') ? 10 : 1))), ...['fin', 'fin a', 'fin b'].map((n) => held(`shoal ${n}`, () => shoal(n))), wreck];

const place = 'space', only = globalThis.process?.env.ONLY ?? 'needlefin';
const view = (things, label, eye, more = {}) => ({ label, place, things, eye, look: [0, 0, 0], fov: 32, clear: true, ...more });
const EYES = [[4.05, 1.5, -1.5], [4.4, 0.7, 0.5], [1.6, 1.5, 4.1]];
const fin = (model, label) => EYES.map((eye, i) => view([{ model, at: [0, 0, 0] }], i ? '' : label, eye));
const shoalOf = (n, label) => view([{ model: `shoal ${n}`, at: [0, 0, 0] }], label, [0, 9, 50], { fov: 32 });
const husk = (n) => (n === 'husk' ? [{ model: n, at: [0, 0, 0] }] : [{ model: n, at: [0, 0, 0] }, { model: wreck.name, at: [0, n.startsWith('husk b') ? -1.6 : 0, n.startsWith('husk b') ? 0 : -1], scale: n.startsWith('husk b') ? 2.1 : 1.7, state: { burn: 0 } }]);
const growth = (n, label, k = 1) => EYES.map((eye, i) => view(husk(n), i ? '' : label, eye.map((v) => v * 9.5 * k)));
const SHEETS = {
  needlefin: [
    { title: 'Needlefin: close, side, from behind', height: 330, font: 34, shots: [...fin('fin', 'Today').slice(0, 2), view([{ model: 'brood', at: [0, 0, 0] }], 'Your own brood’s, in wild colours', EYES[0])] },
    { height: 400, font: 34, shots: fin('fin a', 'A  Crest of spines') }, { height: 400, font: 34, shots: fin('fin b', 'B  Hard split shell') },
    { title: 'A shoal of twenty turning, 50 away, enlarged', height: 430, font: 34, shots: [shoalOf('fin', 'Today'), shoalOf('fin a', 'A'), shoalOf('fin b', 'B')] },
  ],
  husk: [
    { title: 'Husk: the growth on a wreck. Close, side, from behind', height: 330, font: 34, shots: growth('husk', 'Today') },
    { height: 430, font: 34, shots: growth('husk a', 'A  Bud wound round it') }, { height: 430, font: 34, shots: growth('husk b', 'B  Cage of ribs') },
    { title: 'Just begun; and 150 away, about to rise', height: 360, font: 34, shots: [...['a', 'b'].map((n) => view(husk(`husk ${n} half`), `${n.toUpperCase()} just begun`, EYES[0].map((v) => v * 9.5))), ...['husk', 'husk a', 'husk b'].map((n) => view(husk(n), { husk: 'Today', 'husk a': 'A', 'husk b': 'B' }[n], [128, 45, -62], { fov: 50, zoom: 2 }))] },
  ],
};
export const ROUND = { place, wide: 1800, rows: SHEETS[only] };
