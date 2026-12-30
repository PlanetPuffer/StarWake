// G, the cleaver: D's blade and E's split in one ship. Shut and cold it is one long knife on its edge, engines for a hilt. To run you down it
// parts lengthwise on its spine, its stolen guns slide out of the raw inner faces to look dead ahead, and each half throws out its thick heat fins on
// its outer flank. The chase's heat runs into them; a white one flings its heat out of the ports in its end, then is dark a while. To brake it slams them all flat.
import * as THREE from 'three';
import { RED, STEEL, armoured, box, cutBox, engine, lights, loft, panel, pipes, plates, warn } from './parts.js';
import { HEATS, stolen } from './hot.js';

export const PART = 14; // how far each half goes out from the middle
const OUT = 5; // how far its guns slide out of the inner face
/** Its steel: darker and in larger plates than its kin's, so that the red and the fins are what is seen. */
const PLAIN = [['patch', 0.06], ['body', 0.94]];
const C = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k), unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
/** Between the colours `list`, `t` (0 to 1) of the way along. */
const along = (list, t) => { const p = Math.max(0, Math.min(1, t)) * (list.length - 1), i = Math.min(list.length - 2, Math.floor(p)); return list[i].clone().lerp(list[i + 1], p - i); };
const GLOW = [C(0x565d69), C(0x6b2a1c), C(0xb42408, 1.1), C(0xf4480c, 1.5), C(0xff7a1c, 1.6), C(0xffb14e, 1.9)];
/** How many heats a fin and a hull are drawn at, cold to white, and which of them heat `h` (0 to 1) is. */
export const STEPS = { fin: 12, hull: 7 };
export const stepOf = (of, h) => Math.round(Math.max(0, Math.min(1, h)) * (STEPS[of] - 1));
/** A fin's paints at heat `h`: it fills from the root (`lamp`) to the tip (`fibre`), its ports (`heat`) last. (The last two give off a part of their colour only.) */
export const finPaints = (h) => { const up = 1 + 1.5 * h * h; return { ...HEATS[0], lamp: along(GLOW, h * 1.35), vein: along(GLOW, h * 1.35 - 0.13).multiplyScalar(up), fibre: along(GLOW, h * 1.35 - 0.3).multiplyScalar(up), skin: along(GLOW, h * 1.2 - 0.25), heat: h > 0.8 ? C(0xffecc4, 1.7) : along([C(0x26242a), C(0x7a2410)], h) }; };
export const hullPaints = (h) => Object.fromEntries(Object.keys(HEATS[0]).map((k) => [k, HEATS[0][k]?.isColor ? along(HEATS.map((x) => C(x[k])), h) : HEATS[0][k]]).concat([['primer', 0xa8382c]])); // (its old red shows where a plate is scraped)

