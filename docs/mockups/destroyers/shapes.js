// Four rough destroyers, two a navy (a design round: nothing of it is in the game). Each is drawn 20 long, nose -z, up +y,
// and stood UNIT times as large: about 100 of the world's units. `open` draws it ready to fire.
import { armour, windows } from '../../../src/gen/warships/fittings.js';
import { DRONE_UNIT, drawDrone } from '../../../src/gen/warships/swarm.js';

export const UNIT = 5;
const SIDES = [1, -1];
const DRONE = DRONE_UNIT / UNIT; // a drone at the size it has in the game

/** Gunmetal and muted bronze; ivory and blue. `iron` and `keen` are the Swarm's own steel, for the drones the Compact carries. */
const HEGEMONY = Object.freeze({ body: 0x646b76, accent: 0x8e6a42, patch: 0x4d545f, dark: 0x30353d, metal: 0x878e98, soot: 0x15161a, glass: 0x0a1118, fire: 0xffb070, lamp: 0xff8a34, vein: 0xffb060, mark: 0x5a2414 });
const COMPACT = Object.freeze({ body: 0xe6e1d2, accent: 0x2f6db5, patch: 0xc8c6bc, dark: 0x465262, metal: 0x9aa3ae, soot: 0x14181f, glass: 0x0a1118, fire: 0x9fd8ff, lamp: 0xbfe4ff, vein: 0xdcecff, iron: 0xa9b1bb, keen: 0x858e9a });

export const box = (k, size, at, paint, o = {}) => k.box(size, at, { paint, both: false, ...o });
export const pair = (k, size, at, paint, o = {}) => k.box(size, at, { paint, both: true, ...o });
/** `draw` stood on end at [x, y, z]: what is drawn towards +z points up. */
const upright = (k, [x, y, z], draw) => k.turned(([a, b, c]) => [x + a, y + c, z - b], draw);

// ---------- the Hegemony's ----------

/**
 * The rail gun, along the whole ship: the Ironmaw's two slab rails in a row of heavy yokes behind a sleeve, but open on top,
 * its bed hot between them, broad cooling fins down its sides and a burnt, flared mouth. `y` its axis, from `tip` to `end`.
 */
function railGun(k, { y, tip, end, lit, sleeve = 4.6 }) {
  const long = end - tip, mid = (tip + end) / 2, front = end - sleeve;
  for (const s of SIDES) {
    box(k, [0.5, 1.16, long - 1], [s * 0.6, y, mid + 0.5], 'dark', { cut: 0.1 });
    box(k, [0.06, 0.62, long - 1.6], [s * 0.33, y + 0.08, mid + 0.4], lit ? 'lamp' : 'mark', { cut: 0 }); // the rails' hot faces
    box(k, [0.2, 0.12, front - tip - 1.8], [s * 0.6, y + 0.6, (tip + front) / 2 + 0.7], 'accent', { cut: 0.03 });
  }
  box(k, [0.7, 0.16, long - 1.4], [0, y - 0.5, mid + 0.4], 'soot', { cut: 0 });
  box(k, [0.34, 0.12, long - 1.8], [0, y - 0.38, mid + 0.4], lit ? 'vein' : 'lamp', { cut: 0 }); // the bed that never quite cools
  // The yokes, shut underneath and open above, and three fins between each two.
  const step = 1.75;
  for (let z = tip + 2.1, i = 0; z < front - 0.3; z += step, i++) {
    box(k, [2.3, 0.4, 0.46], [0, y - 0.72, z], 'patch', { cut: 0.08 });
    for (const s of SIDES) box(k, [0.34, 1.6, 0.46], [s * 0.98, y - 0.05, z], 'patch', { cut: 0.08 });
    if (z + step < front) for (const t of [0.5, 0.875, 1.25]) for (const s of SIDES) box(k, [0.62, 1.3, 0.16], [s * 1.1, y + 0.08, z + t], i ? 'metal' : 'soot', { cut: 0.03 });
  }
  // Its mouth: each rail swells into a thick jaw, burnt black to where the heat reached.
  for (const s of SIDES) {
    k.hull([[tip, 0.36, 0.72, 0.72, s * 0.74, y], [tip + 0.7, 0.46, 0.98, 0.98, s * 0.8, y], [tip + 1.5, 0.44, 0.94, 0.94, s * 0.8, y], [tip + 1.9, 0.32, 0.7, 0.7, s * 0.66, y]], { section: 'block', paint: (z) => (z < tip + 0.7 ? 'soot' : 'dark'), ends: ['soot', 'dark'] });
    box(k, [0.05, 0.9, 1.2], [s * 0.36, y, tip + 0.75], lit ? 'lamp' : 'mark', { cut: 0 });
  }
  box(k, [2.0, 0.34, 0.8], [0, y - 0.95, tip + 1.15], 'dark', { cut: 0.08 });
  // The sleeve over its breech, three slots open on the heat.
  const h = k.hull([[front, 1.05, 0.8, 1.0, 0, y], [front + 0.5, 1.4, 1.1, 1.1, 0, y], [end - 0.4, 1.4, 1.1, 1.1, 0, y], [end, 1.1, 0.8, 1.0, 0, y]], { section: 'block', paint: 'patch', ends: ['dark', 'dark'] });
  k.plate(h, [front + 0.55, front + 0.95], [-2.6, 2.6], { rise: 0.08, paint: 'accent' });
  for (let i = 0; i < 3; i++) {
    box(k, [1.5, 0.14, 0.42], [0, y + 1.1, front + 1.5 + i * 0.75], 'soot', { cut: 0.03 });
    box(k, [1.2, 0.1, 0.18], [0, y + 1.15, front + 1.5 + i * 0.75], lit ? 'lamp' : 'mark', { cut: 0 });
  }
}

