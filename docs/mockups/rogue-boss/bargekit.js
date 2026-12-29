// The prison barge's design round, one part of it: her hull as the owner approved it on the film (barge-sheet.js), a swivel, a riot ship, scrap,
// rocks, and what places them in a scene. The barge the game flies is src/gen/warships/barge.js.
import * as THREE from 'three';
import { tinyGun } from '../../../src/gen/capitals/works.js';
import { TAU, armoured, beam, cabin, cable, clamp, cutBox, flood, hash, hazard, lights, loft, louvres, mainGun, mix, pipes, rolled, smallGun, truss } from '../../../src/gen/warships/bargeparts.js';
export * from '../../../src/gen/warships/bargeparts.js';
import { panel } from '../../../src/gen/warships/ringwork.js';
import { mirrored } from '../../../src/gen/warships/ringwork.js';
import { add, put, sub } from '../starwake-boss/fx.js';
import { on } from '../starwake-boss/scenes.js';
import { plainRock, rockOf, skinOf, stone } from './rocks.js';

export const PAINTS = { body: 0x676971, patch: 0x7d766a, dark: 0x2b2c31, metal: 0x9a968c, accent: 0xc08a22, mark: 0xe6dcc4, primer: 0x9a4a28, iron: 0xb4c0c8, keen: 0xd8dade, soot: 0x0b0b0d, glass: 0x101820, vein: 0xffc987, lamp: 0xff8a2a, fire: 0xff6a18 };
export const lampOf = (hex, power, reach, at = [0, 0, 0]) => () => { const l = new THREE.PointLight(hex, power * 100, reach, 1); l.position.fromArray(at); return l; };
export const GREY = [['body', 0.95], ['dark', 0.05]], BLACK = [['patch', 0.84], ['dark', 0.16]], WHITE = [['iron', 0.9], ['dark', 0.1]];
export const box = (k, size, at, paint, o = {}) => k.box(size, at, { paint, both: false, ...o }), oct = (w, h, c, y = 0) => cutBox(w, h, c, 0, y);
export const PITCH = 2.93, CHAMBERS = 8;
const SIZE = 0.9, PIVOT = 10, BORE = 4.3, EYE = 8.6;

/** `draw` set down at `p`, turned `yaw` about the upright. */
export const placed = (k, [x, y, z], yaw, draw) => { const c = Math.cos(yaw), n = Math.sin(yaw); k.turned(([a, b, d]) => [x + a * c + d * n, y + b, z - a * n + d * c], draw); };
/** A wall of barred cells looking along +x, its face at x = 0: `decks` rows of `n` windows, the lowest floor at y = 0. */
export function bars(k, decks, n, salt = 0) {
  const long = n * PITCH; for (let f = 0; f <= decks; f++) { box(k, [3.4, 0.9, long + 0.8], [-0.8, f * 6, 0], f % 2 ? 'patch' : 'body', { cut: 0.2 }); box(k, [0.7, 0.42, long + 0.4], [1.1, f * 6 + 0.3, 0], 'metal', { cut: 0.1 }); }
  for (let d = 0; d < decks; d++) for (let i = 0; i < n; i++) {
    const y = d * 6 + 3.1, z = (i - (n - 1) / 2) * PITCH, v = hash(i + d * 13, salt); box(k, [3.4, 5.2, PITCH - 0.08], [-2.1, y, z], v > 0.93 ? 'patch' : 'body', { cut: 0.12 }); box(k, [0.8, 3.5, 2.35], [-0.5, y, z], 'dark', { cut: 0.2 }); box(k, [0.24, 2.6, 1.6], [-0.2, y, z], v < 0.12 ? 'soot' : v > 0.7 ? 'vein' : 'lamp', { cut: 0 });
    for (const w of [-0.52, 0, 0.52]) k.rod([0.22, y - 1.5, z + w], [0.22, y + 1.5, z + w], 0.13, { seg: 5, paint: 'metal' }); box(k, [0.7, 0.34, 2.2], [0.1, y - 1.9, z], 'metal', { cut: 0.08 });
  }
}

// ---------- what stands on her ----------