// ---------- the fins ----------
export const FIN = { long: 30, tip: 5.4, root: 3.7, thick: 3 };
export const PORTS = [-3.3, -1.1, 1.1, 3.3], PORT = 0.72; // across its end, and how wide
/** Each: which side, where it is hinged, how far round from level it stands (degrees), where it lies shut (`flat`: which way its face looks), how long and wide, and whose metal its shoe is. */
export const FINS = [
  { s: 1, at: [5.7, 2.9, -25], a: 52, long: 1, of: 'dark' }, { s: 1, at: [4.4, -5.2, -14], a: -20, low: 1, long: 0.93, of: 'iron' },
  { s: 1, at: [9.3, 2.4, 6], a: 18, long: 1.06, of: 'dark' }, { s: 1, at: [8.7, -5, 15], a: -50, low: 1, long: 0.95, of: 'dark' },
  { s: -1, at: [5.7, 2.9, -22], a: 46, long: 1.05, of: 'bar' }, { s: -1, at: [4.4, -5.2, -11], a: -24, low: 1, long: 0.9, of: 'dark' },
  { s: -1, at: [8.7, -5, 14], a: -54, low: 1, long: 1, of: 'dark' },
];
export const GONE = { s: -1, at: [9.3, 2.4, 7], a: 18 }; // the one that was shot off long ago
const SHUT = 1.4, WIDE = 48;
const frame = ([d, n]) => { const D = new THREE.Vector3(...d), N = new THREE.Vector3(...n), X = new THREE.Vector3().crossVectors(D, N); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, N, D.negate())); };
/** Which way a fin points and faces: `p` 0 shut, 1 swept back for the chase, 2 flat against its flight. */
function lies({ s, a, low, at }, p) {
  const o = [s * Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180), 0], stand = (t) => { const c = Math.cos(t * Math.PI / 180), n = Math.sin(t * Math.PI / 180); return frame([[o[0] * n, o[1] * n, c], [o[0] * c, o[1] * c, -n]]); };
  const f = low ? unit([s * 0.9, -0.42, 0]) : [s, 0, 0], e = (at[2] < 0 ? SHUT + 1.6 : SHUT) * Math.PI / 180, shut = frame([[f[0] * Math.sin(e), f[1] * Math.sin(e), Math.cos(e)], [f[0] * Math.cos(e), f[1] * Math.cos(e), -Math.sin(e)]]);
  return p <= 1 ? shut.slerp(stand(WIDE), Math.max(0, p)) : stand(WIDE + (90 - WIDE) * Math.min(1.1, p - 1));
}
/** Where fin `i` is in the ship's drawing with the ship `act` open and the fin at `p`: `at`, its turn `q`, its stretch. */
export function finAt(i, act, p) { const f = FINS[i]; return { at: [f.s * (f.at[0] + PART * act), f.at[1], f.at[2]], q: lies(f, p), scale: [f.long > 1 ? 1.05 : 1, 1, f.long] }; }
export function fin(k, of = 'dark') {
  const { long, tip, root, thick } = FIN, w = (t) => root + (tip - root) * t, T = (t) => thick / 2 * (1 - 0.2 * t);
  loft(k, [[-long * 0.8, cutBox(w(0.8) - 0.5, T(0.8) * 0.62, 0.3)], [0, cutBox(root - 0.5, T(0) * 0.62, 0.3)]], { paint: () => 'dark' });
  // Two thick rails, and the shoe on its end with the ports in it.
  for (const s of [1, -1]) {
    const rail = (t, x) => [-long * t, cutBox(0.8, T(t), 0.35, s * x)];
    const h = armoured(k, [rail(0.8, w(0.8) - 0.4), rail(0.02, root - 0.4)], { across: 1, long: 5, salt: 3 + s, of: [['body', 0.8], ['dark', 0.2]], small: 0, rise: 0.12, gone: 0 });
    panel(k, h, s > 0 ? 2 : 6, [-long * 0.74, -long * 0.08], [0.3, 0.7], { rise: 0.16, paint: 'skin' });
  }
  const shoe = armoured(k, [[-long, cutBox(tip * 0.94, T(1) * 1.02, 0.7)], [-long * 0.96, cutBox(tip * 1.02, T(1) * 1.3, 0.8)], [-long * 0.79, cutBox(tip, T(0.8) * 1.25, 0.8)]], { across: 2, long: 4, salt: 9, of: [[of, 1]], small: 0, rise: 0.14, gone: 0, ends: ['soot', 'dark'] });
  for (const j of [0, 4]) panel(k, shoe, j, [-long * 0.84, -long * 0.82], [0, 1], { rise: 0.3, paint: 'mark' });
  for (const x of PORTS) k.drum([x * tip / 5.4, 0], [[-long - 0.5, PORT * 1.35, PORT * 1.35, 'metal'], [-long + 0.4, PORT * 1.45, PORT * 1.45, 'dark'], [-long + 0.4, 0.01, 0.01, 'dark']], { seg: 10, both: false }), k.drum([x * tip / 5.4, 0], [[-long - 0.52, 0.01, 0.01, 'heat'], [-long - 0.52, PORT * 1.1, PORT * 1.1, 'heat'], [-long - 0.5, PORT * 1.35, PORT * 1.35, 'metal']], { seg: 10, both: false });
  // Three fat bars down each face, that the heat climbs.
  for (const y of [1, -1]) for (const b of [-1, 0, 1]) ['lamp', 'vein', 'fibre'].forEach((paint, i) => {
    const t = (q) => 0.04 + (i + q) * 0.248, p = (q) => [b * (w(q) - 1.1) * 0.62, y * T(q) * 0.62, -long * q]; k.rod(p(t(0.02)), p(t(0.98)), 0.86, { r1: 0.9, seg: 8, paint });
  });
  for (const t of [0.286, 0.534]) box(k, [w(t) * 2 - 1, T(t) * 2 + 0.5, 1.1], [0, 0, -long * t], 'dark', { cut: 0.3 });
  k.rod([-root - 0.7, 0, 0], [root + 0.7, 0, 0], 1.25, { seg: 12, paint: 'dark' }); // the hinge
}

