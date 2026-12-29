// The barge as she fights (barge-sheet.js): her two cell blocks each a piece of its own, one of which can burn out and break away; cell windows
// that go dark; fuel drums standing in the yard; two crane magnets. And what flies out of her: rockets, fuel drums, torn hull, the gang's best ship.
import * as THREE from 'three';
import { tinyGun } from '../../../src/gen/capitals/works.js';
import { BLACK, PITCH, PRISON_PAINTS, bearing, box, rocket, shipOf } from './prison.js';
import { BARGE_MOUNTS, block, middle, parked } from './prisonships.js';
import { TAU, armoured, beam, cable, cutBox, hash, hazard, lights, louvres, mix, rolled, truss } from './parts.js';

export { BARRELS } from './prisonships.js';
export const { turrets: TURRETS, beam: CATCH } = BARGE_MOUNTS;
const PAINT = { ...PRISON_PAINTS, body: 0x9aa3ae, patch: 0x474b55, accent: 0xe2a01c, primer: 0xb04a24, iron: 0xd2dde6 };

// ---------- her windows ----------

export const ACROSS = 28, DECKS = 2, STRETCHES = 4;
/** The middle of window `n` (0 at the bow) of deck `d` in the outer wall of block `s`, in her drawing. */
export const windowAt = (s, d, n) => [s * 34.4, -3.3 + d * 6, 3 + (n - (ACROSS - 1) / 2) * PITCH];
export const stretchOf = (n) => Math.floor((n / ACROSS) * STRETCHES);
/** Shutters of soot over the panes of stretch `q` of block `s`: that stretch gone dark. */
const dark = (s, q) => (k) => { for (let n = 0; n < ACROSS; n++) if (stretchOf(n) === q) for (let d = 0; d < DECKS; d++) { const p = windowAt(s, d, n); box(k, [0.2, 2.9, 1.9], [p[0] - s * 0.76, p[1], p[2]], 'soot', { cut: 0 }); if (hash(n, d) > 0.4) box(k, [0.5, 1.6 + 2 * hash(n, d + 3), 2.6], [p[0] + s * 0.2, p[1] + 2 * (hash(n, d + 5) - 0.5), p[2]], 'soot', { cut: 0.3, rot: [hash(n, d + 7), 0, 0] }); } };

// ---------- in her yard ----------

/** A fuel drum standing at the origin, `r` across the middle: red, two ribs, a yellow band. */
function fuel(k) {
  k.drum([0, 0], [[-1.9, 0.01, 0.01, 'dark'], [-1.9, 1.2, 1.2, 'metal'], [-1.75, 1.32, 1.32, 'primer'], [-0.7, 1.3, 1.3, 'primer'], [-0.62, 1.42, 1.42, 'primer'], [-0.5, 1.3, 1.3, 'accent'], [0.5, 1.3, 1.3, 'primer'], [0.62, 1.42, 1.42, 'primer'], [0.7, 1.3, 1.3, 'primer'], [1.75, 1.32, 1.32, 'metal'], [1.9, 1.2, 1.2, 'dark'], [1.9, 0.01, 0.01, 'dark']], { stand: [0, 0], seg: 12, both: false });
}
export const DRUMS = 104;
/** Where drum `i` stands in the yard, in her drawing. */
export const drumAt = (i) => [((i % 8) - 3.5) * 3.35 + (hash(i, 1) - 0.5) * 0.4, -5.4 + (hash(i, 3) > 0.86 ? 3.9 : 0), -13 + Math.floor(i / 8) * 4.1 + (hash(i, 2) - 0.5) * 0.7];
const cargo = (k) => { for (let i = 0; i < DRUMS; i++) { const p = drumAt(i); k.turned(([x, y, z]) => [x + p[0], y + p[1], z + p[2]], () => fuel(k)); } };

// ---------- the crane magnets ----------

