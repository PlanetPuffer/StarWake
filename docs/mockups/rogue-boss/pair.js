// 4. The pair on the line: two raiders of one gang that fly as one, a cutting cable of white-hot wire strung between them. The reel
// ship is broad in the shoulders, its great winch lying flat between them with an arm that swings round it; the blade ship is narrow
// and deep, a hot-edged keel under it and a yoke round its waist that the line's claw is locked in. And the line.
import * as THREE from 'three';
import { tinyGun } from '../../../src/gen/capitals/works.js';
import { mirrored } from '../../../src/gen/warships/ringwork.js';
import { mainGun, smallGun } from '../capital-look/parts.js';
import { PAINTS, TAU, armoured, beam, cabin, cable, cutBox, flood, hash, hazard, lampOf, lights, loft, louvres, mix, panel, pipes, stood } from './parts.js';

const BLACK = [['body', 0.82], ['dark', 0.13], ['patch', 0.05]], REEL = [['body', 0.78], ['dark', 0.14], ['patch', 0.08]], KNIFE = [['body', 0.82], ['dark', 0.14], ['patch', 0.04]];
const RUST = [['primer', 0.66], ['patch', 0.2], ['dark', 0.14]], PALE = [['iron', 0.78], ['keen', 0.08], ['dark', 0.14]];

// ---------- flat things stood on edge ----------

/** An outline of [y, z] stood on edge at `x`, `thick` through. */
export const slab = (k, outline, x, thick, o = {}) => k.turned(([a, b, c]) => [x - b, a, c], () => k.sheet(outline, 0, thick, o));
/** Where `outline` is crossed at height `y`: its first z and its last. */
const across = (outline, y) => { const z = []; outline.forEach(([a, p], i) => { const [b, q] = outline[(i + 1) % outline.length]; if ((a <= y) !== (b <= y)) z.push(p + ((q - p) * (y - a)) / (b - a)); }); return z.length > 1 ? [Math.min(...z), Math.max(...z)] : null; };
/** Plates over both faces of a slab, in strakes that follow its edges. */
export function tiles(k, outline, x, thick, { tall = 2.6, long = 4.2, of = BLACK, salt = 0, rise = 0.22, gone = 0.05 } = {}) {
  const ys = outline.map(([y]) => y), lo = Math.min(...ys), n = Math.round((Math.max(...ys) - lo) / tall), step = (Math.max(...ys) - lo) / n;
  for (let s = 0; s < n; s++) {
    const [y0, y1] = [lo + s * step + 0.06, lo + (s + 1) * step - 0.06], a = across(outline, y0 + 0.05), b = across(outline, y1 - 0.05);
    if (!a || !b) continue;
    const m = Math.max(1, Math.round(((a[1] - a[0]) + (b[1] - b[0])) / 2 / long)), at = (r, u) => mix(r[0] + 0.12, r[1] - 0.12, u);
    for (let i = 0; i < m; i++) {
      const u = (j) => (j <= 0 ? 0 : j >= m ? 1 : (j + (hash(j, salt + s) - 0.5) * 0.6) / m), [u0, u1] = [u(i), u(i + 1)], g = 0.05;
      if (hash(i, salt + s * 3) < gone) continue;
      let v = hash(i * 3 + 1, salt + s * 7), paint = of[0][0]; for (const [name, share] of of) { if (v < share) { paint = name; break; } v -= share; }
      const q = [[y0, at(a, u0) + g], [y0, at(a, u1) - g], [y1, at(b, u1) - g], [y1, at(b, u0) + g]]; if (q[1][1] - q[0][1] < 0.3 && q[2][1] - q[3][1] < 0.3) continue;
      for (const f of [-1, 1]) slab(k, q, x + f * (thick / 2 + rise * 0.3), rise * (0.9 + 0.5 * hash(i, s)), { paint, cut: 0.06 });
    }
  }
}
/** The band along an edge ([[y, z], ...]), `wide` in from it on the side of `inner`. */
const band = (edge, inner, wide) => [...edge, ...edge.toReversed().map(([y, z]) => { const d = [inner[0] - y, inner[1] - z], l = Math.hypot(...d); return [y + (d[0] / l) * wide, z + (d[1] / l) * wide]; })];

// ---------- the reel ship ----------