// ---------- the hull ----------
/** Its guns, for each side: what kind, how far along. Out, they look dead ahead down the gap. */
export const GUNS = [[1, 'hegemony', -29, -2.4], [1, 'compact', -13, 0], [1, 'bloom', -5, -3.4], [-1, 'bloom', -32, -1.6], [-1, 'hegemony', -18, -3], [-1, 'compact', -6, 0.4]].map(([side, kind, z, y]) => ({ side, kind, z, y, s: 2.05 }));
export const gunAt = (g) => [g.side * (2.1 + PART - OUT), g.y, g.z];

/** One half. `s` the side it goes to; its raw face at x = 0. */
function half(k, s) {
  const o = (w, top, foot, { deep = 2.3, e = 0.75 } = {}) => { const high = top - foot, p = [[0, top], [w * 0.7, top], [w, top - Math.min(2, high * 0.2)], [w, foot + high * 0.64], [e, foot], [0, foot], [0, foot + high * 0.24], [deep * 0.6, foot + high * 0.27], [deep, top - Math.min(1.5, high * 0.15)], [0, top - Math.min(1.5, high * 0.15)]].map(([x, y]) => [x * s, y]); return s > 0 ? p : p.toReversed(); };
  const face = (j) => (s > 0 ? j : [8, 7, 6, 5, 4, 3, 2, 1, 0, 9][j]), faces = [0, 1, 2, 3, 4].map(face), solid = { deep: 0.2 };
  const tip = s > 0 ? [[-61, o(2, 6, -0.6, solid)]] : [[-59, o(2.2, 6, -1.4, solid)]]; // the left one's point broke off long ago
  const nose = armoured(k, [...tip, [-48, o(3.7, 6.6, -5.2, { deep: 0.6 })], [-36, o(4.7, 7, -8.6)]], { faces: null, across: 1, long: 7.4, salt: 5 + s, of: RED, small: 0, rise: 0.14, gone: 0.01, ends: [s > 0 ? 'metal' : 'soot', 'dark'] });
  if (s > 0) loft(k, [[-76, o(0.2, 5.4, 5, { deep: 0.05, e: 0.12 })], [-60.9, o(2.15, 6.1, -0.7, solid)]], { paint: () => 'metal', ends: ['metal', 'dark'] }); // ground bare to a point
  const mid = armoured(k, [[-36, o(4.7, 7, -8.6)], [-18, o(5.6, 7.2, -10.4)], [1, o(6.2, 7.2, -10.8)]], { faces: [2, 3, 4].map(face), across: 1, long: 7.4, salt: 15 + s, of: PLAIN, small: 0 });
  plates(k, mid, face(0), [-35.8, 0.8], { across: 1, long: 7.4, salt: 21, of: RED, gone: 0 }); plates(k, mid, face(1), [-35.8, 0.8], { across: 1, long: 7.4, salt: 23, of: RED, gone: 0 });
  // Its ground edge, bare and bright from the point to the hip; a notch or two out of it.
  for (const [h, z0, z1] of [[nose, s > 0 ? -60 : -58.6, -36.2], [mid, -35.8, 0.6]]) for (let z = z0, i = 0; z < z1; z += 5.6, i++) if ((i * 7 + s) % 5 !== 3) panel(k, h, face(3), [z, Math.min(z1, z + 5.5)], s > 0 ? [0.74, 0.995] : [0.005, 0.26], { rise: 0.34, paint: 'metal' });
  if (s < 0) for (const [y, z, h, w] of [[3.4, 3.2, 1.7, 0.7], [0.2, 1.3, 1.2, 0.5]]) loft(k, [[-59 - z, cutBox(w * 0.5, h * 0.7, 0.1, -0.9, y + 0.7)], [-58.6, cutBox(w, h, 0.2, -1, y)]], { paint: () => 'primer', ends: ['metal', 'dark'] }); // …and left it ragged
  for (const j of [2, 3]) plates(k, mid, face(j), [-35.9, j === 2 ? -21.5 : -28.7], { across: 1, long: 7.2, salt: 31 + j, of: RED, gone: 0, rise: 0.3 }); // its red runs back in steps
  warn(k, mid, face(1), [-20, -17.6], [0, 1]);
  for (let i = 0; i < (s > 0 ? 5 : 3); i++) panel(k, nose, face(2), [-52 + i * 1.7, -51.2 + i * 1.7], [0.12, 0.88], { rise: 0.36, paint: 'patch' }); // a stroke for every ship taken
  lights(k, mid, face(1), 0.5, [-33, -2], { gap: 1.5, wide: 0.6, tall: 0.3, off: 0.26, on: 0.6, salt: s + 4 });
  if (s > 0) { // the bridge: a slit low on its back
    const house = armoured(k, [[-34, cutBox(0.9, 0.5, 0.2, 2, 7.2)], [-31.5, cutBox(1.5, 1.4, 0.45, 2, 7.8)], [-22, cutBox(1.5, 1.4, 0.45, 2, 7.9)]], { faces: [0, 1, 2, 6, 7], across: 1, long: 3, salt: 3, of: STEEL, small: 0.2 });
    for (const j of [2, 6]) panel(k, house, j, [-31.2, -23], [0.3, 0.9], { rise: 0.18, paint: 'heat' }); box(k, [1.9, 0.6, 0.4], [2, 8, -32.7], 'heat', { cut: 0 });
  } else for (const j of [1, 2]) panel(k, mid, face(j), [-9.6, -4.6], [0.04, 0.96], { rise: 0.4, paint: 'iron' }); // a Compact ship's plate over an old hole
  // The hip and the cheek: they wrap the engines when it is shut.
  const shell = (x0, x1, t, b) => { const p = [[x0, t], [x1 - 0.8, t], [x1, t - 1.4], [x1, -2], [x1 - 1, b], [x0, b]].map(([x, y]) => [x * s, y]); return s > 0 ? p : p.toReversed(); };
  const cheek = armoured(k, [[0.8, shell(5.2, 6.4, 7.2, -10.6)], [8, shell(6.9, 8.8, 7.2, -10)], [14, shell(7.7, 9.5, 7, -9.4)], [34, shell(7.7, 9.4, 5.6, -8)], [41, shell(7.7, 8.8, 3.4, -5.6)]], { across: 1, long: 7, salt: 33 + s, of: PLAIN, small: 0.1 });
  for (const j of s > 0 ? [0, 1, 2, 3] : [1, 2, 3, 4]) panel(k, cheek, j, [37.2, 39.4], [0, 1], { rise: 0.32, paint: 'accent' });
  // The rams it goes out on.
  const R = s > 0 ? [[3.6, 4.4], [-6.4, 4.4]] : [[1, 9.4], [-8.6, 9.4]];
  for (const [y, z] of R) { box(k, [11, 1.7, 2.6], [s * 1.6, y, z], 'metal', { cut: 0.3 }); box(k, [1, 2, 2.9], [s * -2.6, y, z], 'mark', { cut: 0.3 }); }
  // The raw face: ribs, hot pipes, a rail along the edge that shuts on the other.
  for (let z = -42, i = 0; z < 0; z += 4.4, i++) box(k, [0.9, 9.4, 0.7], [s * (z < -36 ? 0.9 : 1.6), 0.2, z], i % 4 === 1 ? 'mark' : 'metal', { cut: 0.15 });
  for (const [y, paint] of [[4.6, 'vein'], [-4.2, 'lamp']]) k.rod([s * 1.4, y, -42], [s * 1.7, y, 0.6], 0.5, { seg: 8, paint });
  for (const [a, b] of [[-46, -20], [-19, 0]]) box(k, [0.4, 0.6, b - a], [s * 0.15, 6.2, (a + b) / 2], 'metal', { cut: 0.1 });
  pipes(k, [[s * 1.5, 2.4, -40], [s * 1.8, 2.4, 0]], 0.2, 2, { side: [0, 1, 0] });
  // A seat for each fin, and what is left where one was.
  for (const f of [...FINS, { ...GONE, lost: true }].filter((v) => v.s === s)) {
    const [x, y, z] = f.at; for (const d of [-1, 1]) box(k, [2.6, 1.2, 3.4], [s * (x - 0.5), y + d * 4.1, z], 'dark', { cut: 0.4 });
    if (f.lost) { k.rod([s * x, y - 3.4, z], [s * x, y + 3.4, z], 1.5, { seg: 10, paint: 'metal' }); k.rod([s * (x + 0.4), y - 1, z], [s * (x + 3), y - 1.4, z + 4.4], 0.9, { r1: 0.5, seg: 6, paint: 'fibre' }); k.rod([s * (x + 0.4), y + 1.4, z], [s * (x + 1.8), y + 1.8, z + 2.6], 0.8, { r1: 0.3, seg: 6, paint: 'dark' }); }
  }
  GUNS.filter((g) => g.side === s).forEach(({ kind, z, y, s: size }, i) => {
    const pose = (q) => ({ slide: [-s * OUT * (q.act ?? 0), 0, 0] });
    box(k, [2.4, 1.8, 4], [s * 1.5, y - 1.3, z], 'metal', { cut: 0.4 }); // the seat its arm runs out of
    k.move([s * 2.1, y, z], pose, () => { box(k, [5.6, 1.3, 3.4], [s * 3, y - 1.3, z], 'dark', { cut: 0.4 }); stolen(k, kind, [s * 2.1, y, z], { s: size, name: `gun ${s > 0 ? 'right' : 'left'} ${i + 1}`, pose: () => ({}) }); }, { far: true, name: `gun arm ${s > 0 ? 'right' : 'left'} ${i + 1}` });
  });
}