/** The Ironmaw's own rail gun, to compare: its shapes as src/gen/warships/ironmaw.js `gunRails` draws them, its middle at 0. */
function ironmawRails(k) {
  const long = 7, z = long / 2, tip = -z;
  for (const s of SIDES) {
    box(k, [0.24, 0.5, long - 1], [s * 0.36, 0, tip + (long - 1) / 2], 'patch', { cut: 0.07 });
    box(k, [0.14, 0.14, long - 2], [s * 0.56, -0.2, tip + long / 2], 'dark');
    box(k, [0.3, 0.4, 1.3], [s * 0.36, 0, z - 0.45], 'metal', { cut: 0.07 });
    box(k, [0.1, 0.22, long * 0.3], [s * 0.77, 0, z - 0.9 - long * 0.21], 'soot');
  }
  box(k, [0.14, 0.1, long - 1.6], [0, 0, tip + long / 2 - 0.6], 'lamp');
  k.rod([-0.7, 0, z], [0.7, 0, z], 0.2, { seg: 8, paint: 'metal' });
  for (let d = 0.35; d < long - 1.5; d += 1.15) box(k, [1.36, 0.88, 0.36], [0, -0.05, tip + d], 'dark', { cut: 0.1 });
  box(k, [1.5, 1.05, long * 0.42], [0, -0.02, z - 0.9 - long * 0.21], 'dark', { cut: 0.28 });
}

/** A seismic charge: a banded ball, a pale eye in its end. */
export function charge(k, [x, y, z], r = 0.62) {
  const ring = (t, p, by = 1) => [z + Math.sin(t) * r, Math.cos(t) * r * by, Math.cos(t) * r * by, p];
  k.drum([x, y], [ring(-1.5, 'metal'), ring(-1.1, 'metal'), ring(-0.7, 'metal'), ring(-0.32, 'dark'), ring(-0.3, 'accent', 1.1), ring(0.3, 'accent', 1.1), ring(0.32, 'metal'), ring(0.7, 'metal'), ring(1.1, 'metal'), ring(1.5, 'metal')], { seg: 14, both: false });
  k.drum([x, y], [[z + r * 0.86, 0.24, 0.24, 'dark'], [z + r * 1.08, 0.24, 0.24, 'dark'], [z + r * 1.08, 0.15, 0.15, 'lamp'], [z + r * 1.06, 0.01, 0.01, 'lamp']], { seg: 10, both: false });
}

/** The one missile that opens into six: a fat body, its six petals parted by dark seams, a blunt nose, a short tail. */
export function fatMissile(k, [x, y, z], r, long) {
  const at = (t, w, p) => [z + (t - 0.5) * long, r * w, r * w, p];
  k.drum([x, y], [at(0, 0.02, 'metal'), at(0, 0.34, 'metal'), at(0.09, 0.74, 'accent'), at(0.2, 0.97, 'body'), at(0.27, 1, 'body'), at(0.74, 1, 'dark'), at(0.745, 1.05, 'dark'), at(0.8, 1.05, 'body'), at(0.805, 0.98, 'body'), at(0.95, 0.86, 'soot'), at(1, 0.7, 'soot'), at(1, 0.02, 'soot')], { seg: 16, both: false });
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * Math.PI * 2;
    box(k, [0.09, 0.09, long * 0.52], [x + Math.sin(a) * r * 0.985, y + Math.cos(a) * r * 0.985, z + long * 0.005], 'soot', { cut: 0, rot: [0, 0, -a] });
  }
}