/** A turret's foot: a barbette, a turntable, and two cheeks that hold what turns between them at `high`. */
function foot(k, wide, high, of) {
  k.drum([0, 0], [[-2.6, 8.4, 8.4, 'patch'], [0.2, 8, 8, 'dark'], [0.2, 7.4, 7.4, 'metal'], [1, 7.4, 7.4, 'accent'], [1.6, 7, 7, 'dark'], [1.6, 0.01, 0.01, 'dark']], { stand: [0, 0], seg: 30, both: false }); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; k.rod([Math.cos(a) * 7.8, 0, Math.sin(a) * 7.8], [Math.cos(a) * 7.8, 0.7, Math.sin(a) * 7.8], 0.36, { seg: 6, paint: 'metal' }); }
  for (const s of [-1, 1]) { beam(k, [s * wide, 1.2, 1], [s * wide, high + 2.4, 0], 1.15, 4, { w1: 1, h1: 2.5, up: [0, 0, 1], of, salt: 7 + s, across: 2, long: 2.8, small: 0.6, rise: 0.2 }); k.rod([s * (wide - 1.4), high, 0], [s * (wide + 1.9), high, 0], 1.7, { seg: 14, paint: 'metal' }); k.rod([s * (wide + 1.5), high, 0], [s * (wide + 2.3), high, 0], 1.2, { seg: 10, paint: 'accent' }); k.rod([s * (wide - 0.6), 2, 5.2], [s * (wide - 1), high - 3.6, 2.6], 0.55, { seg: 8, paint: 'metal' }); }
}
/** The frame the rocket drum turns in, like a revolver's: a strap over and under, a shield behind with the pawl on it, and before the top chamber a guide with slots burnt black. */
function cradle(k) {
  for (const y of [-7.5, 7.5]) { box(k, [4.2, 1.7, 18], [0, y, 0.4], 'patch', { cut: 0.4 }); box(k, [2.6, 0.7, 14], [0, y + Math.sign(y) * 1, 0.4], y > 0 ? 'accent' : 'dark', { cut: 0.2 }); }
  for (const s of [-1, 1]) { box(k, [1.7, 5.6, 17.4], [s * 7.3, 0, 0.6], 'body', { cut: 0.4 }); box(k, [1, 3, 7], [s * 8, 0, 0], 'primer', { cut: 0.3 }); }
  k.drum([0, 0], [[7.4, 0.01, 0.01, 'dark'], [7.4, 7.4, 7.4, 'dark'], [8, 7.7, 7.7, 'body'], [9.4, 7.2, 7.2, 'dark'], [9.4, 5, 5, 'patch'], [10.8, 4.2, 4.2, 'dark'], [10.8, 0.01, 0.01, 'dark']], { ring: 'square', both: false }); box(k, [2.2, 4.4, 3], [0, 5, 10.4], 'metal', { cut: 0.4 }); box(k, [1.2, 2.8, 4.6], [0, 8, 10.6], 'accent', { cut: 0.3, rot: [-0.5, 0, 0] });
  k.drum([0, BORE], [[-14.6, 1.9, 1.9, 'soot'], [-14.6, 2.6, 2.6, 'metal'], [-13.6, 2.7, 2.7, 'dark'], [-8.6, 2.5, 2.5, 'body'], [-7.4, 3, 3, 'dark'], [-7.4, 2, 2, 'soot'], [-14.6, 1.9, 1.9, 'soot']], { seg: 18, both: false }); for (const s of [-1, 1]) for (const z of [-12.6, -10.8]) box(k, [0.4, 1.2, 1], [s * 2.55, BORE, z], 'soot', { cut: 0 }); box(k, [3.4, 2.4, 6], [0, 7, -9.4], 'body', { cut: 0.5 }); box(k, [1.4, 5, 1.6], [0, -4.6, -7.6], 'dark', { cut: 0.3 });
}
/** The drum: eight chambers bored through one great fluted block, a toothed ring behind. */
function drum(k) {
  k.drum([0, 0], [[-6.6, 0.01, 0.01, 'dark'], [-6.6, 2.2, 2.2, 'metal'], [-6.2, 2.4, 2.4, 'dark'], [-6.2, 3, 3, 'dark'], [6.2, 3, 3, 'dark'], [6.2, 0.01, 0.01, 'dark']], { seg: 20, both: false });
  for (let i = 0; i < CHAMBERS; i++) rolled(k, [0, 0, 0], -(i / CHAMBERS) * TAU, () => {
    k.drum([0, BORE], [[4.4, 0.01, 0.01, 'soot'], [4.4, 1.62, 1.62, 'soot'], [-6.6, 1.62, 1.62, 'soot']].toReversed(), { seg: 16, both: false }); k.drum([0, BORE], [[-6.6, 1.6, 1.6, 'metal'], [-6.6, 2, 2, 'metal'], [-5.8, 2.1, 2.1, i % 2 ? 'accent' : 'patch'], [-4.9, 2.1, 2.1, 'body'], [5.6, 2.1, 2.1, 'dark'], [5.6, 0.4, 0.4, 'dark']], { seg: 18, both: false });
    box(k, [2.3, 1.1, 10.4], [0, 5.9, 0.4], 'body', { cut: 0.35 }); box(k, [1.1, 0.5, 5], [0, 6.5, 1], i % 4 ? 'patch' : 'primer', { cut: 0.15 }); k.rod([1.7, 5.1, -5], [1.7, 5.1, 5.6], 0.26, { seg: 6, paint: 'metal' });
    box(k, [1.5, 1.3, 1.2], [0, 6.2, 6.5], 'metal', { cut: 0.2 });
  });
  k.drum([0, 0], [[5.7, 3, 3, 'dark'], [5.7, 6, 6, 'metal'], [7.1, 6, 6, 'dark'], [7.1, 3, 3, 'dark']], { seg: 24, both: false });
}
/** One of its rockets, its nose toward -z, its middle at the origin. */
export function rocket(k) {
  k.drum([0, 0], [[-6, 0.01, 0.01, 'primer'], [-5.6, 0.45, 0.45, 'primer'], [-4.2, 1.1, 1.1, 'primer'], [-3, 1.36, 1.36, 'mark'], [-2.3, 1.38, 1.38, 'patch'], [2.6, 1.38, 1.38, 'accent'], [3.2, 1.38, 1.38, 'patch'], [4.6, 1.2, 1.2, 'dark'], [4.6, 0.8, 0.8, 'soot'], [4.2, 0.01, 0.01, 'lamp']], { seg: 16, both: false });
}
/** The catch-beam: a navy's white housing, a stack of coils out of it, and four long jaws that close in on the beam. */
function catcher(k) {
  armoured(k, [[2, cutBox(4.4, 4.2, 1.2)], [3, cutBox(5, 4.8, 1.5)], [9, cutBox(5, 4.8, 1.5)], [11, cutBox(3.8, 3.8, 1.2)]], { of: WHITE, salt: 4, across: 2, long: 2.6, faces: [0, 1, 2, 3, 4, 5, 6, 7], ends: ['dark', 'dark'], small: 0.8 }); hazard(k, loft(k, [[4, cutBox(5.1, 4.9, 1.5)], [6, cutBox(5.1, 4.9, 1.5)]], { paint: () => 'dark' }), 0, [4.1, 5.9], [0.06, 0.94], { bar: 0.4 });
  k.drum([0, 0], [[-12, 1.6, 1.6, 'metal'], [2.4, 2.4, 2.4, 'dark']], { seg: 18, both: false }); for (let i = 0; i < 6; i++) { const z = 1.2 - i * 1.7, r = 4.4 - i * 0.3; k.drum([0, 0], [[z - 0.5, 1.4, 1.4, 'dark'], [z - 0.5, r - 0.2, r - 0.2, 'mark'], [z - 0.3, r, r, 'mark'], [z + 0.3, r, r, 'dark'], [z + 0.5, r - 0.2, r - 0.2, 'dark'], [z + 0.5, 1.4, 1.4, 'dark']], { seg: 24, both: false }); }
  for (let i = 0; i < 4; i++) rolled(k, [0, 0, 0], (i / 4) * TAU + 0.78, () => { const way = [[0, 5.2, 4], [0, 6.4, -3], [0, 6, -10], [0, 4, -17], [0, 2.3, -20.6]]; for (let j = 0; j < 4; j++) { beam(k, way[j], way[j + 1], 0.95 - j * 0.12, 1.3 - j * 0.16, { w1: 0.83 - j * 0.12, h1: 1.14 - j * 0.16, up: [1, 0, 0], of: j % 2 ? BLACK : WHITE, salt: i * 5 + j, long: 2.4, small: 0.2 }); box(k, [2.3 - j * 0.26, 2.5 - j * 0.3, 1.8], way[j], 'accent', { cut: 0.3 }); } k.rod([0, 3.9, 3], [0, 5, -4], 0.32, { seg: 6, paint: 'metal' }); });
  for (const s of [-1, 1]) cable(k, [s * 2.4, 3.6, 10], [s * 5, -8.6, 5], 1.6, [0, 0, 1], { r: 0.42 }); for (const s of [-1, 1]) box(k, [2.6, 3.4, 4.4], [s * 6, 0, 1], 'patch', { cut: 0.5 });
}
/** The light in it, that grows as it takes hold: rings down its coils and the eye at the end. */
const charge = () => { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ toneMapped: false }); g.userData.look = m; for (let i = 0; i < 5; i++) g.add(new THREE.Mesh(new THREE.TorusGeometry(3.5 - i * 0.24, 0.26, 8, 40).translate(0, 0, 0.35 - i * 1.7), m)); g.add(new THREE.Mesh(new THREE.SphereGeometry(1.5, 18, 12).translate(0, 0, -12.6), m)); return g; };
/** A prison shuttle, hung along her keel: a strongbox with a cab and two barred windows a side. */
export function shuttle(k) {
  const h = armoured(k, [[-4.6, cutBox(1.3, 0.9, 0.4, 0, -0.3)], [-3.4, cutBox(1.9, 1.5, 0.5)], [3, cutBox(2, 1.6, 0.5)], [3.8, cutBox(1.6, 1.3, 0.4)]], { across: 1, long: 2, of: BLACK, salt: 3, faces: [0, 1, 2, 3, 4, 5, 6, 7], rise: 0.12 }); hazard(k, h, 0, [1.4, 2.8], [0.05, 0.95], { bar: 0.3 });
  box(k, [2.4, 0.6, 0.3], [0, 0.7, -3.7], 'vein', { cut: 0 }); for (const s of [-1, 1]) { for (const z of [-1.4, 0.6]) { box(k, [0.2, 0.9, 1.2], [s * 2.1, 0.2, z], 'lamp', { cut: 0 }); for (const w of [-0.3, 0, 0.3]) k.rod([s * 2.26, -0.4, z + w], [s * 2.26, 0.8, z + w], 0.07, { seg: 4, paint: 'metal' }); } box(k, [1.2, 1.4, 3.4], [s * 2.6, -0.9, 2], 'primer', { cut: 0.3 }); k.bell([s * 2.6, -0.9, 4.6], 0.62, 0.62, { still: true, both: false }); tinyGun(k, [s * 1.2, 1.5, -1.4], [0, 1, 0], 0, 0.7); }
}

