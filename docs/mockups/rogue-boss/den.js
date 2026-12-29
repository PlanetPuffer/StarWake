// 3. The hideout: a hollowed asteroid under way on stolen engines, split across by an old wound. Its two halves are held together by
// great steel staples; between them lie decks cut into the stone, cranes, docks with ships in them, and at the bottom a warship's reactor.
import * as THREE from 'three';
import { mainGun, terraceGun } from '../capital-look/parts.js';
import { PAINTS, TAU, armoured, beam, cabin, cable, clamp, cutBox, flood, hash, hazard, lampOf, mix, noiseOf, rockOf, skinOf, stone, stood, truss } from './parts.js';

const STEEL = [['body', 0.62], ['patch', 0.22], ['primer', 0.1], ['iron', 0.06]];
const SEED = 47, NOISE = noiseOf(SEED), SIZE = [47, 36, 41], FLOOR = 5.2; // half its length, height, depth; how high a deck is
const ROCK = { base: 0xa89a8a, dark: 0x54493f, raw: 0x8a7060, scale: 0.1 };
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** The wound: where it runs across the rock (x at a height and depth), and half how wide it stands open: wide in front (-z) and on top, shut behind. */
export const seamAt = (y, z) => 7 + y * 0.34 + 4.5 * Math.sin(y * 0.13 + z * 0.05 + 1) + 2 * Math.sin(y * 0.41 + z * 0.17);
export const gapAt = (y, z) => mix(13, 1.4, smooth(-32, 30, z)) * (1 + 0.012 * y);
/** How deep the hollow is cut into half `s` at a height and depth of the wall: a bowl, its decks stepped. */
export function hollow(s, y, z) {
  const lev = Math.round(y / FLOOR) * FLOOR, r = Math.hypot((lev + 1) / 23, (z + 8) / 25), bowl = Math.max(0, 1 - r * r), step = 1 - smooth(1.5, 2.5, Math.abs(y - lev)); // (a rib of stone left at each deck's edge)
  return 17 * Math.sqrt(bowl) * mix(0.66, 1, step) + (bowl > 0 ? 2.2 * Math.abs((lev / FLOOR) % 2) : 0);
}
/** Half `s` of the rock (-1 left, 1 right), as it lies when whole. */
function half(s) {
  return rockOf(SEED, 88, (v, n) => {
    const r = skinOf(v, n), p = [v.x * r * SIZE[0], v.y * r * SIZE[1], v.z * r * SIZE[2]], rag = 1.6 * n(p[1] * 0.12, p[2] * 0.12, 3, 4), wall = seamAt(p[1], p[2]) + s * (gapAt(p[1], p[2]) + rag);
    const over = s * (wall - p[0]); // how far past its wall this point is
    if (over <= -3) return { p };
    if (over <= 0) return { p: [p[0] - s * -0.0, p[1], p[2]], raw: smooth(-3, 0, over) * 0.8 };
    const depth = hollow(s, p[1], p[2]);
    return { p: [wall + s * (depth + 0.5 * n(p[1] * 0.4, p[2] * 0.4, 8, 3)), p[1], p[2]], raw: 1, glow: 0 };
  });
}
/** What half `s` carries. */
function works(k, s) {
  const wallX = (y, z, out = 0) => seamAt(y, z) + s * (gapAt(y, z) + hollow(s, y, z) - out);
  for (let f = -3; f <= 4; f++) { // its decks: a floor edge with a rail of light, houses and stores on it, girders over it
    const y = f * FLOOR - 1.9, reach = 25 * Math.sqrt(Math.max(0, 1 - ((f * FLOOR + 1) / 23) ** 2));
    for (let z = -8 - reach + 3; z < -8 + reach - 3; z += 4.4) {
      const X = seamAt(f * FLOOR, z) + s * (gapAt(f * FLOOR, z) + 3.5 + hash(f, z) * 2), in_ = wallX(f * FLOOR, z + 2.2, 0), w = Math.max(3, Math.abs(in_ - X)), i = Math.round(z * 3) + f * 17;
      k.box([w, 0.6, 4.3], [X + s * w / 2, y, z + 2.2], { paint: 'body', both: false, cut: 0.1 }); k.box([0.5, 1, 4.36], [X, y, z + 2.2], { paint: hash(i, 2) > 0.7 ? 'accent' : 'patch', both: false, cut: 0.1 }); k.box([0.2, 0.22, 3.4], [X - s * 0.32, y + 0.1, z + 2.2], { paint: 'vein', both: false, cut: 0 });
      const what = hash(i, 5);
      if (what < 0.62) cabin(k, [3.4, 2.7, 3.7], [X + s * (3 + 2 * hash(i, 6)), y + 1.7, z + 2.1], { salt: i, paint: ['body', 'patch', 'primer', 'iron'][Math.floor(hash(i, 7) * 4)], on: 0.75 });
      else if (what < 0.8) for (let q = 0; q < 3; q++) k.rod([X + s * 2.4, y + 0.3, z + 0.8 + q * 1.3], [X + s * 2.4, y + 2.6, z + 0.8 + q * 1.3], 0.6, { seg: 10, paint: q % 2 ? 'accent' : 'metal' });
      if (hash(i, 8) > 0.6) k.rod([X + s * 0.6, y, z + 0.4], [X + s * 0.6, y + FLOOR, z + 0.4], 0.34, { seg: 4, paint: 'metal' });
    }
  }
  // Slips that stand out into the wound, each with a cradle and lamps.
  for (const [y, z, l] of s > 0 ? [[7.2, -26, 9], [-7.6, -20, 8]] : [[1.6, -27, 8], [13.4, -20, 8]]) { const X = seamAt(y, z) + s * (gapAt(y, z) + 1); truss(k, [X + s * 6, y - 1.6, z], [X - s * l, y - 1.6, z], 3.4, 1.4, 6, { r: 0.24 }); k.box([l + 6, 0.3, 3], [X + s * (6 - l) / 2, y - 0.8, z], { paint: 'dark', both: false }); for (let i = 0; i < 5; i++) for (const e of [-1, 1]) k.box([0.4, 0.3, 0.4], [X + s * 4 - s * i * (l / 5 + 0.8), y - 0.55, z + e * 1.4], { paint: 'vein', both: false, cut: 0 }); flood(k, [X, y + 3.4, z + 2.4], [-s, -0.7, 0], 0.7); k.rod([X + s * 1, y - 1, z + 2.6], [X, y + 3.6, z + 2.6], 0.22, { seg: 4, paint: 'accent' }); }
  // Guns in the stone, each on a steel drum.
  const skin = (yaw, pitch) => { const v = new THREE.Vector3(Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), -Math.cos(pitch) * Math.cos(yaw)), q = v.clone().multiply(new THREE.Vector3(...SIZE)).multiplyScalar(skinOf(v, NOISE)); return [q, v.clone().divide(new THREE.Vector3(...SIZE)).normalize()]; };
  for (const [yaw, pitch, r] of s > 0 ? [[0.8, 0.12, 1.7], [0.98, -0.34, 1.5], [0.72, 0.62, 1.4], [1.25, 0.2, 1.6], [1.7, -0.1, 1.6]] : [[-0.95, -0.02, 1.7], [-1.02, 0.5, 1.4], [-0.98, -0.5, 1.4], [-1.45, 0.16, 1.5]]) {
    const [q, n] = skin(yaw, pitch), at = q.clone().multiplyScalar(0.97);
    stood(k, at.toArray(), n.toArray(), [0, 1, 0], r, () => { // a drum of armour sunk in the stone, a slab of plate on either side of it, its lamps
      k.drum([0, 0], [[-3.4, 2.9, 2.9, 'dark'], [-0.2, 2.6, 2.6, 'body'], [0.1, 2.5, 2.5, 'accent'], [0.25, 2.3, 2.3, 'dark'], [0.25, 0.01, 0.01, 'dark']], { stand: [0, 0], seg: 22, both: false });
      for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; k.turned(([x, y, z]) => [x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a)], () => { k.box([1.35, 3, 0.7], [0, -1.7, 2.95], { paint: i % 5 === 1 ? 'primer' : i % 5 === 3 ? 'patch' : 'body', both: false }); if (i % 2) k.box([0.5, 0.2, 0.2], [0, 0.02, 3.1], { paint: 'lamp', both: false, cut: 0 }); }); }
    });
    (hash(yaw) > 0.5 ? mainGun : terraceGun)(k, at.clone().addScaledVector(n, r * 0.4).toArray(), n.toArray(), { r: r * 1.75, yaw: s * 1.2, pitch: 0.12 });
  }
  // A plate off a dead ship over an old hole, lit windows cut in the stone, masts.
  for (let i = 0; i < 46; i++) { const yaw = s * (0.35 + 1.5 * hash(i, 11)), pitch = (hash(i, 12) - 0.5) * 1.5, [q, n] = skin(yaw, pitch); stood(k, q.multiplyScalar(0.985).toArray(), n.toArray(), [0, 1, 0], 1, () => { const l = 1 + 2.4 * hash(i, 13); k.box([l * 1.5 + 0.7, 1.4, 1.3], [0, 0, 0], { paint: 'body', both: false }); for (let c = 0; c < l * 1.5; c++) k.box([0.62, 0.2, 0.6], [(c - l * 0.75 + 0.5) * 0.98, 0.72, 0], { paint: 'vein', both: false, cut: 0 }); }); }
  for (let i = 0; i < 5; i++) { const [q, n] = skin(s * (0.4 + 0.3 * i), 0.95 - 0.2 * i); stood(k, q.multiplyScalar(0.98).toArray(), n.toArray(), [0, 0, -1], 1, () => { k.box([2.6, 1.6, 2.6], [0, 0.3, 0], { paint: 'dark', both: false }); k.rod([0, 0, 0], [0, 7 + 4 * hash(i, s), 0], 0.24, { r1: 0.07, seg: 5, paint: 'metal' }); k.box([0.5, 0.5, 0.5], [0, 7 + 4 * hash(i, s), 0], { paint: 'lamp', both: false }); }); }
  const [q, n] = skin(s * (s > 0 ? 1.05 : 1.7), s > 0 ? 0.5 : -0.4); stood(k, q.multiplyScalar(0.95).toArray(), n.toArray(), [0, 1, 0], 1, () => { armoured(k, [[-7, cutBox(5.5, 1.4, 0.5)], [7, cutBox(4.6, 1.2, 0.5)]], { faces: [0, 2, 6], across: 4, long: 3, of: s > 0 ? [['iron', 0.85], ['patch', 0.15]] : [['primer', 0.8], ['patch', 0.2]], salt: 7 }); });
  if (s < 0) engines(k);
}
/** Three great drives let into its back, none of them a pair. */
function engines(k) {
  for (const [x, y, r, paint, ring] of [[-17, 9, 7.4, 'primer', 'square'], [-13, -13, 6, 'iron', 'round'], [-31, -3, 5, 'patch', 'round']]) {
    k.drum([x, y], [[22, 0.01, 0.01, 'dark'], [22, r * 1.25, r * 1.25, 'body'], [34, r * 1.2, r * 1.2, 'accent'], [35.4, r * 1.16, r * 1.16, 'dark'], [36, r * 1.02, r * 1.02, paint], [44, r, r, 'dark'], [46, r * 0.9, r * 0.9, 'dark'], [46, 0.01, 0.01, 'dark']], { ring, seg: 26, both: false });
    k.bell([x, y, 46 + r * 0.9], r * 0.9, r * 0.9, { ring, still: true, both: false, long: 1.1 });
  }
}
/** The steel that holds it shut: staples over the wound's lip in front and on top, and cables across. */
const STAPLES = [[25, -20, 0.6], [11, -37, 0.12], [-21, -30, -0.5], [31, 6, 1.1]];
function staple(k, i) {
  const [y, z, lean] = STAPLES[i], x = seamAt(y, z), g = gapAt(y, z) + 5, n = [0, Math.sin(lean), -Math.cos(lean)], up = [0, Math.cos(lean), Math.sin(lean)], P = (a, o, u = 0) => [x + a, y + n[1] * o + up[1] * u, z + n[2] * o + up[2] * u];
  beam(k, P(-g - 2, 3.4), P(g + 2, 3.4), 1.7, 1.2, { up: n, salt: i * 7, across: 2, of: STEEL, long: 3, small: 0.8, rise: 0.2, then: (h, l) => { for (const j of [0]) for (const at of [0.08, 0.42, 0.76]) hazard(k, h, j, [l * at, l * (at + 0.16)], [0.05, 0.95], { bar: 0.6, rise: 0.36 }); } });
  for (const s of [-1, 1]) { beam(k, P(s * g, 4), P(s * (g + 1), -7), 1.7, 1.5, { w1: 1.3, h1: 1.1, up, of: STEEL, salt: i + s, rise: 0.2 }); k.box([5, 4.8, 1.4], P(s * (g + 0.6), 0.6), { paint: 'patch', both: false, rot: [-lean, 0, 0] }); for (const a of [-1, 1]) for (const u of [-1, 1]) k.box([0.9, 0.9, 1], P(s * (g + 0.6) + a * 1.9, 1.5, u * 1.8), { paint: 'metal', both: false, rot: [-lean, 0, 0] }); }
  for (const u of [-1, 1]) k.rod(P(-g + 1, 3.2, u * 2.3), P(g - 1, 3.2, u * 2.3), 0.36, { seg: 8, paint: 'dark' }); // the screws that draw it tight
}
/** What hangs between the halves: gangways, a crane on rails, cables, and at the bottom the heart. */
function between(k) {
  for (const [y, z, r] of [[10, -9, 0.26], [-12, -12, 0.26], [18, -16, 0.26]]) { const c = seamAt(y, z), g = gapAt(y, z) + 7; truss(k, [c - g, y, z], [c + g, y + 1.5, z + 2], 2, 1.8, 8, { r, paint: hash(y) > 0.5 ? 'accent' : 'patch' }); }
  for (let i = 0; i < 12; i++) { const y = -18 + i * 3.6, z = -26 + 20 * hash(i, 2), c = seamAt(y, z), g = gapAt(y, z) + 6; cable(k, [c - g, y + 2 * hash(i, 3), z], [c + g, y + 2 * hash(i, 4), z + 3], 2 + 2 * hash(i, 5), [0, -1, 0], { r: 0.13, n: 6 }); }
}
function heart(k) { // the reactor out of a warship, in its cradle
  k.drum([0, 0], [[-7, 0.01, 0.01, 'dark'], [-7, 3.6, 3.6, 'body'], [-5, 4.4, 4.4, 'iron'], [-3.2, 4.4, 4.4, 'dark'], [-3, 3, 3, 'lamp'], [3, 3, 3, 'dark'], [3.2, 4.4, 4.4, 'iron'], [5, 4.4, 4.4, 'body'], [7, 3.6, 3.6, 'dark'], [7, 0.01, 0.01, 'dark']], { stand: [0, 0], seg: 20, both: false });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, p = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r]; k.rod(p(4.3, -4), p(4.3, 4), 0.5, { seg: 6, paint: 'metal' }); if (i % 2) { k.rod(p(4.4, 4.4), p(13, 7), 0.6, { seg: 6, paint: 'primer' }); k.rod(p(4.4, -4.4), p(13, -8), 0.6, { seg: 6, paint: 'body' }); } }
}
export const HEART = [seamAt(-2, 6), -2, 5];
const HINGE_Z = 40;
export const DEN = {
  name: 'the hideout', origin: true, unit: 10, radius: 60, paints: PAINTS, travel: { split: [0, 1] },
  pieces: {
    body: { draw(k) { k.box([1, 1, 1], [seamAt(0, 0), 0, 0], { paint: 'dark', both: false }); } },
    left: { draw: (k) => works(k, -1), on: 'body' }, right: { draw: (k) => works(k, 1), on: 'body' },
    leftRock: { object: () => new THREE.Mesh(half(-1), stone(ROCK)), on: 'left' }, rightRock: { object: () => new THREE.Mesh(half(1), stone(ROCK)), on: 'right' },
    between: { draw: between, on: 'body' }, heart: { draw: heart, at: HEART, on: 'body', paints: { lamp: 0x8fe8ff } },
    ...Object.fromEntries(STAPLES.map((_, i) => [`staple${i}`, { draw: (k) => staple(k, i), on: 'body' }])),
    warm: { object: lampOf(0xffa050, 22, 520, [seamAt(6, -14), 8, -14]), on: 'body' }, low: { object: lampOf(0xff9440, 18, 460, [seamAt(-10, -18), -11, -18]), on: 'body' }, cold: { object: lampOf(0x70d8ff, 16, 380, [HEART[0], HEART[1], HEART[2] - 7]), on: 'body' },
  },
  /** `split`: how far the wound has torn open, its halves turning about the back of it; `lost`: staples gone; `lamps`: how bright it is lit. */
  pose({ split = 0, lost = [], drift = 0, lamps = 1 }, p) {
    for (const [name, power] of [['warm', 22], ['low', 18], ['cold', 16]]) p[name].children[0].intensity = power * 100 * lamps;
    for (const s of [-1, 1]) { const o = p[s < 0 ? 'left' : 'right'], a = -s * 0.42 * split; o.rotation.y = a; o.position.set(-Math.sin(a) * HINGE_Z + s * drift, 0, HINGE_Z - Math.cos(a) * HINGE_Z); }
    STAPLES.forEach((_, i) => { p[`staple${i}`].visible = !lost.includes(i); }); p.between.visible = split < 0.25;
  },
};
