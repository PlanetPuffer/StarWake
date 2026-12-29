// What every design of the prison ship carries: revolver drums of rockets on turrets, the catch-beam that holds a ship where it is, rows of
// barred cell windows, prison shuttles with riot plates to put on their noses; and `shipOf`, that stands them on a hull (prisonships.js).
import * as THREE from 'three';
import { tinyGun } from '../../../src/gen/capitals/works.js';
import { PAINTS, TAU, armoured, beam, cable, cutBox, hash, hazard, lampOf, clamp, loft, rolled } from './parts.js';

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