// ---------- the models ----------

export const PRISON_PAINTS = { ...PAINTS, body: 0x7c838c, patch: 0x2e3036, dark: 0x202227, accent: 0xb98720, primer: 0x8a4024, iron: 0xaeb9c2, mark: 0xb06a38, lamp: 0xff7a22, vein: 0xffcf96 };
const FLIP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI), Y = new THREE.Vector3(0, 1, 0);
/** What `aim`, a way in her own drawing, is for a mount that hangs or stands: how far round it turns, and up. */
export const bearing = (up, [x, y, z]) => { const l = Math.hypot(x, y, z) || 1, a = up > 0 ? [x / l, y / l, z / l] : [-x / l, -y / l, z / l]; return [Math.atan2(-a[0], -a[2]), Math.asin(clamp(a[1], -1, 1))]; };
/** A prison ship: `hull` drawn whole; `turrets` and `beam` where her rocket drums and her catch-beam stand ([{ at, up }], `up` 1 or -1); `ring` what turns about her length; `gun` ({ draw, at }) a great gun that trains.
 *  Her state: `aim`, which way each drum looks, in her own drawing; `turn`, how many notches each has gone; `spent`, chambers empty (['0.3']); `hold`, which way the catch-beam looks, `charge` how bright; `spin`, the ring's turn; `train`, the great gun's. */