const AXLE = -1; // where the winch's axle stands
export const REACH = 23.5; // from it to the arm's mouth
const upper = (w, h) => mirrored([[3.6, 10.6], [10.6, 9], [16.4, 5.6], [15.4, 3.5]].map(([x, y]) => [x * w, 3.5 + (y - 3.5) * h]));
const lower = (w, h) => mirrored([[14, -3.5], [13.8, -5], [8.4, -8.6], [2.8, -9.6]].map(([x, y]) => [x * w, -3.5 + (y + 3.5) * h]));
const neck = (w, h, y = 0) => mirrored([[1.7, 3.8], [4.7, 2.5], [5.9, -0.6], [4.2, -4.2], [1.5, -5.2]].map(([a, b]) => [a * w, b * h + y]));
function reelHull(k) {
  // Her shoulders: a hood over the winch and a jaw under it, open on both flanks.
  const hood = armoured(k, [[-18, upper(0.52, 0.5)], [-12, upper(0.9, 0.86)], [-3, upper(1, 1)], [7, upper(0.96, 0.98)], [15, upper(0.62, 0.72)]], { across: 3, long: 3.4, of: REEL, salt: 4, rise: 0.24, small: 0.7, faces: [0, 1, 5, 6, 7] });
  const jaw = armoured(k, [[-16, lower(0.5, 0.6)], [-10, lower(0.88, 0.94)], [6, lower(0.94, 1)], [15, lower(0.6, 0.76)]], { across: 2, long: 3.6, of: REEL, salt: 24, rise: 0.22, small: 0.5, faces: [1, 2, 3, 4, 5] });
  for (const j of [2, 4]) { hazard(k, hood, j, [-11, 6.6], [0.04, 0.96], { bar: 0.62, rise: 0.3 }); }
  for (const j of [0, 6]) { panel(k, jaw, j, [-9.4, 5.6], [0.1, 0.9], { rise: 0.26, paint: 'accent' }); }
  for (const j of [1, 5]) { louvres(k, hood, j, [7.4, 13.6], [0.12, 0.88], 9, 0.62); panel(k, hood, j, [7.6, 13.4], [0.1, 0.9], { rise: 0.12, paint: 'lamp' }); lights(k, hood, j, 0.2, [-10, 5], { gap: 1, wide: 0.42, tall: 0.34, off: 0.36, on: 0.45, salt: j }); }
  for (const j of [0, 6]) { louvres(k, hood, j, [7.6, 13.4], [0.2, 0.86], 9, 0.55); panel(k, hood, j, [7.8, 13.2], [0.18, 0.88], { rise: 0.1, paint: 'lamp' }); }
  // Plates off other ships, welded on whole; and the guards of her shoulders, swept forward.
  const weld = (h, j, z, u, paint) => { panel(k, h, j, z, u, { rise: 0.46, paint, cut: 0.1 }); panel(k, h, j, [z[0] + 0.7, z[1] - 0.7], [u[0] + 0.08, u[1] - 0.08], { rise: 0.6, paint, cut: 0.06 }); for (const e of z) for (let i = 0; i < 5; i++) k.rod(h.at(j, mix(u[0], u[1], (i + 0.5) / 5), e, 0.36), h.at(j, mix(u[0], u[1], (i + 0.5) / 5), e, 0.7), 0.16, { seg: 5, paint: 'metal' }); };
  weld(hood, 1, [-10.4, -4.2], [0.1, 0.92], 'primer'); weld(hood, 7, [-3, 4], [0.08, 0.6], 'primer'); weld(hood, 5, [-2.4, 4.4], [0.1, 0.9], 'patch'); weld(hood, 0, [0.4, 5.6], [0.3, 0.94], 'accent'); weld(jaw, 1, [-6, 0.4], [0.1, 0.9], 'primer');
  for (const s of [-1, 1]) { beam(k, [s * 13.2, 5.6, 2], [s * 17.2, 4.6, -20.4], 1.5, 2.5, { w1: 0.9, h1: 1.1, up: [0, 1, 0], of: s > 0 ? BLACK : [['primer', 0.6], ['body', 0.4]], long: 3.6, salt: 70 + s, across: 2, rise: 0.2 }); k.box([2.2, 2.5, 2], [s * 17.2, 4.6, -20.4], { paint: 'accent', both: false }); k.rod([s * 17.2, 4.6, -21], [s * 17.2, 4.6, -27], 0.5, { r1: 0.42, seg: 8, paint: 'metal' }); k.rod([s * 17.2, 4.6, -26], [s * 17.2, 4.6, -27.6], 0.7, { seg: 8, paint: 'dark' }); beam(k, [s * 8, 5, -15], [s * 15.6, 4.8, -13], 0.7, 1.2, { of: BLACK, small: 0 }); }
  // What joins hood and jaw: a heavy post before the winch and one behind it, and the axle's bosses.
  for (const [z0, z1, w] of [[-20, -14.4, 4.6], [12.6, 17, 6.2]]) armoured(k, [[z0, cutBox(w, 5.6, 1.4)], [z1, cutBox(w * 1.08, 5.8, 1.4)]], { of: BLACK, salt: 41, faces: [0, 2, 4, 6], long: 2.6 });
  k.drum([0, 0], [[9, 5.4, 5.4, 'dark'], [10.6, 5, 5, 'body'], [11.3, 4.2, 4.2, 'accent'], [11.3, 3.4, 3.4, 'metal'], [12.2, 2.6, 2.6, 'dark'], [12.2, 0.01, 0.01, 'dark']], { stand: [0, AXLE], seg: 22, both: false });
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; k.rod([Math.cos(a) * 3.8, 11.2, AXLE + Math.sin(a) * 3.8], [Math.cos(a) * 3.8, 11.7, AXLE + Math.sin(a) * 3.8], 0.34, { seg: 6, paint: 'metal' }); }
  for (const s of [-1, 1]) for (const y of [-3.2, 3.2]) k.drum([0, 0], [[y - 0.4, 12.4, 12.4, 'metal'], [y + 0.4, 12.4, 12.4, 'metal'], [y + 0.4, 11.7, 11.7, 'dark'], [y - 0.4, 11.7, 11.7, 'dark'], [y - 0.4, 12.4, 12.4, 'metal']], { stand: [0, AXLE], seg: 44, both: false }); // the rails its arm runs on
  // Her head, low between the shoulders, with two long guns laid along it.
  const head = armoured(k, [[-44, neck(0.44, 0.42, -3)], [-41, neck(0.74, 0.66, -2.7)], [-33, neck(0.98, 0.9, -2)], [-24, neck(1.1, 1.05, -1)], [-15, neck(1.16, 1.2, 0)]], { across: 2, long: 3, of: BLACK, salt: 60, rise: 0.2, small: 0.8 });
  for (const j of [1, 7]) { lights(k, head, j, 0.42, [-37, -20], { gap: 0.86, wide: 0.44, tall: 0.42, off: 0.26, on: 0.6, salt: j }); hazard(k, head, j, [-41, -38.6], [0.06, 0.94], { bar: 0.42 }); }
  cabin(k, [5.6, 2.2, 5.4], [0, 3.9, -25.6], { salt: 3, paint: 'body', on: 0.95 }); cabin(k, [3.4, 1.8, 3.6], [1.6, 5.8, -23.4], { salt: 5, paint: 'primer', on: 0.7 });
  for (const s of [-1, 1]) {
    for (const [y, z0, z1, r] of [[-1.2, -20, -47, 0.72]]) { k.box([2.5, 2.7, 9], [s * 6.8, y - 0.4, -23], { paint: s > 0 ? 'primer' : 'body', both: false }); k.rod([s * 6.8, y, z0], [s * 6.8, y, z1], r, { r1: r * 0.8, seg: 10, paint: 'metal' }); for (const z of [-30, -35, -40]) k.rod([s * 6.8, y, z], [s * 6.8, y, z - 1.6], r * 1.4, { seg: 10, paint: 'dark' }); k.rod([s * 6.8, y, z1 + 0.4], [s * 6.8, y, z1 - 2.2], r * 1.55, { seg: 10, paint: 'dark' }); k.box([1.6, 1, 1.4], [s * 5.4, y, -34], { paint: 'dark', both: false }); }
    tinyGun(k, [s * 9.2, 9, -7], [s * 0.4, 1, 0], s * 0.5, 1.3); tinyGun(k, [s * 8.4, -8.4, -6], [s * 0.5, -1, 0], s * 0.3, 1.2);
    pipes(k, [[s * 5.6, 8.8, 14], [s * 6.6, 5.4, 19], [s * 9.6, 2.6, 22]], 0.36, 3); cable(k, [s * 3, 13, 6], [s * 1.4, 9, 22], 0.6, [0, -1, 0], { r: 0.13 });
    k.box([1.8, 5.2, 3.2], [s * 13.4, 0, 10], { paint: 'dark', both: false }); k.box([1.4, 2.4, 3.8], [s * 13.9, 0, 9.8], { paint: 'accent', both: false }); // the winch's brakes
  }
  mainGun(k, [0, 9.8, -10.6], [0, 1, -0.16], { r: 2.1, yaw: 0.16, pitch: 0.14, square: true });
  // Her tail, narrow, between two engines from two navies.
  const tail = armoured(k, [[13, neck(1.16, 1.3, 0.2)], [22, neck(1.02, 1.14, 0.4)], [31, neck(0.84, 0.94, 0.6)], [35, neck(0.66, 0.74, 0.8)]], { across: 2, long: 3, of: REEL, salt: 80, small: 0.8 });
  for (const j of [1, 7]) lights(k, tail, j, 0.4, [18, 32], { gap: 1.05, wide: 0.42, tall: 0.36, off: 0.28, on: 0.4, salt: j });
  k.bell([0, 0.8, 38.6], 2.9, 2.9, { still: true, both: false, long: 1.2 });
  for (const s of [-1, 1]) {
    beam(k, [s * 4.5, 1.2, 21], [s * 11, 1.4, 25], 1.1, 3, { w1: 1, h1: 2.6, up: [0, 1, 0], of: BLACK, salt: 90 + s });
    if (s > 0) { armoured(k, [[15, cutBox(2.6, 2.9, 1, 13.4, 1.4)], [18, cutBox(4.2, 4.5, 1.4, 13.4, 1.4)], [30, cutBox(4.2, 4.5, 1.4, 13.4, 1.4)], [33, cutBox(3.4, 3.7, 1.2, 13.4, 1.4)]], { of: RUST, salt: 93, across: 2, long: 2.6 }); k.bell([13.4, 1.4, 37.6], 3.5, 3.5, { still: true, both: false, ring: 'square', long: 1.1 }); hazard(k, loft(k, [[25.4, cutBox(4.5, 4.8, 1.4, 13.4, 1.4)], [27, cutBox(4.5, 4.8, 1.4, 13.4, 1.4)]], { paint: () => 'dark' }), 2, [25.5, 26.9], [0.05, 0.95], { bar: 0.3 }); }
    else { k.drum([-13, 1.4], [[14.6, 0.01, 0.01, 'dark'], [14.6, 2.5, 2.5, 'dark'], [15.6, 3.4, 3.4, 'body'], [19, 4.2, 4.2, 'dark'], [19.5, 4.5, 4.5, 'accent'], [21, 4.5, 4.5, 'body'], [27, 4.4, 4.4, 'dark'], [27.6, 4.1, 4.1, 'patch'], [32, 3.5, 3.5, 'dark'], [32, 0.01, 0.01, 'dark']], { seg: 22, both: false }); k.bell([-13, 1.4, 37], 3.4, 3.4, { still: true, both: false, long: 1.3 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; k.rod([-13 + Math.cos(a) * 4.6, 1.4 + Math.sin(a) * 4.6, 21.6], [-13 + Math.cos(a) * 4.1, 1.4 + Math.sin(a) * 4.1, 31], 0.3, { seg: 6, paint: 'metal' }); } }
  }
  k.rod([-2.4, 9, 10], [-3.4, 19, 12.4], 0.3, { r1: 0.08, seg: 5, paint: 'metal' }); k.box([3.6, 0.18, 0.22], [-3, 15.4, 11.5], { paint: 'metal', both: false }); k.box([0.6, 0.6, 0.6], [-3.4, 19, 12.4], { paint: 'lamp', both: false }); k.rod([1.8, 9, 11], [2.2, 15.4, 12.6], 0.2, { r1: 0.06, seg: 5, paint: 'metal' });
}
/** The winch: two toothed flanges with the hot line wound between them. */
function reel(k) {
  for (const s of [-1, 1]) k.drum([0, 0], (s > 0 ? [[2.2, 5, 5, 'dark'], [2.2, 10.9, 10.9, 'metal'], [2.9, 11.1, 11.1, 'dark'], [2.9, 9.6, 9.6, 'accent'], [3.1, 8.6, 8.6, 'dark'], [3.1, 5, 5, 'dark']] : [[-3.1, 5, 5, 'dark'], [-3.1, 8.6, 8.6, 'accent'], [-2.9, 9.6, 9.6, 'dark'], [-2.9, 11.1, 11.1, 'metal'], [-2.2, 10.9, 10.9, 'dark'], [-2.2, 5, 5, 'dark']]), { stand: [0, 0], seg: 40, both: false });
  for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU, c = Math.cos(a), n = Math.sin(a); for (const s of [-1, 1]) stood(k, [c * 11.1, s * 2.55, n * 11.1], [c, 0, n], [0, 1, 0], 1, () => k.box([1.1, 0.7, 0.66], [0, 0.1, 0], { paint: i % 7 ? 'metal' : 'accent', both: false, cut: 0.1 })); }
  k.drum([0, 0], [[-2.2, 8.7, 8.7, 'dark'], [2.2, 8.7, 8.7, 'dark']], { stand: [0, 0], seg: 40, both: false });
}
/** Metal so hot that it lights itself; `bright` over white blooms. */
const hot = (hex, bright) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(bright), toneMapped: false });
/** The line as it lies on the winch, the last turns the hottest. */
const winding = () => { const g = new THREE.Group(); for (let i = 0; i < 6; i++) g.add(new THREE.Mesh(new THREE.TorusGeometry(9.2 + (i % 2) * 0.16, 0.4, 8, 64).rotateX(Math.PI / 2).translate(0, -2 + i * 0.8, 0), hot(i === 3 ? 0xffb060 : 0xff5a18, [0.8, 1.1, 1.6, 2, 1.4, 1][i]))); return g; };
/** Its arm, that runs round the winch and lets the line out ahead of it. */
function arm(k) {
  for (const y of [-2.9, 2.9]) { k.box([8.4, 1.3, 3], [0, y, -12.6], { paint: 'body', both: false }); for (const x of [-3, 3]) k.rod([x, y - 0.9, -12.4], [x, y + 0.9, -12.4], 0.8, { seg: 10, paint: 'metal' }); }
  for (const s of [-1, 1]) {
    beam(k, [s * 3.3, 0, -11.6], [s * 1.9, 0, -20.6], 0.6, 2.1, { w1: 0.5, h1: 1.4, of: [['accent', 0.62], ['body', 0.38]], long: 2, salt: s, rise: 0.14, small: 0.4 });
    k.rod([s * 3.4, 2.6, -12.4], [s * 2, 1.5, -19.6], 0.3, { seg: 6, paint: 'metal' }); k.rod([s * 3.4, -2.6, -12.4], [s * 2, -1.5, -19.6], 0.3, { seg: 6, paint: 'metal' });
    k.drum([s * 1.15, 0], [[-0.9, 0.3, 0.3, 'dark'], [-0.9, 1.3, 1.3, 'metal'], [-0.35, 1, 1, 'dark'], [0.35, 1, 1, 'metal'], [0.9, 1.3, 1.3, 'dark'], [0.9, 0.3, 0.3, 'dark']], { stand: [0, -16.4], seg: 16, both: false }); // the sheaves the line runs between
  }
  k.box([5.4, 3.6, 2.6], [0, 0, -21], { paint: 'body', both: false }); k.box([6, 1, 1.6], [0, 1.7, -21.2], { paint: 'accent', both: false }); k.box([6, 1, 1.6], [0, -1.7, -21.2], { paint: 'accent', both: false });
  k.turned(([x, y, z]) => [x, y, z - 22.2], () => k.drum([0, 0], [[-1.6, 1, 1, 'soot'], [-1.6, 1.5, 1.5, 'metal'], [-0.6, 1.9, 1.9, 'dark'], [0.4, 1.9, 1.9, 'dark']], { seg: 16, both: false }));
  for (const x of [-2.2, 2.2]) flood(k, [x, 2.7, -20.6], [0, -0.2, -1], 0.5);
  
}