/** Three blast plates down each flank, thick slabs stood off the hull (its side at `from`) on two mounts each, their middles at [x, y] and `zs`; `bare`: the right one in the middle has blown off. */
function blastPlates(k, [x, y], zs, [thick, high, long], from, bare) {
  for (const s of SIDES) zs.forEach((z, i) => {
    for (const q of SIDES) box(k, [x - from, 0.34, 0.34], [s * (x + from) / 2, y + q * high * 0.24, z], 'metal', { cut: 0.04 });
    if (!(bare && s > 0 && i === 1)) box(k, [thick, high, long], [s * x, y, z], 'accent', { cut: 0.12 });
  });
}

/** A tray of charges along `path` ([z, y of its floor]), open aft and on top, a ball sat at each of `balls`. */
function rack(k, x, path, balls, r = 0.62) {
  const line = (w, up, down, dx, dy, paint) => k.hull(path.map(([z, y]) => [z, w, up, down, x + dx, y + dy]), { section: 'block', paint, ends: ['dark', 'dark'] });
  line(0.6, 0.08, 0.16, 0, 0, 'dark');
  for (const s of SIDES) line(0.09, 0.42, 0.1, s * 0.66, 0.05, 'accent');
  const floor = (z) => { const i = Math.max(1, path.findIndex((p) => p[0] >= z)), [a, b] = [path[i - 1], path[i]]; return a[1] + ((z - a[0]) / (b[0] - a[0])) * (b[1] - a[1]); };
  for (const z of balls) charge(k, [x, floor(z) + 0.04 + r, z], r);
}

export const bridge = (k, [x, y, z], w, h, long) => {
  const t = k.hull([[z - long / 2, w * 0.72, h * 0.45, h * 0.5, x, y + h / 2], [z - long / 4, w, h / 2, h / 2, x, y + h / 2], [z + long / 2, w * 0.9, h * 0.42, h / 2, x, y + h / 2]], { section: 'block' });
  box(k, [w * 1.36, 0.13, 0.08], [x, y + h * 0.72, z - long * 0.47], 'vein', { cut: 0 });
  k.plate(t, [z - long * 0.2, z + long * 0.4], [-0.9, 0.9], { rise: 0.1, paint: 'patch' });
};

/** A, the gun carriage: low and broad, the gun laid open along its back; two wedges of armour shoulder its mouth, the waist behind them is thin behind its blast plates, the one missile slung under it, and the charges run off the stern in two racks. */
function hegemonyA(k, { open = false } = {}) {
  railGun(k, { y: 1.05, tip: -10, end: 4.6, lit: open });
  k.hull([[-8.0, 0.8, 0.2, 0.5, 0, 0], [-5.6, 1.5, 0.25, 1.15, 0, 0], [-2.6, 1.55, 0.25, 1.35, 0, 0], [3.4, 1.8, 0.3, 1.45, 0, 0]], { section: 'belt', paint: 'patch' });
  const wedge = k.hull([[-8.9, 0.22, 0.3, 0.45, 1.45, 0.45], [-7.2, 0.55, 0.95, 1.05, 1.72, 0.4], [-3.4, 0.62, 1.3, 1.4, 1.82, 0.4], [-2.4, 0.5, 0.95, 1.2, 1.7, 0.4]], { section: 'block', both: true });
  armour(k, wedge, [-8.5, -3.4], 3, [-0.8, 1.95], { rise: 0.1, gap: 0.14, paint: (i) => (i === 1 ? 'patch' : 'body') });
  armour(k, wedge, [-7.4, -3.4], 2, [2.1, 2.9], { rise: 0.1, gap: 0.14, paint: 'body' });
  // The waist: pipes and frames, nothing over them.
  for (const z of [-1.5, 0.1, 1.7]) pair(k, [0.5, 1.5, 0.4], [1.5, 0.05, z], 'dark');
  for (const y of [-0.45, 0.1]) k.rod([1.72, y, -2.6], [1.72, y, 3.3], 0.13, { seg: 6, paint: 'metal', both: true });
  blastPlates(k, [2.62, 0.05], [-1.5, 0.35, 2.2], [0.44, 2.1, 1.68], 1.6, open);
  fatMissile(k, [0, -2.5, -1.4], 0.98, 7.0);
  for (const z of [-2.2, 0.9]) { box(k, [1.5, 0.7, 0.6], [0, -1.5, z], 'dark', { cut: 0.1 }); for (const s of SIDES) box(k, [0.3, 1.2, 0.6], [s * 0.98, -1.95, z], 'patch', { cut: 0.08 }); }
  const stern = k.hull([[3.1, 2.7, 1.25, 1.3, 0, 0.1], [3.8, 3.45, 1.5, 1.6, 0, 0.1], [6.8, 3.5, 1.5, 1.6, 0, 0.1], [8.4, 3.1, 0.95, 1.4, 0, 0.1]], { section: 'block', ends: ['dark', 'dark'] });
  armour(k, stern, [3.9, 6.7], 2, [1.15, 2.85], { rise: 0.1, gap: 0.16, paint: (i) => (i ? 'body' : 'patch') });
  k.plate(stern, [6.9, 7.3], [1.05, 2.95], { rise: 0.1, paint: 'accent', both: true });
  for (const s of SIDES) rack(k, s * 2.25, [[3.9, 1.72], [6.7, 1.72], [9.5, 0.98]], [4.7, 6.05, 7.4, 8.75]);
  pair(k, [0.9, 0.5, 1.4], [2.25, 0.75, 8.5], 'dark');
  bridge(k, [0, 1.55, 6.0], 0.95, 1.3, 1.9);
  box(k, [5.4, 2.0, 0.4], [0, 0.0, 8.5], 'dark', { cut: 0.12 });
  k.bell([1.95, -0.25, 9.7], 0.88, 0.88, { still: true, both: true });
  k.bell([0, -0.1, 9.9], 1.0, 1.0, { still: true, both: false });
}