/** `more(s)`: what else rides on half `s`. */
export function cleaver(k, more = () => {}) {
  // The spine, and the engines behind it for a hilt: a great one, and one off a Compact ship over it.
  armoured(k, [[1.6, cutBox(3.6, 4, 1, 0, -2)], [4, cutBox(4.7, 7, 1.4, 0, -2)], [14, cutBox(5.4, 7.4, 1.6, 0, -2)], [17, cutBox(4.4, 6, 1.6, 0, -2)]], { across: 2, long: 4, salt: 2, of: [['dark', 0.6], ['body', 0.4]], small: 0.4 });
  engine(k, [0, -2.8], [16, 60], 7, { salt: 31, core: 'lamp', flue: ['vein', 'vein', 'fibre'], bare: 0.34, hood: STEEL, trim: 'metal' });
  engine(k, [0, 7.6], [22, 54], 4, { salt: 47, core: 'lamp', flue: ['mark', 'vein', 'fibre'], bare: 0.3, hood: [['iron', 1]], of: [['iron', 0.85], ['patch', 0.15]], trim: 'keen', spokes: 6 });
  box(k, [3.4, 4, 5], [0, 4.4, 19], 'dark', { cut: 0.6 }); box(k, [2.4, 2.4, 5], [0, 4, 44], 'dark', { cut: 0.5 });
  for (const s of [1, -1]) {
    // The rams' middle length goes half the way, and the half rides out on it the rest.
    const go = (q) => ({ slide: [s * PART * 0.5 * (q.act ?? 0), 0, 0] });
    k.move([0, 0, 0], go, () => {
      for (const [y, z] of s > 0 ? [[3.6, 4.4], [-6.4, 4.4]] : [[1, 9.4], [-8.6, 9.4]]) box(k, [9.4, 2.3, 3.2], [0, y, z], 'body', { cut: 0.4 });
      k.move([0, 0, 0], go, () => { half(k, s); more(s); }, { far: true, name: s > 0 ? 'right half' : 'left half' });
    }, { far: true, name: s > 0 ? 'right ram' : 'left ram' });
  }
}
const angles = (q) => { const e = new THREE.Euler().setFromQuaternion(q, 'YXZ'); return { pitch: e.x, yaw: e.y, roll: e.z }; };
export const finModel = (i, h) => `fin ${FINS[i].of} ${stepOf('fin', h)}`;
/**
 * The fins, riding in the hull (round.mjs `load`). `fins`: for each its heat `h`, where it stands `p` (0 shut, 1 the chase, 2 the brake) and whether
 * it is `gone`; else as the whole ship is, `act` open and `heat`.
 */