// ---------- the blade ship ----------

export const WAIST = 4, CLEVIS = 18.4; // where its yoke is, and how far out the line is held
const deep = (w, h, y = 0) => mirrored([[1.3, 7], [3.3, 4.6], [4.1, 0.4], [3.4, -4.4], [1.3, -6.4]].map(([a, b]) => [a * w, b * h + y]));
const HOOK = [[-1.6, -41], [-5.4, -41.6], [-9.4, -43.6], [-13, -47], [-16.4, -52.4]], BELLY = [[-16.4, -52.4], [-18.6, -50.6], [-19.6, -42], [-18.8, -31], [-16, -19], [-11.4, -8]], EDGE = [...HOOK, ...BELLY.slice(1)], KEEL = [...EDGE, [-6, -0.4], [-2, 1], [2, -20], [2.4, -40]];
/** Its edge, kept hot. */
const edge = () => { const g = new THREE.Group(); for (const [way, bright] of [[HOOK, 2.6], [BELLY, 1.7]]) for (let i = 0; i < way.length - 1; i++) { const a = new THREE.Vector3(0, ...way[i]), b = new THREE.Vector3(0, ...way[i + 1]), d = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, d.length() + 0.1, 6), hot(0xff7a30, bright)); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); g.add(m); } return g; };
const SAIL = [[5, 7], [9.6, 14.6], [15.6, 23], [18.6, 30], [17.4, 33], [13, 32], [8.4, 28], [5, 27]];
function bladeHull(k) {
  const h = armoured(k, [[-42, deep(0.42, 0.34, 0.6)], [-38, deep(0.62, 0.52, 0.5)], [-28, deep(0.86, 0.76, 0.2)], [-14, deep(1, 0.96)], [6, deep(1.1, 1.06)], [22, deep(1.02, 1)], [31, deep(0.86, 0.86)]], { across: 2, long: 3.4, of: KNIFE, salt: 7, rise: 0.22, small: 0.75 });
  for (const j of [1, 7]) { lights(k, h, j, 0.55, [-34, -16], { gap: 0.9, wide: 0.44, tall: 0.38, off: 0.3, on: 0.45, salt: j }); louvres(k, h, j, [12, 19], [0.12, 0.86], 9, 0.5); panel(k, h, j, [12.2, 18.8], [0.1, 0.88], { rise: 0.08, paint: 'lamp' }); }
  for (const j of [2, 6]) { hazard(k, h, j, [-12, -8.6], [0.05, 0.95], { bar: 0.5 }); lights(k, h, j, 0.5, [-5, -1], { gap: 1, wide: 0.44, tall: 0.36, off: 0.3, on: 0.8 }); }
  // The keel: one great blade, its edge kept hot, and the sail aft over it.
  const inner = [-6, -26]; slab(k, KEEL, 0, 1.9, { paint: 'dark', cut: 0.6 }); tiles(k, [...band(HOOK, inner, 2.2).slice(5).toReversed(), ...band(BELLY, inner, 2.2).slice(6).toReversed().slice(1), [-6, -0.8], [-2.6, 0.4], [1, -20], [1.4, -38]], 0, 1.9, { of: [['body', 0.86], ['dark', 0.14]], salt: 5, tall: 3, long: 6, rise: 0.3, gone: 0 });
  slab(k, band(HOOK, inner, 1.8), 0, 1.5, { paint: 'keen', cut: 0.7 }); slab(k, band(BELLY, inner, 1.8), 0, 1.5, { paint: 'metal', cut: 0.7 });
  slab(k, [[-13.6, -33], [-9.4, -34], [-8.6, -24], [-12.4, -23]], 0, 2.9, { paint: 'iron', cut: 0.2 }); slab(k, [[-13.2, -20], [-9.6, -21], [-8.4, -15], [-11, -13]], 0, 2.8, { paint: 'accent', cut: 0.2 });
  for (let i = 0; i < 6; i++) { const u = i / 5, y = mix(-5.4, -7.4, u), z = mix(-30, -2, u); for (const s of [-1, 1]) { k.box([1.2, 3.6, 1.8], [s * 1.5, y + 1.4, z], { paint: i % 2 ? 'accent' : 'dark', both: false }); k.rod([s * 1.6, y + 0.4, z], [s * 2.3, y + 0.4, z], 0.5, { seg: 8, paint: 'metal' }); } }
  slab(k, SAIL, 0, 1.3, { paint: 'dark', cut: 0.4 }); tiles(k, SAIL, 0, 1.3, { of: [['body', 0.6], ['iron', 0.2], ['patch', 0.04], ['dark', 0.1]], salt: 15, tall: 2.6, long: 4 }); slab(k, band(SAIL.slice(0, 4), [9, 28], 1), 0, 1.7, { paint: 'patch', cut: 0.4 });
  // Her bridge, a slit under a brow, and the guns down her flanks.
  armoured(k, [[-22, cutBox(1.5, 0.7, 0.4, 0, 6.6)], [-18.6, cutBox(2.7, 1.5, 0.6, 0, 7.4)], [-10, cutBox(2.9, 1.6, 0.6, 0, 7.6)], [-6, cutBox(2, 1, 0.5, 0, 7)]], { of: KNIFE, salt: 33, long: 2.4 }); for (let i = -2; i <= 2; i++) k.box([0.78, 0.62, 0.2], [i * 0.96, 8, -19.2], { paint: 'vein', both: false, cut: 0 }); k.box([5.6, 0.5, 2.6], [0, 9.1, -18.4], { paint: 'accent', both: false });
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) k.box([0.14, 0.5, 0.8], [s * 2.95, 7.9, -17 + i * 1.35], { paint: 'vein', both: false, cut: 0 });
  for (const s of [-1, 1]) { k.box([2.2, 2.6, 8], [s * 4.6, 1.8, -20], { paint: s > 0 ? 'body' : 'iron', both: false }); for (const y of [1.1, 2.5]) { k.rod([s * 4.9, y, -23], [s * 4.9, y, -39], 0.42, { r1: 0.34, seg: 8, paint: 'metal' }); k.rod([s * 4.9, y, -26], [s * 4.9, y, -29.6], 0.62, { seg: 8, paint: 'dark' }); k.rod([s * 4.9, y, -38.4], [s * 4.9, y, -40], 0.6, { seg: 8, paint: 'dark' }); } }
  // Uneven behind: a pale Compact engine out on a wing to the right, a gun pod and a strut to the left.
  beam(k, [3, -1, 17], [13.4, -3.6, 22], 2.6, 0.9, { w1: 2, h1: 0.7, of: BLACK, salt: 50, across: 2 }); beam(k, [2.6, 4, 20], [12.6, -1.8, 23.4], 0.5, 0.5, { of: [['accent', 1]], small: 0 });
  armoured(k, [[8, cutBox(1.1, 1.1, 0.5, 15.6, -4)], [12, cutBox(2.7, 2.7, 1, 15.6, -4)], [25, cutBox(3.1, 3.1, 1.1, 15.6, -4)], [30, cutBox(2.4, 2.4, 0.9, 15.6, -4)]], { of: PALE, salt: 55, long: 3, faces: [0, 1, 2, 3, 4, 5, 6, 7] }); k.bell([15.6, -4, 33.6], 2.5, 2.5, { still: true, both: false, long: 1.2 });
  beam(k, [-3, 0, 16], [-10.6, 1.6, 17], 2.2, 0.8, { w1: 1.6, h1: 0.6, of: BLACK, salt: 60, across: 2 }); armoured(k, [[8, cutBox(1.2, 1.4, 0.5, -11.6, 1.8)], [11, cutBox(1.9, 2.1, 0.7, -11.6, 1.8)], [24, cutBox(1.7, 1.9, 0.6, -11.6, 1.8)]], { of: [['accent', 0.5], ['body', 0.5]], salt: 66, long: 2.4 }); for (const x of [-12.4, -10.8]) k.rod([x, 1.8, 9], [x, 1.8, -5], 0.46, { r1: 0.36, seg: 8, paint: 'metal' });
  smallGun(k, [0, 8.6, -3.6], [0, 1, 0], { r: 1.3, yaw: 0.2, pitch: 0.2 }); for (const s of [-1, 1]) tinyGun(k, [s * 3.6, -4.6, 13], [s, -0.6, 0], s * 0.3, 1.2);
  // Two great drives, one over the other, and the ring the yoke turns on.
  for (const y of [3.3, -3.1]) k.bell([0, y, 36], 3, 3, { still: true, both: false, long: 1.25 }); k.box([4.6, 1.2, 4], [0, 0.1, 32.6], { paint: 'accent', both: false });
  k.drum([0, 0], [[WAIST - 2.4, 6.6, 8.4, 'dark'], [WAIST - 2.4, 9, 9, 'body'], [WAIST - 1.6, 9.6, 9.6, 'metal'], [WAIST - 1.2, 9.6, 9.6, 'dark'], [WAIST - 1.2, 9.1, 9.1, 'dark'], [WAIST + 1.2, 9.1, 9.1, 'dark'], [WAIST + 1.2, 9.6, 9.6, 'metal'], [WAIST + 1.6, 9.6, 9.6, 'body'], [WAIST + 2.4, 9, 9, 'dark'], [WAIST + 2.4, 6.6, 8.4, 'soot'], [WAIST - 2.4, 6.6, 8.4, 'soot']], { seg: 40, both: false });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2; k.box([1.4, 1.4, 5.2], [Math.cos(a) * 9, Math.sin(a) * 9, WAIST], { paint: i % 2 ? 'dark' : 'accent', both: false, rot: [0, 0, a] }); }
}
/** The yoke, out along +y: a small winch of its own in a fork, and the claw's lock at its end. */
function yoke(k) {
  k.box([6.4, 1.6, 4.6], [0, 10.2, 0], { paint: 'body', both: false });
  for (const s of [-1, 1]) { beam(k, [s * 2.7, 10, 0], [s * 1.7, 17.4, 0], 0.55, 1.7, { w1: 0.5, h1: 1.2, up: [0, 0, 1], of: [['accent', 0.6], ['body', 0.4]], long: 2, salt: s, small: 0.3 }); k.rod([s * 3.6, 13, 0], [s * 2, 13, 0], 0.9, { seg: 10, paint: 'metal' }); k.rod([s * 3, 10.4, 2.4], [s * 1.7, 16.8, 1], 0.26, { seg: 6, paint: 'metal' }); }
  k.turned(([x, y, z]) => [z, y, -x], () => k.drum([0, 13], [[-1.9, 0.4, 0.4, 'dark'], [-1.9, 2.7, 2.7, 'metal'], [-1.4, 2.7, 2.7, 'dark'], [-1.4, 2, 2, 'dark'], [1.4, 2, 2, 'dark'], [1.4, 2.7, 2.7, 'metal'], [1.9, 2.7, 2.7, 'dark'], [1.9, 0.4, 0.4, 'dark']], { seg: 22, both: false }));
  k.box([4.6, 1.5, 3], [0, 17.2, 0], { paint: 'dark', both: false }); k.rod([-2.8, 17.4, 0], [2.8, 17.4, 0], 0.66, { seg: 10, paint: 'metal' });
}
/** The line's claw: four hooked fingers shut on what it holds, at the origin, the line coming in along +y. */
function claw(k) {
  k.drum([0, 0], [[1.2, 0.4, 0.4, 'dark'], [1.4, 1.7, 1.7, 'body'], [3.2, 1.9, 1.9, 'accent'], [3.8, 1.6, 1.6, 'dark'], [5.8, 1, 1, 'metal'], [6.4, 0.9, 0.9, 'dark'], [6.4, 0.2, 0.2, 'dark']], { stand: [0, 0], seg: 14, both: false });
  for (let i = 0; i < 4; i++) { const a = TAU / 8 + (i / 4) * TAU, c = Math.cos(a), n = Math.sin(a), p = (r, y) => [c * r, y, n * r], way = [p(1.5, 2.6), p(3.4, 1.6), p(3.5, -0.8), p(1.9, -2.7)]; for (let j = 0; j < 3; j++) { k.rod(way[j], way[j + 1], 0.72 - j * 0.12, { r1: 0.6 - j * 0.18, seg: 6, paint: j === 1 ? 'accent' : 'metal' }); k.box([1.2, 1.2, 1.2], way[j], { paint: 'dark', both: false }); } }
}