/** B, the hammer: tall and narrow, the gun through the middle of it between a humped back and a deep keel, seen from the side between their ribs; one great missile on its back, the charges in open shelves down its stern. */
function hegemonyB(k, { open = false } = {}) {
  railGun(k, { y: -0.2, tip: -10, end: 4.4, lit: open, sleeve: 3.4 });
  const back = k.hull([[-9.0, 1.0, 0.4, 0.45, 0, 1.45], [-7.4, 1.75, 1.0, 0.6, 0, 1.5], [-4.6, 2.05, 1.35, 0.65, 0, 1.55], [1.5, 2.2, 1.55, 0.7, 0, 1.6], [4.0, 2.3, 1.55, 0.8, 0, 1.6]], { section: 'belt', ends: ['patch', 'dark'] });
  armour(k, back, [-8.8, 3.4], 5, [1.1, 2.9], { rise: 0.1, gap: 0.16, paint: (i) => (i % 2 ? 'patch' : 'body') });
  const keel = k.hull([[-8.0, 0.7, 0.3, 0.4, 0, -1.65], [-6.2, 1.45, 0.45, 0.95, 0, -1.7], [-1, 1.6, 0.45, 1.2, 0, -1.7], [4, 1.8, 0.5, 1.3, 0, -1.7]], { section: 'block', paint: 'patch' });
  armour(k, keel, [-6.0, 3.2], 4, [1.1, 2.9], { rise: 0.1, gap: 0.16, paint: 'body' });
  // Its brow and cheeks: the thick end of it.
  const cheek = k.hull([[-9.1, 0.24, 0.95, 0.9, 1.42, -0.1], [-7.9, 0.42, 1.75, 1.7, 1.62, -0.05], [-6.1, 0.42, 1.8, 1.8, 1.66, -0.05], [-5.6, 0.3, 1.5, 1.5, 1.6, -0.05]], { section: 'block', both: true });
  armour(k, cheek, [-8.8, -6.1], 2, [1.1, 3.9], { rise: 0.1, gap: 0.14, paint: (i) => (i ? 'patch' : 'body') });
  for (const z of [-3.7, -1.5, 0.7]) pair(k, [0.5, 2.9, 0.7], [1.55, -0.2, z], 'dark', { cut: 0.12 });
  const stern = k.hull([[2.7, 2.1, 2.3, 2.5, 0, 0.1], [3.7, 2.45, 3.0, 3.1, 0, 0.1], [6.8, 2.45, 2.9, 3.0, 0, 0.1], [8.5, 2.05, 2.1, 2.4, 0, 0.1]], { section: 'block', ends: ['dark', 'dark'] });
  armour(k, stern, [3.8, 6.7], 2, [0.06, 0.94],{ rise: 0.1, gap: 0.16, paint: 'patch' });
  k.plate(stern, [7.0, 7.4], [-4.9, 4.9], { rise: 0.1, paint: 'accent' });
  blastPlates(k, [2.85, 1.7], [-4.0, -1.45, 1.1], [0.44, 1.7, 2.35], 1.95, open);
  // The missile in its cradle, its nose clear of all.
  fatMissile(k, [0, 4.05, -1.5], 0.98, 7.0);
  for (const z of [-3.2, 0.5]) { box(k, [2.1, 0.6, 0.6], [0, 3.05, z], 'dark', { cut: 0.1 }); for (const s of SIDES) box(k, [0.3, 1.1, 0.6], [s * 0.98, 3.55, z], 'accent', { cut: 0.08 }); }
  for (const s of SIDES) for (const y of [0.75, -1.55]) rack(k, s * 3.1, [[3.7, y], [8.9, y]], [4.5, 5.9, 7.3]);
  for (const s of SIDES) for (const y of [0.6, -1.7]) for (const z of [4.2, 6.6]) box(k, [0.9, 0.26, 0.5], [s * 2.6, y - 0.05, z], 'dark', { cut: 0.05 });
  bridge(k, [0, 3.0, 6.0], 0.95, 1.5, 1.9);
  box(k, [3.6, 4.0, 0.6], [0, 0, 8.6], 'dark', { cut: 0.12 });
  for (const y of [1.25, -1.2]) k.bell([1.0, y, 9.8], 0.86, 0.86, { still: true, both: true });
}