export const shipOf = ({ name, radius, hull, turrets, beam: catcherAt, ring = null, gun = null }) => ({
  name, origin: true, unit: 7, radius, paints: PRISON_PAINTS, turrets, beam: catcherAt, gun,
  pieces: {
    body: { draw: hull }, ...(ring && { ring: { draw: ring, on: 'body' } }), ...(gun && { gun: { draw: gun.draw, on: 'body', paints: gun.paints } }),
    ...Object.fromEntries(turrets.flatMap((_, i) => [[`foot${i}`, { draw: (k) => foot(k, 9.6, PIVOT, BLACK), on: 'body' }], [`cradle${i}`, { draw: cradle, on: `foot${i}` }], [`drum${i}`, { draw: drum, on: `cradle${i}` }], ...Array.from({ length: CHAMBERS }, (_, j) => [`rocket${i}.${j}`, { draw: (k) => rolled(k, [0, 0, 0], -(j / CHAMBERS) * TAU, () => k.turned(([x, y, z]) => [x, y + BORE, z - 1.6], () => rocket(k))), on: `drum${i}` }])])),
    stand: { draw: (k) => foot(k, 7.4, EYE, WHITE), on: 'body' }, catcher: { draw: catcher, on: 'stand' }, charge: { object: charge, on: 'catcher' }, glare: { object: lampOf(0xff7a30, 8, 240, [9, 31, 54]), on: 'body' },
  },
  pose({ aim = [], turn = [], spent = [], hold = [-0.8, 0.1, -1], charge: power = 0.3, spin = 0, train = 0 }, p) {
    const mount = (base, tilt, { at, up }, way, high, s) => { const [yaw, pitch] = bearing(up, way); base.position.fromArray(at); base.scale.setScalar(s); base.quaternion.setFromAxisAngle(Y, yaw); if (up < 0) base.quaternion.premultiply(FLIP); tilt.position.set(0, high, 0); tilt.rotation.x = pitch; };
    turrets.forEach((t, i) => { mount(p[`foot${i}`], p[`cradle${i}`], t, aim[i] ?? [-1, 0.2 * t.up, -1 + i * 0.3], PIVOT, SIZE); p[`drum${i}`].rotation.z = ((turn[i] ?? 0) / CHAMBERS) * TAU; for (let j = 0; j < CHAMBERS; j++) p[`rocket${i}.${j}`].visible = !spent.includes(`${i}.${j}`); });
    mount(p.stand, p.catcher, catcherAt, hold, EYE, 1); p.charge?.children[0]?.userData.look.color.set(0x9fe4ff).multiplyScalar(0.3 + 2.4 * power); if (ring) p.ring.rotation.z = spin; if (gun) { p.gun.position.fromArray(gun.at); p.gun.rotation.y = train; }
  },
});
const FLY = { origin: true, unit: 7, paints: PRISON_PAINTS, pose() {} };
/** The riot plate on a shuttle's nose: taller than the ship, bowed, a lit slit to see by and two slots to fire through. */
function riot(k) {
  shuttle(k); for (let i = -2; i <= 2; i++) { const x = i * 2.35, z = -7.6 + Math.abs(i) ** 1.6 * 0.42, rot = [0, -i * 0.17, 0]; box(k, [2.5, 13, 0.8], [x, 0, z], i % 2 ? 'body' : 'patch', { cut: 0.25, rot }); box(k, [2.52, 1.5, 0.3], [x, -5, z - 0.45], 'accent', { cut: 0, rot }); for (let q = 0; q < 2; q++) box(k, [0.6, 1.9, 0.34], [x - 0.6 + q * 1.2, -5, z - 0.5], 'soot', { cut: 0, rot: [0, -i * 0.17, 0.6] }); for (const y of [-6.4, 6.4]) box(k, [2.6, 0.8, 1.3], [x, y, z], 'metal', { cut: 0.2, rot }); for (const y of [-3.4, 1, 5.4]) k.rod([x, y, z - 0.3], [x, y, z - 0.75], 0.24, { seg: 6, paint: 'metal' }); }
  box(k, [6.4, 1.5, 0.5], [0, 3.1, -8], 'dark', { cut: 0.2 }); box(k, [5.6, 0.75, 0.3], [0, 3.1, -8.2], 'vein', { cut: 0 }); for (const s of [-1, 1]) { box(k, [1.5, 1.5, 0.7], [s * 2.3, -0.9, -7.8], 'dark', { cut: 0.2 }); k.rod([s * 2.3, -0.9, -7.4], [s * 2.3, -0.9, -10], 0.36, { seg: 8, paint: 'metal' }); box(k, [0.7, 13, 1.6], [s * 5.9, 0, -5.9], 'metal', { cut: 0.2, rot: [0, -s * 0.4, 0] }); for (const y of [-1.2, 1.4]) k.rod([s * 1.5, y * 0.7, -2.6], [s * 4, y * 2.4, -6.6], 0.34, { seg: 6, paint: 'metal' }); }
  for (const [x, y, l, a] of [[-3.4, 5.2, 3, 0.7], [1.2, 0.8, 4, -0.9], [3.6, -2.6, 2.6, 0.5], [-1, -2.8, 2.2, 1.1]]) box(k, [0.16, l, 0.2], [x, y, -7.55 + Math.abs(x / 2.35) ** 1.6 * 0.42 - 0.42], 'mark', { cut: 0, rot: [0, 0, a] });
}
/** A piece of scrap out of the barge's guns: a torn plate, its edge still glowing. */
const scrap = (n) => (k) => { for (let i = 0; i < 3; i++) box(k, [2 + 3 * hash(i, n), 0.45, 1.6 + 3 * hash(i, n + 3)], [(hash(i, n + 4) - 0.5) * 2.6, (hash(i, n + 5) - 0.5) * 0.8, (hash(i, n + 6) - 0.5) * 2.6], ['body', 'primer', 'patch'][(i + n) % 3], { cut: 0.05, rot: [hash(i, n + 7) - 0.5, hash(i, n + 8) * 3, hash(i, n + 9) - 0.5] }); box(k, [2.6, 0.5, 0.4], [0, 0, -1.6], 'lamp', { cut: 0, rot: [0, 0.4 * n, 0.2] }); for (let i = 0; i < 3; i++) k.rod([i - 1, 0, 1], [(i - 1) * 1.8, 0.8 * hash(i, n), 3 + hash(i, 2)], 0.16, { seg: 4, paint: 'metal' }); };
export const RIOT = { ...FLY, name: 'a riot ship', radius: 9, pieces: { all: { draw: riot } } }, SCRAP = [0, 1, 2].map((n) => ({ ...FLY, name: `scrap ${n}`, radius: 4, pieces: { all: { draw: scrap(n) } } }));