// ---------- the line ----------

const STEPS = 220, SIDES = 10, KNOTS = 60;
/** The line through points of the world: three strands laid round each other, white with heat, the light it throws, and the cutting heads threaded on it. */
function lineObject() {
  const g = new THREE.Group(), u = { uHeat: { value: 1 }, uTime: { value: 0 }, uWide: { value: 60 }, uHex: { value: new THREE.Color(0xff6a1c) }, uLit: { value: 1 } };
  const wire = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms: u, toneMapped: false,
    vertexShader: 'attribute vec2 lay; varying vec2 vLay; varying vec3 vN, vV; void main() { vLay = lay; vec4 m = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -m.xyz; gl_Position = projectionMatrix * m; }',
    fragmentShader: `uniform float uHeat, uTime; varying vec2 vLay; varying vec3 vN, vV;
      void main() { float s = fract(vLay.x * 3.0 + vLay.y * 0.075), ridge = sin(s * 3.14159), face = max(dot(normalize(vN), normalize(vV)), 0.0), seam = smoothstep(0.1, 0.4, ridge);
        float hot = uHeat * (0.82 + 0.18 * sin(vLay.y * 0.021 - uTime * 9.0)); vec3 steel = vec3(0.13, 0.12, 0.12) * (0.3 + face * ridge);
        vec3 c = mix(steel, mix(vec3(1.0, 0.24, 0.03), vec3(1.0, 0.86, 0.66), seam * (0.35 + 0.65 * face)) * (0.75 + 0.55 * hot), clamp(hot * 1.2, 0.0, 1.0)); gl_FragColor = vec4(c, 1.0); }` }));
  const halo = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms: u, toneMapped: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 ahead; attribute vec2 side; uniform float uWide; varying vec2 vS; void main() { vS = side; vec4 m = modelViewMatrix * vec4(position, 1.0); vec3 d = (modelViewMatrix * vec4(ahead, 0.0)).xyz, a = normalize(cross(d, m.xyz)); m.xyz += a * side.x * uWide; gl_Position = projectionMatrix * m; }',
    fragmentShader: 'uniform vec3 uHex; uniform float uHeat, uLit; varying vec2 vS; void main() { float x = abs(vS.x); float k = (exp(-x * 9.0) * 0.8 + 0.2 * exp(-x * 3.0)) * (1.0 - x) * smoothstep(0.0, 0.02, vS.y) * smoothstep(1.0, 0.98, vS.y); gl_FragColor = vec4(uHex * k * uHeat * uLit, 1.0); }' }));
  // A cutting head: a hard collar with four hooked teeth.
  const head = new THREE.Group(), bits = [new THREE.CylinderGeometry(1.75, 1.75, 2.6, 8), new THREE.CylinderGeometry(1.3, 1.75, 1.1, 8).translate(0, 1.8, 0), new THREE.CylinderGeometry(1.75, 1.3, 1.1, 8).translate(0, -1.8, 0)];
  const steel = new THREE.MeshStandardMaterial({ color: 0x8a8782, metalness: 0.7, roughness: 0.4, emissive: 0xff5a14, emissiveIntensity: 0.22 }), knots = [...bits.map((b) => new THREE.InstancedMesh(b, steel, KNOTS)), ...Array.from({ length: 4 }, (_, i) => new THREE.InstancedMesh(new THREE.ConeGeometry(0.85, 4.2, 4).scale(1, 1, 0.5).rotateZ(-Math.PI / 2 + 0.5).translate(2.9, 0.7, 0).rotateY((i / 4) * TAU), new THREE.MeshStandardMaterial({ color: 0xb8b4ac, metalness: 0.8, roughness: 0.3, emissive: 0xff7a2a, emissiveIntensity: 0.3 }), KNOTS))];
  for (const m of [wire, halo, ...knots]) m.frustumCulled = false; g.add(wire, halo, head, ...knots);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  g.userData.set = ({ points, thick = 3, heat = 1, time = 0, every = 72, wide = 60, hex = 0xff6a1c, light = 1, turn = 0 }) => {
    u.uHeat.value = heat; u.uTime.value = time; u.uWide.value = wide; u.uHex.value.set(hex); u.uLit.value = light;
    const c = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), long = c.getLength(), tube = new THREE.TubeGeometry(c, STEPS, thick, SIDES), lay = new Float32Array((STEPS + 1) * (SIDES + 1) * 2);
    for (let i = 0; i <= STEPS; i++) for (let j = 0; j <= SIDES; j++) lay.set([j / SIDES, ((i / STEPS) * long) / (thick / 3)], (i * (SIDES + 1) + j) * 2);
    wire.geometry.dispose(); wire.geometry = tube.setAttribute('lay', new THREE.BufferAttribute(lay, 2));
    const at = [], ahead = [], side = [], index = [];
    for (let i = 0; i <= STEPS; i++) { const p = c.getPointAt(i / STEPS), d = c.getTangentAt(i / STEPS); for (const s of [-1, 0, 1]) { at.push(...p); ahead.push(...d); side.push(s, i / STEPS); } if (i) for (const j of [0, 1]) { const q = i * 3 + j; index.push(q, q + 1, q - 3, q + 1, q - 2, q - 3); } }
    halo.geometry.dispose(); halo.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('ahead', new THREE.Float32BufferAttribute(ahead, 3)).setAttribute('side', new THREE.Float32BufferAttribute(side, 2)).setIndex(index);
    const n = Math.min(KNOTS, Math.max(1, Math.floor(long / every)));
    for (let i = 0; i < n; i++) { const v = (i + 0.5) / n; Q.setFromUnitVectors(Y, c.getTangentAt(v)).multiply(new THREE.Quaternion().setFromAxisAngle(Y, i * 0.8 + turn)); M.compose(c.getPointAt(v), Q, S.setScalar(thick)); for (const m of knots) m.setMatrixAt(i, M); }
    for (const m of knots) { m.count = n; m.instanceMatrix.needsUpdate = true; }
  };
  return g;
}