// ---------- the Compact's ----------

/** A launch hatch of the deck at [x, y, z], `w` across, hinged on side `s`: a coaming, a well with a missile's head in it, a lid. */
export function hatch(k, [x, y, z], w, s, open) {
  const t = 0.16, h = 0.22;
  for (const q of SIDES) { box(k, [t, h, w], [x + q * (w - t) * 0.5, y + h / 2, z], 'patch', { cut: 0.03 }); box(k, [w - t * 2, h, t], [x, y + h / 2, z + q * (w - t) * 0.5], 'patch', { cut: 0.03 }); }
  if (!open) { box(k, [w - 0.1, 0.12, w - 0.1], [x, y + h + 0.05, z], 'body', { cut: 0.04 }); box(k, [w * 0.62, 0.05, 0.16], [x, y + h + 0.13, z], 'accent', { cut: 0 }); return; }
  box(k, [w - t * 2, 0.1, w - t * 2], [x, y + 0.05, z], 'soot', { cut: 0 });
  for (const q of SIDES) box(k, [0.06, 0.08, w - t * 2.4], [x + q * (w / 2 - t - 0.04), y + 0.16, z], 'vein', { cut: 0 });
  upright(k, [x, y, z], () => k.drum([0, 0], [[0.05, 0.34, 0.34, 'metal'], [0.3, 0.34, 0.34, 'accent'], [0.38, 0.32, 0.32, 'body'], [0.62, 0.2, 0.2, 'dark'], [0.72, 0.02, 0.02, 'dark']], { seg: 12, both: false }));
  box(k, [0.13, w - 0.12, w - 0.1], [x + s * (w / 2 + 0.1), y + h + (w - 0.12) / 2 - 0.04, z], 'body', { cut: 0.04, rot: [0, 0, -s * 0.22] });
}

/** The one great hatch, for the heavy missile that goes through armour: two leaves in a blue frame, and when they part its steel point stands up out of the well. */
export function greatHatch(k, [x, y, z], w, open) {
  const t = 0.26, h = 0.32;
  for (const q of SIDES) { box(k, [t, h, w], [x + q * (w - t) * 0.5, y + h / 2, z], 'accent', { cut: 0.05 }); box(k, [w - t * 2, h, t], [x, y + h / 2, z + q * (w - t) * 0.5], 'accent', { cut: 0.05 }); }
  if (!open) {
    for (const q of SIDES) { box(k, [w / 2 - 0.2, 0.18, w - 0.3], [x + q * (w / 4 - 0.02), y + h + 0.04, z], 'body', { cut: 0.05 }); box(k, [w * 0.3, 0.08, 0.3], [x + q * w * 0.23, y + h + 0.15, z], 'dark', { cut: 0.02 }); }
    return;
  }
  box(k, [w - t * 2, 0.1, w - t * 2], [x, y + 0.05, z], 'soot', { cut: 0 });
  for (const q of SIDES) box(k, [w - t * 2.4, 0.1, 0.08], [x, y + 0.2, z + q * (w / 2 - t - 0.05)], 'vein', { cut: 0 });
  const r = w * 0.31, up = (a, b, p) => [a * w, r * b, r * b, p];
  upright(k, [x, y, z], () => k.drum([0, 0], [up(0.03, 1, 'metal'), up(0.24, 1, 'accent'), up(0.32, 1, 'metal'), up(0.44, 0.94, 'dark'), up(0.45, 0.82, 'dark'), up(0.62, 0.6, 'dark'), up(0.76, 0.3, 'dark'), up(0.8, 0.02, 'dark')], { seg: 16, both: false }));
  for (const q of SIDES) box(k, [0.18, w / 2, w - 0.3], [x + q * (w / 2 + 0.06), y + h + w / 4 - 0.06, z], 'body', { cut: 0.05, rot: [0, 0, -q * 0.2] });
}