export const CRANES = [{ at: [-11, -6, -20], tilt: -0.42, side: -0.3 }, { at: [11, -6, 43], tilt: 0.42, side: 0.3 }], LIFT = 38;
/** A crane's mast from the origin up, and the great magnet at its head: a dish with a ring of coils under a cap. */
function crane(k) {
  k.drum([0, 0], [[-1, 5, 5, 'dark'], [1.4, 4.6, 4.6, 'metal'], [1.4, 0.01, 0.01, 'dark']], { stand: [0, 0], seg: 20, both: false });
  truss(k, [0, 1, 0], [0, LIFT - 6, 0], 4.6, 4.6, 7, { w1: 3, h1: 3, up: [0, 0, 1], r: 0.42 });
  for (const s of [-1, 1]) cable(k, [s * 1.6, 2, 2], [s * 1.6, LIFT - 5, 1.4], -1.4, [1, 0, 0], { r: 0.4 });
  k.drum([0, 0], [[LIFT - 7, 3, 3, 'dark'], [LIFT - 5, 4.4, 4.4, 'patch'], [LIFT - 4, 9.6, 9.6, 'dark'], [LIFT - 1.6, 10.6, 10.6, 'accent'], [LIFT - 0.6, 10.6, 10.6, 'dark'], [LIFT + 1.6, 10, 10, 'metal'], [LIFT + 1.6, 7.6, 7.6, 'dark'], [LIFT + 0.4, 7.4, 7.4, 'soot'], [LIFT + 0.4, 3.4, 3.4, 'metal'], [LIFT + 2.2, 3, 3, 'metal'], [LIFT + 2.2, 0.01, 0.01, 'dark']], { stand: [0, 0], seg: 28, both: false });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; box(k, [1.4, 3.4, 1.4], [Math.cos(a) * 10.4, LIFT - 1.2, Math.sin(a) * 10.4], i % 2 ? 'patch' : 'iron', { cut: 0.3, rot: [0, -a, 0] }); }
}
/** The light in its coils. */
const coils = () => { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ toneMapped: false }); g.userData.look = m; for (const r of [4.6, 5.8, 7]) g.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.34, 8, 48).rotateX(Math.PI / 2).translate(0, LIFT + 0.9, 0), m)); return g; };

// ---------- the wound where a block was ----------

/** The side of the yard laid open: beams torn short, sheets hanging, all black, embers in it. */
const wound = (s) => (k) => {
  for (let i = 0; i < 17; i++) { const z = -42 + i * 5.4, l = 2 + 9 * hash(i, 1); beam(k, [s * 16, -9 + 7 * hash(i, 2), z], [s * (17 + l), -10 + 11 * hash(i, 3), z + 4 * (hash(i, 4) - 0.5)], 0.9, 1.3, { w1: 0.5, h1: 0.6, of: [['soot', 0.5], ['dark', 0.5]], salt: i, small: 0 }); box(k, [0.6, 5 + 5 * hash(i, 5), 4.6], [s * (16.6 + 2 * hash(i, 6)), -7 + 5 * hash(i, 7), z], ['soot', 'dark', 'primer', 'patch'][i % 4], { cut: 0.3, rot: [0, 0.4 * (hash(i, 8) - 0.5), s * 0.7 * (hash(i, 9) - 0.5)] }); if (i % 2) box(k, [0.7, 0.5, 3.4], [s * 17.4, -9 + 6 * hash(i, 10), z], 'lamp', { cut: 0 }); }
  for (const z of [-35, 47]) armoured(k, [[z - 4, cutBox(5, 6, 1.6, s * 20, -2)], [z + 4, cutBox(3.4, 7.4, 1.4, s * 18.6, -1)]], { of: [['soot', 0.6], ['patch', 0.4]], salt: z + 60, faces: [0, 1, 2, 3, 4, 5, 6, 7], ends: ['soot', 'soot'], across: 2, long: 3, rise: 0.4 });
};

// ---------- the barge ----------