// ---------- 2. the barge ----------

/** Her bridge: half of the navy's tower, its side blown out, its decks bare; and the gang's own work leant into the gap. */
function bridge(k) {
  k.turned(([x, y, z]) => [x * 1.16, 20 + (y - 19) * 1.16, 54 + (z - 44) * 1.16], () => tower(k)); }
function tower(k) {
  const z = 44;
  armoured(k, [[z - 8, cutBox(5.4, 2.6, 1, 0, 19)], [z + 9, cutBox(6, 2.6, 1, 0, 19)]], { of: GREY, salt: 130, across: 2 });
  const wall = armoured(k, [[z - 5.6, cutBox(2.2, 5.6, 0.8, -3.2, 26.6)], [z + 6, cutBox(2.6, 6, 0.8, -3.2, 26.6)]], { of: GREY, salt: 133, across: 3, faces: [0, 1, 6, 7, 2], long: 2.6 });
  for (const u of [0.2, 0.44, 0.68]) lights(k, wall, 6, u, [z - 5, z + 5.4], { gap: 0.95, wide: 0.5, tall: 0.46, off: 0.3, on: 0.7, salt: u * 10 }); lights(k, wall, 7, 0.5, [z - 5, z + 5], { gap: 1, wide: 0.4, tall: 0.3, off: 0.3, on: 0.4 });
  for (let d = 0; d < 4; d++) { const y = 21.6 + d * 3.1, out = 4.6 - d * 0.7 + hash(d) * 1.2; k.box([out + 2, 0.4, 10.4 - d], [-1 + out / 2, y, z + 0.2], { paint: 'dark', both: false }); for (let i = 0; i < 6; i++) { const x = out + hash(i, d) * 1.2 - 0.6; k.rod([x, y, z - 4.6 + i * 1.8], [x + 0.9 * (hash(i, d + 4) - 0.2), y + 0.9 + 1.5 * hash(i, d + 2), z - 4.6 + i * 1.8 + hash(i, 5) - 0.5], 0.16, { seg: 4, paint: 'primer' }); if (hash(i, d + 9) > 0.35) k.box([0.5, 1.3, 1], [-0.9, y + 1, z - 4.4 + i * 1.7], { paint: 'vein', both: false, cut: 0 }); } }
  truss(k, [4.6, 21, z - 4], [2.6, 35, z - 3], 2.6, 2.6, 6, { w1: 1.8, h1: 1.8, up: [0, 0, 1], r: 0.24 }); truss(k, [5, 21, z + 5], [2.8, 33, z + 4], 2.4, 2.4, 5, { w1: 1.8, h1: 1.8, up: [0, 0, 1], r: 0.24 });
  cabin(k, [6.4, 2.8, 8], [2.2, 27.4, z + 0.4], { salt: 7, paint: 'primer', on: 0.9, turn: 0.1 }); cabin(k, [8.4, 2.6, 6.6], [0.4, 34, z - 1], { salt: 8, paint: 'patch', on: 1, turn: -0.06 }); k.box([9.6, 0.6, 7.6], [0.4, 35.9, z - 1], { paint: 'accent', both: false });
  for (const [x, h, r] of [[-3, 11, 0.3], [2.6, 7, 0.2]]) k.rod([x, 35.6, z + 1], [x - 0.8, 35.6 + h, z + 2.6], r, { r1: 0.07, seg: 5, paint: 'metal' }); k.box([5, 0.2, 0.24], [-3.4, 42, z + 1.9], { paint: 'metal', both: false }); k.box([0.6, 0.6, 0.6], [-3.8, 46.6, z + 2.6], { paint: 'lamp', both: false });
  flood(k, [3.6, 32.4, z - 5], [0.1, -0.4, -1], 0.8); smallGun(k, [4.6, 22.4, z - 6.6], [0, 1, 0], { r: 1.2, yaw: 0.4 }); for (const s of [-1, 1]) cable(k, [s * 3, 36.4, z], [s * 5, 18, z - 24], 1.4, [0, -1, 0], { r: 0.14 });
}