/** A drone of the Swarm's, its nose `out` (1 to the right, -1 to the left, 0 ahead), in the Swarm's own steel. Whole: what it breaks into is not told apart (`tag`). */
export function drone(k, at, out = 0) {
  const turn = out ? ([x, y, z]) => [at[0] - out * z, at[1] + y, at[2] + out * x] : ([x, y, z]) => [at[0] + x, at[1] + y, at[2] + z];
  k.turned(turn, () => k.repainted({ body: 'iron', patch: 'keen' }, () => k.place([0, 0, 0], DRONE, () => drawDrone({ ...k, tag: (n, draw) => draw() }))));
}

/** The jamming dish, facing ahead and a little up, `R` across its half: a deep bowl with a thick rim, its horn on three legs, a drum of a mount behind it. */
function dish(k, at, R, tilt, lit) {
  const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
  k.turned(([x, y, z]) => [at[0] + x, at[1] + y * c - z * s, at[2] + y * s + z * c], () => {
    k.drum([0, 0], [[0, 0.02, 0.02, 'patch'], [0, R * 0.2, R * 0.2, 'patch'], [-R * 0.13, R * 0.55, R * 0.55, 'body'], [-R * 0.38, R * 0.93, R * 0.93, 'accent'], [-R * 0.42, R, R, 'accent'], [-R * 0.3, R * 1.02, R * 1.02, 'patch'], [R * 0.06, R * 0.56, R * 0.56, 'dark'], [R * 0.2, R * 0.34, R * 0.34, 'dark'], [R * 0.42, R * 0.34, R * 0.34, 'dark'], [R * 0.42, 0.02, 0.02, 'dark']], { seg: 24, both: false });
    for (const a of [0, 2.094, 4.189]) k.rod([Math.sin(a) * R * 0.62, Math.cos(a) * R * 0.62, -R * 0.14], [Math.sin(a) * R * 0.08, Math.cos(a) * R * 0.08, -R * 0.66], R * 0.05, { seg: 6, paint: 'dark' });
    k.drum([0, 0], [[-R * 0.86, 0.02, 0.02, lit ? 'vein' : 'glass'], [-R * 0.86, R * 0.1, R * 0.1, 'dark'], [-R * 0.8, R * 0.17, R * 0.17, 'dark'], [-R * 0.56, R * 0.17, R * 0.17, 'dark'], [-R * 0.5, 0.02, 0.02, 'dark']], { seg: 12, both: false });
  });
}