const Z = new THREE.Vector3(0, 0, 1);
export const PAIR_PAINTS = { ...PAINTS, body: 0x4a4c54, patch: 0x6e6a62, lamp: 0xff6a18, vein: 0xffcf96 };
export const REELSHIP = {
  name: 'the reel ship', origin: true, unit: 8, radius: 48, paints: PAIR_PAINTS, travel: { aim: [-1.6, 1.6], spin: [0, 1] },
  pieces: { body: { draw: reelHull }, reel: { draw: reel, on: 'body' }, winding: { object: winding, on: 'reel' }, arm: { draw: arm, on: 'body' }, wire: { object: () => new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 14.4, 8).rotateX(Math.PI / 2).translate(0, 0, -16.4), hot(0xffa050, 1.8)), on: 'arm' }, glare: { object: lampOf(0xff7a30, 7, 210, [0, 0, AXLE]), on: 'body' } },
  /** `aim`: which way its arm points (radians to the left of ahead); `spin`: how far the winch has turned. */
  pose({ aim = 1.4, spin = 0 }, p) { p.reel.position.set(0, 0, AXLE); p.reel.rotation.y = spin; p.arm.position.set(0, 0, AXLE); p.arm.rotation.y = aim; },
};
export const BLADESHIP = {
  name: 'the blade ship', origin: true, unit: 8, radius: 50, paints: PAIR_PAINTS, travel: { aim: [-3.1, 3.1] },
  pieces: { body: { draw: bladeHull }, edge: { object: edge, on: 'body' }, yoke: { draw: yoke, on: 'body' }, winding: { object: () => { const g = new THREE.Group(); for (let i = -2; i <= 2; i++) g.add(new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.3, 8, 32).rotateY(Math.PI / 2).translate(i * 0.54, 13, 0), hot(0xff5a18, 1.5 - Math.abs(i) * 0.2))); return g; }, on: 'yoke' }, glare: { object: lampOf(0xff7a30, 5, 180, [0, -9, -30]), on: 'body' } },
  /** `aim`: which way its yoke stands out (radians round from its top to the left). */
  pose({ aim = 0 }, p) { p.yoke.position.set(0, 0, WAIST); p.yoke.quaternion.setFromAxisAngle(Z, aim); },
};
export const CLAW = { name: 'the claw', origin: true, unit: 8, radius: 6, paints: PAIR_PAINTS, pieces: { all: { draw: claw } }, pose() {} };
export const LINE = { name: 'the line', origin: true, unit: 1, pieces: { all: { object: lineObject } }, pose(s, p) { if (s.points) p.all.children[0].userData.set(s); } };
/** Where in its drawing the reel ship's line leaves it, its arm at `aim`; and the blade ship's. */
export const mouthOf = (aim) => [-Math.sin(aim) * REACH, 0, AXLE - Math.cos(aim) * REACH];
export const clevisOf = (aim) => [-Math.sin(aim) * CLEVIS, Math.cos(aim) * CLEVIS, WAIST];