/** The block that can break away (the one with the gang's patches on it). */
export const LOST = -1;
const base = shipOf({ name: 'the barge at war', ...BARGE_MOUNTS, hull: (k) => { middle(k); for (const s of [-1, 1]) for (const z of [-36, 48]) beam(k, [s * 13, -8, z], [s * 18, -6, z], 2, 2.6, { of: BLACK, salt: z, small: 0 }); } });
/** Her state, beside what every prison ship has: `dark`, stretches of windows out (['l0', 'r3'], left and right from the bow); `yard`, 'ships', 'drums' or empty; `lift` (0 to 1) her cranes up, `pull` how hard their magnets draw;
 *  `off` ({ at, roll }), the lost block on its way, or `gone`. */
export const FIGHT = {
  ...base, paints: PAINT,
  pieces: {
    ...base.pieces, right: { draw: (k) => block(k, -LOST), on: 'body' }, left: { draw: (k) => block(k, LOST), on: 'body' }, wound: { draw: wound(LOST), on: 'body' }, ships: { draw: parked, on: 'body' }, cargo: { draw: cargo, on: 'body' },
    ...Object.fromEntries([-1, 1].flatMap((s) => Array.from({ length: STRETCHES }, (_, q) => [`dark${s < 0 ? 'l' : 'r'}${q}`, { draw: dark(s, q), on: s === LOST ? 'left' : 'body' }]))),
    ...Object.fromEntries(CRANES.flatMap((_, i) => [[`crane${i}`, { draw: crane, on: 'body' }], [`coils${i}`, { object: coils, on: `crane${i}` }]])),
    foot1: { ...base.pieces.foot1, on: 'left' },
  },
  pose(state, p) {
    base.pose(state, p); const { dark: out = [], yard = 'ships', lift = 0, pull = 0, off = null, gone = false } = state;
    for (const n of ['l', 'r']) for (let q = 0; q < STRETCHES; q++) p[`dark${n}${q}`].visible = out.includes(`${n}${q}`);
    p.ships.visible = yard === 'ships'; p.cargo.visible = yard === 'drums'; p.left.visible = !gone; p.wound.visible = gone || !!off;
    p.left.position.fromArray(off?.at ?? [0, 0, 0]); p.left.rotation.set(off?.pitch ?? 0, off?.yaw ?? 0, off?.roll ?? 0);
    CRANES.forEach(({ at, tilt, side }, i) => { const c = p[`crane${i}`]; c.visible = lift > 0.02; c.position.set(at[0], at[1] - 8 * (1 - lift), at[2]); c.rotation.set(mix(i ? -1.5 : 1.5, tilt, lift), 0, side * lift); p[`coils${i}`].children[0]?.userData.look.color.set(0x8a7cff).multiplyScalar(0.15 + 2.6 * pull); });
  },
};
/** The head of crane `i`, up, in her drawing. */
export const magnetAt = (i) => { const { at, tilt, side } = CRANES[i]; return new THREE.Vector3(0, LIFT + 4, 0).applyEuler(new THREE.Euler(tilt, 0, side)).toArray().map((v, c) => v + at[c]); };
const Y = new THREE.Vector3(0, 1, 0), FLIP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI);
const point = ({ at, up }, way, high, s, [y, z]) => { const [yaw, pitch] = bearing(up, way), v = new THREE.Vector3(0, y, z).applyAxisAngle(new THREE.Vector3(1, 0, 0), pitch); v.y += high; v.multiplyScalar(s).applyAxisAngle(Y, yaw); if (up < 0) v.applyQuaternion(FLIP); return v.toArray().map((c, i) => c + at[i]); };
/** The mouth of rocket drum `i` and the eye of her holding beam, each looking along `way`, in her drawing. */
export const muzzleOf = (i, way) => point(TURRETS[i], way, 10, 0.9, [4.3, -15]), eyeOf = (way) => point(CATCH, way, 8.6, 1, [0, -20]);

// ---------- what flies ----------