export const riders = ({ act = 0, heat = 0, fins = [] }) => FINS.flatMap((_, i) => { const { h = heat, p = act, gone } = fins[i] ?? {}, { at, q, scale } = finAt(i, act, p); return gone ? [] : [{ model: finModel(i, h), at, scale, ...angles(q), state: {} }]; });
/** The whole of it as one drawing, for the check, the count and the outline: `act` 0 shut, 1 the chase; `brake` 1 with its fins flat. */
export function whole(k) {
  cleaver(k, (s) => FINS.forEach((f, i) => {
    if (f.s !== s) return;
    const a = finAt(i, 0, 0), place = new THREE.Matrix4().makeRotationFromQuaternion(a.q), v = new THREE.Vector3(), back = a.q.clone().invert();
    const pose = (q) => { const t = finAt(i, q.act ?? 0, (q.act ?? 0) * (1 + (q.brake ?? 0))).q.clone().multiply(back); if (t.w < 0) t.set(-t.x, -t.y, -t.z, -t.w); const l = Math.hypot(t.x, t.y, t.z), g = 2 * Math.acos(Math.min(1, t.w)); return { turn: l < 1e-9 ? [0, 0, 0] : [t.x, t.y, t.z].map((x) => x / l * g) }; };
    k.move(a.at, pose, () => k.turned(([x, y, z]) => v.set(x * a.scale[0], y, z * a.scale[2]).applyMatrix4(place).toArray().map((c, j) => c + a.at[j]), () => fin(k, f.of)), { far: true, name: `fin ${i + 1}` });
  }));
}