/** A, the flat-top: one broad deck, the great hatch at its head and eight behind it in pairs, the drones hung nose ahead under its eaves, the dish high on a stout pier before the engine house. */
function compactA(k, { open = false } = {}) {
  const deck = k.hull([[-10, 1.1, 0.2, 0.3, 0, 0.5], [-9.2, 2.0, 0.42, 0.55, 0, 0.6], [-6.4, 3.15, 0.45, 0.65, 0, 0.6], [5.4, 3.3, 0.45, 0.65, 0, 0.6], [6.2, 3.0, 0.45, 0.6, 0, 0.6]], { section: 'block', ends: ['dark', 'dark'] });
  armour(k, deck, [-9.0, -7.9], 1, [0.06, 0.94], { rise: 0.05, gap: 0.12, paint: 'patch' });
  for (const [z0, z1] of [[-6.2, -2.4], [-2.2, 1.6], [1.8, 5.3]]) k.plate(deck, [z0, z1], [1.1, 2.9], { rise: 0.08, paint: 'patch', both: true });
  k.plate(deck, [-7.7, -7.25], [-0.95, 0.95], { rise: 0.06, paint: 'accent' });
  const body = k.hull([[-9.0, 0.7, 0.3, 0.5, 0, -0.1], [-7.4, 1.35, 0.35, 1.2, 0, -0.1], [-5.4, 1.5, 0.4, 1.8, 0, -0.1], [6.4, 1.6, 0.4, 1.9, 0, -0.1]], { section: 'block' });
  armour(k, body, [-7.2, 6.0], 5, [2.95, 3.9], { rise: 0.08, gap: 0.14, paint: (i) => (i % 2 ? 'patch' : 'body') });
  greatHatch(k, [0, 1.04, -5.55], 2.5, open);
  for (const z of [-3.35, -1.75, -0.15, 1.45]) for (const s of SIDES) hatch(k, [s * 0.86, 1.04, z], 1.42, s, open);
  // The racks: a rib either side of each berth, a head rail with a clamp, the drone hung in it.
  const berths = [-3.9, -1.65, 0.6, 2.85];
  pair(k, [0.44, 0.3, 9.4], [2.4, -0.14, -0.55], 'dark');
  for (const z of [-5.0, -2.78, -0.53, 1.72, 3.98]) k.hull([[z - 0.13, 0.8, 0.5, 1.0, 2.2, -0.4], [z + 0.13, 0.8, 0.5, 1.0, 2.2, -0.4]], { section: [[0, 1], [1, 1], [1, 0.2], [0, -1]], paint: 'patch', both: true });
  berths.forEach((z, i) => {
    pair(k, [0.34, 0.5, 0.56], [2.4, -0.42, z], 'accent', { cut: 0.05 });
    if (open && i === 0) return;
    for (const s of SIDES) drone(k, [s * 2.4, -0.86, z]);
  });
  if (open) for (const s of SIDES) drone(k, [s * 6.0, -1.6, -8.2]);
  const house = k.hull([[5.3, 2.7, 1.1, 2.0, 0, 0.1], [6.0, 3.1, 1.35, 2.2, 0, 0.1], [8.3, 2.8, 1.2, 2.0, 0, 0.1], [8.9, 2.4, 0.95, 1.7, 0, 0.1]], { section: 'block', ends: ['dark', 'dark'] });
  armour(k, house, [6.1, 8.2], 2, [1.1, 2.9], { rise: 0.1, gap: 0.14, paint: (i) => (i ? 'patch' : 'body') });
  k.plate(house, [8.3, 8.6], [1.05, 2.95], { rise: 0.1, paint: 'accent', both: true });
  windows(k, house, 6.3, 8.0, 0.97, { tall: 0.05, gap: 0.3, on: 0.5, salt: 5, off: 0.04 });
  box(k, [4.2, 2.4, 0.6], [0, -0.33, 9.0], 'dark', { cut: 0.12 });
  for (const y of [0.45, -1.1]) k.bell([1.35, y, 10.0], 0.82, 0.68, { still: true, both: true, ring: 'square' });
  // The pier, and the bridge at its foot.
  k.hull([[3.8, 0.7, 1.0, 0.6, 0, 1.6], [4.8, 0.95, 2.7, 0.6, 0, 1.6], [5.9, 0.95, 2.5, 0.6, 0, 1.6], [7.0, 0.7, 0.5, 0.6, 0, 1.6]], { section: 'block', paint: 'patch' });
  dish(k, [0, 4.35, 4.1], 2.65, 0.16, open);
  bridge(k, [0, 1.35, 7.4], 1.15, 0.95, 1.7);
}