const FLY = { origin: true, unit: 7, paints: PAINT, pose() {} }, one = (name, radius, draw) => ({ ...FLY, name, radius, pieces: { all: { draw } } });
const fins = (k) => { for (let i = 0; i < 4; i++) rolled(k, [0, 0, 0], (i / 4) * TAU + 0.78, () => box(k, [0.24, 1.9, 2.4], [0, 2, 3.4], 'metal', { cut: 0.05, nose: [1, 0.4], drop: [-0.6, 0] })); };
export const ROCKET = one('a rocket', 6, (k) => { rocket(k); fins(k); }), FUEL = one('a fuel drum', 2.4, fuel);
/** A sheet of torn hull as large as a fighter, of one ship's paint, ribs on its back, its edge ragged and one side still hot; four of them. */
const sheet = (n) => (k) => {
  const paint = ['body', 'iron', 'patch', 'body'][n]; box(k, [9 + n, 0.6, 6.4], [0, 0, 0], paint, { cut: 1.6 });
  for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU + n, l = 1.6 + 3 * hash(i, n); box(k, [l, 0.5, 1.2 + 1.8 * hash(i, n + 3)], [Math.cos(a) * (4 + n / 2), 0.5 * (hash(i, n + 1) - 0.5), Math.sin(a) * 3], hash(i, n + 6) > 0.95 ? 'accent' : i % 4 ? paint : 'dark', { cut: 0.1, rot: [0.7 * (hash(i, n + 2) - 0.5), -a, 0.8 * (hash(i, n + 5) - 0.5)] }); }
  for (let i = 0; i < 5; i++) box(k, [1.6 + hash(i, n), 0.3, 1 + 1.4 * hash(i, n + 8)], [(hash(i, n + 9) - 0.5) * 7, 0.5, (hash(i, n + 10) - 0.5) * 4], ['patch', 'dark', 'body', n === 1 ? 'primer' : 'dark', 'patch'][i], { cut: 0.1 });
  for (const z of [-2.2, 0.2, 2.4]) k.rod([-4.4 - 2 * hash(z, n), -0.8, z], [4.2 + 2.4 * hash(z, n + 1), -0.7, z], 0.4, { seg: 5, paint: 'dark' }); box(k, [3.4, 0.36, 0.5], [(n - 1.5) * 1.4, 0, 3.6], 'lamp', { cut: 0.1, rot: [0, 0.2 * (n - 1), 0] });
};
export const SHEETS = [0, 1, 2, 3].map((n) => one(`hull sheet ${n}`, 8, sheet(n)));

// ---------- the gang's best ----------