/** Her scrap guns, at the head of the yard: where each short barrel's mouth is. */
export const BARRELS = [0, 1].flatMap((row) => Array.from({ length: 5 - row }, (_, i) => [(i - (4 - row) / 2) * 6.6, -7.6 + row * 6, -52 + row * 2]));
/** One of her two cell blocks, `s` -1 or 1, with the guns on its roof and the prow before it. */
export function block(k, s) {
  const x = s * 25; armoured(k, [[-40, cutBox(8, 9, 1.8, x, 0)], [46, cutBox(8, 9, 1.8, x, 0)]], { of: GREY, salt: 7 + s, across: 3, long: 4.6, faces: [0, 1, 7, 3, 4, 5], ends: ['dark', 'dark'], rise: 0.26 });
  placed(k, [x + s * 8.6, -6.4, 3], s > 0 ? 0 : Math.PI, () => bars(k, 2, 28, 5 + s)); placed(k, [x - s * 8.6, -6.4, 8], s > 0 ? Math.PI : 0, () => bars(k, 2, 24, 9 + s));
  for (const [i, z] of [-41, -19.5, 3, 25.5, 47].entries()) { beam(k, [x + s * 9.8, 8.4, z], [x + s * 9.8, -8.6, z], 1.5, 2.2, { up: [0, 0, 1], of: i % 2 ? BLACK : GREY, salt: i, small: 0.3 }); beam(k, [x + s * 9.6, 8.6, z], [x + s * 2, 11, z], 1.2, 2, { up: [0, 0, 1], of: BLACK, salt: i + 9 }); for (const y of [7, -7]) box(k, [3.6, 1.8, 5], [x + s * 10, y, z], 'dark', { cut: 0.3 }); }
  // Her two prows, blunt and burnt black, that hold the yard's mouth between them.
  const p = armoured(k, [[-66, cutBox(4.4, 6.6, 1.6, x + s * 1.6, 0.4)], [-60, cutBox(7, 9, 2, x + s * 0.6, 0)], [-40, cutBox(8.8, 10.4, 2.2, x, 0)]], { of: s > 0 ? BLACK : GREY, salt: 21 + s, across: 3, long: 4, faces: [0, 1, 2, 3, 4, 5, 6, 7], ends: ['dark', 'dark'], rise: 0.3 }); hazard(k, p, 0, [-48, -43], [0.04, 0.96], { bar: 0.7 }); for (const j of [2, 6]) lights(k, p, j, 0.55, [-58, -42], { gap: 1.4, wide: 0.5, tall: 0.4, off: 0.3, on: 0.5, salt: j }); box(k, [9, 11, 1.6], [x + s * 1.4, 0.2, -66.6], 'patch', { cut: 1.4 });
  if (s < 0) { [[2, -4, 8, 9, 'accent', 0.1], [-2.6, 3, 7, 8, 'primer', -0.12], [3, 6, 6, 6, 'patch', 0.2]].forEach(([y, z, h, l, paint, a], q) => box(k, [0.7, h, l], [x - 10.4 - q * 0.2, y, 14 + z], paint, { cut: 0.15, rot: [a, 0, 0] })); }
  for (const z of [-32, 14, 34]) tinyGun(k, [x + s * 4, 9.4, z], [0, 1, 0], s * 0.8, 1.7); k.repainted(s > 0 ? { body: 'iron', patch: 'keen' } : {}, () => mainGun(k, [x, 9.6, s > 0 ? 4 : 28], [0, 1, 0], { r: 2.4, yaw: 0.6, pitch: 0.12, square: s < 0 })); pipes(k, [[x - s * 5, 9.8, -36], [x - s * 5, 9.8, 44]], 0.34, 2, { side: [0, 1, 0] });
}
/** The shuttles that stand in her yard. */
export const parked = (k) => { for (const [i, [x, z]] of [[-9, 4], [0, -2], [9, 6], [-9, 20], [9, 22], [0, 30]].entries()) placed(k, [x, -5.7, z], 0.06 * (i - 2), () => shuttle(k)); };
/** Between the blocks: the yard, its floor lit along its edges, the scrap guns before it and the engines behind. */
export function middle(k) {
  armoured(k, [[-44, cutBox(16.6, 2.4, 1, 0, -10)], [48, cutBox(16.6, 2.4, 1, 0, -10)]], { of: [['dark', 0.6], ['patch', 0.4]], salt: 33, across: 5, long: 5, faces: [0, 1, 3, 4, 5, 7], rise: 0.12, small: 0.2 });
  for (const s of [-1, 1]) { for (let i = 0; i < 15; i++) box(k, [0.8, 0.3, 2.2], [s * 13.6, -7.3, -22 + i * 4.6], i % 3 ? 'vein' : 'accent', { cut: 0 }); box(k, [0.7, 0.24, 62], [s * 4.6, -7.4, 14], 'accent', { cut: 0 }); }
  for (const z of [15, 39]) { for (const s of [-1, 1]) truss(k, [s * 17, 9, z], [s * 12, 20, z], 2, 2, 3, { up: [0, 0, 1], r: 0.3 }); truss(k, [-12.6, 20, z], [12.6, 20, z], 2.4, 2.4, 8, { r: 0.32 }); for (const x of [-7, 0, 7]) flood(k, [x, 18.4, z], [0, -1, -0.2], 0.9); }
  // The battery: short fat barrels in a slab of plate, with the heap of scrap and the chutes that feed them behind.
  armoured(k, [[-46, cutBox(16.8, 6.4, 1.6, 0, -4.6)], [-34, cutBox(16.8, 6.8, 1.6, 0, -4.2)]], { of: [['primer', 0.5], ['patch', 0.5]], salt: 44, across: 5, long: 4, faces: [0, 1, 4, 7], ends: ['dark', 'dark'], rise: 0.3 });
  for (const [i, [x, y, z]] of BARRELS.entries()) { k.drum([x, y], [[z, 2.1, 2.1, 'soot'], [z, 3, 3, 'metal'], [z + 1.2, 3.1, 3.1, i % 3 ? 'patch' : 'accent'], [z + 3, 2.7, 2.7, 'dark'], [z + 6, 2.7, 2.7, 'metal'], [z + 8, 3, 3, 'dark']], { seg: 20, both: false }); k.drum([x, y], [[z + 1.6, 0.01, 0.01, 'soot'], [z + 1.6, 2.2, 2.2, 'soot'], [z, 2.2, 2.2, 'soot']].toReversed(), { seg: 20, both: false }); }
  for (let i = 0; i < 90; i++) { const u = hash(i, 1), v = hash(i, 2), high = 9 * (1 - Math.abs(u - 0.5) * 1.7) * (1 - v * 0.7); box(k, [2 + 3 * hash(i, 3), 0.6, 1.6 + 3 * hash(i, 4)], [(u - 0.5) * 27, -6 + high * hash(i, 5), -32 + 15 * v], ['body', 'primer', 'patch', 'iron', 'dark'][i % 5], { cut: 0.05, rot: [hash(i, 6) * 2, hash(i, 7) * 3, hash(i, 8) * 2] }); }
  for (const s of [-1, 1]) { beam(k, [s * 8, 3, -22], [s * 7, 3.6, -36], 2.4, 0.5, { of: [['accent', 0.6], ['dark', 0.4]], salt: s }); box(k, [6, 3, 4], [s * 7, 3.4, -37], 'patch', { cut: 0.6 }); }
  // Her stern: one great engine block across her whole breadth, the torn bridge on one side of it.
  const e = armoured(k, [[44, cutBox(31, 9.6, 2.4)], [60, cutBox(32, 9.8, 2.4)], [68, cutBox(28, 8, 2.2)]], { of: GREY, salt: 55, across: 7, long: 4.6, faces: [0, 1, 2, 3, 4, 5, 6, 7], ends: ['dark', 'dark'], rise: 0.28 }); for (const j of [2, 6]) louvres(k, e, j, [48, 62], [0.16, 0.84], 10, 0.6); hazard(k, e, 0, [45, 47.4], [0.1, 0.9], { bar: 0.8 });
  for (const x of [-21, -7, 7, 21]) k.bell([x, 0, 74], 5, 5, { still: true, both: false, long: 1.1 }); k.turned(([x, y, z]) => [x - 19, y - 8.6, z + 2], () => bridge(k));
}
/** What stands where on her. */
export const BARGE_MOUNTS = { radius: 90, turrets: [{ at: [25, 9.6, -26], up: 1 }, { at: [-25, 9.6, -12], up: 1 }, { at: [0, -12.6, 18], up: -1 }], beam: { at: [8, 9.8, 56], up: 1 } };
export const BARGE = shipOf({ name: 'the barge', ...BARGE_MOUNTS, hull: (k) => { block(k, -1); block(k, 1); middle(k); parked(k); } });
export const AMBER = 0xff8a2a, HOT = 0xff6a1c, COLD = 0x7fc4ff;
export const rockModel = (name, object) => ({ name, origin: true, unit: 10, radius: 60, pieces: { all: { object } }, pose() {} });
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ROCKS = [...[21, 34, 55].map((seed, i) => rockModel(`rock ${i}`, plainRock(seed, 10, { base: 0x9a8d7e, dark: 0x483f37 }))), rockModel('great rock', () => new THREE.Mesh(rockOf(91, 90, (v, n) => ({ p: v.clone().multiplyScalar(22 * skinOf(v, n)).toArray() })), stone({ base: 0x9a8d7e, dark: 0x483f37, scale: 0.13 }))), rockModel('ore', plainRock(77, 10, { base: 0xff9a40, dark: 0x7a2a08 }))];
export const of = (model, o, p) => on(o, p.map((v) => v * model.unit));
export const rock = (things, i, at, size, turn = 0) => things.push({ model: `rock ${i}`, at, scale: size / 100, yaw: turn, pitch: turn * 0.7 });
/** An engine's flame at `p` of the drawing, burning aft. */
export const drive = (fx, model, o, p, r, long, hex = HOT) => { const a = of(model, o, p), w = sub(of(model, o, add(p, [0, 0, 1])), a); put(fx, 'flame', [a, w, r * model.unit, long, hex, 0.8]); put(fx, 'glow', [a, r * model.unit * 1.7, hex, 0.32]); };