/** B, the fork: a broad blunt deck ahead, the great hatch in the middle of it with four either side, and two hulls running back from it; the dish stands in the gap between them, the drones look out of cells down their flanks as they do on the Swarm's own ship. */
function compactB(k, { open = false } = {}) {
  const deck = k.hull([[-10, 1.7, 0.35, 0.6, 0, 0.2], [-9.2, 2.7, 0.7, 1.15, 0, 0.2], [-7.2, 3.35, 0.8, 1.5, 0, 0.2], [-0.4, 3.45, 0.8, 1.6, 0, 0.2], [0.8, 2.9, 0.5, 1.2, 0, 0.2]], { section: 'block', ends: ['dark', 'dark'] });
  armour(k, deck, [-9.1, -7.6], 1, [0.06, 0.94], { rise: 0.05, paint: 'patch' });
  armour(k, deck, [-9.1, -0.5], 4, [1.1, 2.9], { rise: 0.1, gap: 0.14, paint: (i) => (i % 2 ? 'body' : 'patch') });
  k.plate(deck, [-7.4, -7.0], [-2.9, 2.9], { rise: 0.12, paint: 'accent' });
  greatHatch(k, [0, 1.0, -3.8], 2.5, open);
  for (const z of [-5.95, -4.55, -3.15, -1.75]) for (const s of SIDES) hatch(k, [s * 2.24, 1.0, z], 1.28, s, open);
  // The two hulls.
  const boom = k.hull([[-0.9, 0.8, 0.9, 1.2, 2.7, 0], [0.8, 0.95, 1.05, 1.4, 2.95, 0], [7.4, 0.95, 1.05, 1.4, 2.95, 0], [8.7, 0.8, 0.85, 1.15, 2.95, 0]], { section: 'block', both: true, ends: ['dark', 'dark'] });
  armour(k, boom, [0.9, 7.3], 4, [-0.9, 0.9], { rise: 0.08, gap: 0.14, paint: (i) => (i % 2 ? 'patch' : 'body') });
  k.plate(boom, [7.6, 7.95], [-2.9, 2.9], { rise: 0.1, paint: 'accent', both: true });
  // The cells: a rail along their heads and feet, a six-sided collar to each, the drone's gun out of it.
  const cells = [1.55, 3.35, 5.15, 6.95];
  for (const y of [0.98, -1.18]) pair(k, [0.5, 0.26, 7.5], [4.0, y, 4.2], 'patch', { cut: 0.06 });
  for (const z of [0.6, 2.45, 4.25, 6.05, 7.85]) pair(k, [0.5, 1.9, 0.22], [4.0, -0.1, z], 'patch', { cut: 0.04 });
  for (const s of SIDES) cells.forEach((z, i) => {
    k.turned(([a, b, c]) => [s * (4.12 + c), b - 0.1, z - s * a], () => k.drum([0, 0], [[-0.3, 0.96, 0.96, 'dark'], [0.1, 0.96, 0.96, 'dark'], [0.1, 0.84, 0.84, 'soot'], [-0.24, 0.84, 0.84, 'soot'], [-0.24, 0.02, 0.02, 'soot']], { seg: 6, both: false }));
    if (!(open && i === 0)) drone(k, [s * 4.36, -0.1, z], s);
  });
  if (open) for (const s of SIDES) drone(k, [s * 7.6, 0.1, -1.2]);
  // The dish between them, on a bridge of steel from hull to hull.
  box(k, [4.6, 0.7, 1.3], [0, 0.1, 5.2], 'patch', { cut: 0.12 });
  box(k, [4.6, 0.6, 1.0], [0, -0.3, 7.3], 'patch', { cut: 0.12 });
  k.hull([[4.4, 0.7, 2.0, 0.4, 0, 0.6], [5.6, 0.95, 2.5, 0.4, 0, 0.6], [6.6, 0.7, 1.0, 0.4, 0, 0.6]], { section: 'block' });
  dish(k, [0, 2.9, 4.2], 2.85, 0.12, open);
  bridge(k, [2.95, 1.0, 6.3], 0.72, 1.0, 1.8);
  pair(k, [1.4, 1.8, 0.9], [2.95, -0.15, 8.95], 'dark', { cut: 0.1 });
  for (const y of [0.42, -0.72]) k.bell([2.95, y, 9.9], 0.66, 0.52, { still: true, both: true, ring: 'square' });
}

const stood = (name, draw, paints, unit = UNIT) => ({ name, draw, paints, unit, origin: true });
const FOUR = [['hegemony A', hegemonyA, HEGEMONY], ['hegemony B', hegemonyB, HEGEMONY], ['compact A', compactA, COMPACT], ['compact B', compactB, COMPACT]];
/** The four as they fly: what `modelcheck --from` reads. */
export const MODELS = FOUR.map(([name, draw, paints]) => stood(name, (k) => draw(k), paints));
/** The four ready to fire (two drones are out, joined to nothing, as meant), and the two rail guns alone, as long as each other. */
export const SHOWN = [
  ...FOUR.map(([name, draw, paints]) => stood(`${name}, open`, (k) => draw(k, { open: true }), paints)),
  stood('new rail gun', (k) => railGun(k, { y: 0, tip: -7.3, end: 7.3, lit: true }), HEGEMONY),
  stood('ironmaw rail gun', ironmawRails, HEGEMONY, UNIT * (14.6 / 7.2)),
];