/** An elite: two fat armoured prows cut from a cell block, a gun under each, the hull slung between them, four engines behind, plates on struts for shoulders. */
function elite(k) {
  const red = [['primer', 0.86], ['dark', 0.14]], pale = [['iron', 0.88], ['dark', 0.12]];
  const hull = armoured(k, [[-6.4, cutBox(1.2, 0.8, 0.4, 0, -0.2)], [-3.6, cutBox(2.3, 1.5, 0.6)], [4, cutBox(2.7, 2, 0.7)], [8, cutBox(2.2, 1.7, 0.6)]], { of: BLACK, salt: 3, across: 2, long: 2, faces: [0, 1, 2, 3, 4, 5, 6, 7], ends: ['dark', 'dark'], rise: 0.2 }); louvres(k, hull, 0, [4.6, 7.4], [0.16, 0.84], 6, 0.3);
  armoured(k, [[-3.2, cutBox(1, 0.3, 0.2, 0, 1.4)], [-1.6, cutBox(1.5, 1.1, 0.5, 0, 1.8)], [1.6, cutBox(1.5, 1.1, 0.5, 0, 1.9)], [3, cutBox(1.1, 0.5, 0.3, 0, 1.8)]], { of: BLACK, salt: 8, across: 1, long: 1.6, faces: [0, 1, 7, 2, 6], rise: 0.14 }); for (const [y, w] of [[2.2, 2.3], [1.6, 2.5]]) box(k, [w, 0.3, 0.3], [0, y, -2.45 + (2.2 - y) * 0.9], 'vein', { cut: 0 });
  for (const s of [-1, 1]) {
    const x = s * 5.4, p = armoured(k, [[-10.4, cutBox(1, 1.5, 0.5, x - s * 0.5, -0.2)], [-8.4, cutBox(1.8, 2.5, 0.8, x)], [-1, cutBox(2.1, 2.9, 0.8, x)], [4.6, cutBox(1.7, 2.2, 0.7, x)]], { of: s > 0 ? red : pale, salt: 14 + s, across: 2, long: 2.2, faces: [0, 1, 2, 3, 4, 5, 6, 7], ends: ['dark', 'dark'], rise: 0.26 });
    hazard(k, p, 0, [-7.9, -5.2], [0.06, 0.94], { bar: 0.36, rise: 0.32 }); for (const z of [-3.4, -1.4, 0.6]) { box(k, [0.4, 1.5, 1.4], [x + s * 2.2, 0.5, z], 'dark', { cut: 0.1 }); box(k, [0.3, 1.1, 1], [x + s * 2.36, 0.5, z], 'lamp', { cut: 0 }); for (const w of [-0.3, 0, 0.3]) k.rod([x + s * 2.6, -0.2, z + w], [x + s * 2.6, 1.2, z + w], 0.09, { seg: 4, paint: 'metal' }); }
    for (const y of [-0.8, 0.9]) { k.drum([x - s * 0.4, y], [[-14, 0.36, 0.36, 'soot'], [-14, 0.62, 0.62, 'metal'], [-12.8, 0.64, 0.64, 'dark'], [-12.4, 0.46, 0.46, 'metal'], [-9.4, 0.5, 0.5, 'dark']], { seg: 12, both: false }); }
    beam(k, [s * 2, 0.4, -0.6], [s * 3.8, 0.4, -1.4], 1.3, 1.1, { of: BLACK, salt: s, small: 0.2 }); beam(k, [s * 1.8, -0.2, 4.6], [s * 3.9, -0.2, 3], 1.2, 0.9, { of: BLACK, salt: s + 4, small: 0.2 });
    // A shoulder plate off each prow, sloped, and a fin swept up and back behind it.
    box(k, [0.6, 5.6, 7], [x + s * 3.9, 2.2, 0.4], s > 0 ? 'patch' : 'primer', { cut: 0.8, rot: [0, 0, s * 0.42] }); box(k, [0.4, 1.2, 6.4], [x + s * 3.2, 4.2, 0.4], 'accent', { cut: 0.2, rot: [0, 0, s * 0.42] }); for (const z of [-1.8, 2.6]) k.rod([x + s * 1.6, 1.4, z], [x + s * 3.8, 2.2, z], 0.36, { seg: 6, paint: 'metal' });
    beam(k, [s * 2, 1.4, 6], [s * 6.2, 5.6, 10.4], 0.36, 1.9, { w1: 0.26, h1: 1.1, up: [0, 0, 1], of: s > 0 ? red : pale, salt: s + 9, small: 0 }); beam(k, [s * 2, -1.2, 6], [s * 5, -4.4, 9.6], 0.36, 1.7, { w1: 0.26, h1: 1, up: [0, 0, 1], of: BLACK, salt: s + 12, small: 0 });
    for (const y of [-1.3, 1.2]) k.bell([s * 1.7, y * 0.9, 9.4], 1.25, 1.25, { still: true, both: false, long: 1.1 }); tinyGun(k, [s * 1.3, 2, 4.2], [0, 1, 0], s * 0.4, 0.8);
  }
  for (const [y, z] of [[-2.3, -2], [-2.3, 1.2]]) rolled(k, [0, y, 0], 0, () => k.drum([0, 0], [[z - 1.2, 0.01, 0.01, 'soot'], [z - 1.2, 1.5, 1.5, 'metal'], [z + 1.4, 1.5, 1.5, 'dark'], [z + 1.4, 0.01, 0.01, 'dark']], { seg: 14, both: false })); lights(k, hull, 2, 0.6, [-3, 3], { gap: 0.8, wide: 0.4, tall: 0.3, off: 0.3, on: 0.7, salt: 2 });
}
export const ELITE = { ...one('an elite', 14, elite), unit: 5 };
