// What a navy's capital puts out round itself, drawn (docs/superpowers/specs/2026-12-23-capital-tab-design.md, §4): shield
// plates, gun platforms and decoys, each `draw(k)` put into a kit (kit.js) at UNIT world units to one of the kit's. A plate's
// face is to +X, its length along Z; a platform's deck is up +Y; a decoy flies along -Z, burning behind.
import { UNIT } from '../cruiserplan.js';
import { brick, twinGun } from './cruisers.js';

const TAU = Math.PI * 2;
/** A plate's half height and half length, and a platform's radius (world units). */
export const PLATE = Object.freeze({ high: 48, long: 80 });
export const PLATFORM = 34;
/** A platform's two twin guns, over its deck and under it. */
export const PLATFORM_GUNS = Object.freeze([1, -1].map((y) => Object.freeze({ name: y > 0 ? 'gun' : 'gun-under', pos: [0, y * 9, 0], up: [0, y, 0], size: 9.5 })));

const H = PLATE.high / UNIT, L = PLATE.long / UNIT, R = PLATFORM / UNIT;

/** The Compact's shield plate: five long ivory leaves bowed like a piece of its ship's own rings, azure down the middle, on two ribs with a drive pod between them. */
function ringPlate(k) {
  const bow = 10.5, step = 0.196, at = (a, out = 0) => [(bow + out) * Math.cos(a) - bow, (bow + out) * Math.sin(a)];
  for (let i = -2; i <= 2; i++) {
    const a = i * step, [x, y] = at(a), long = 2 * L - (Math.abs(i) === 2 ? 3.4 : Math.abs(i) * 0.7);
    k.box([0.62, bow * step + 0.06, long], [x, y, 0], { paint: 'body', both: false, cut: 0.22, rot: [0, 0, a] });
    k.detail(() => { // a second skin of plates over each leaf
      const n = 5, w = (long - 0.9) / n;
      for (let j = 0; j < n; j++) { const [px, py] = at(a, 0.34); k.box([0.16, bow * step - 0.42, w - 0.16], [px, py, -long / 2 + 0.45 + (j + 0.5) * w], { paint: (i + j) % 4 === 1 ? 'patch' : 'body', both: false, cut: 0.06, rot: [0, 0, a] }); }
    });
    if (i === 0) for (const s of [-1, 1]) k.box([0.2, 0.34, long - 1.2], [0.42, s * 0.5, 0], { paint: 'accent', both: false, cut: 0.05 });
    if (Math.abs(i) === 2) k.box([0.72, 0.3, long + 0.1], [...at(a + Math.sign(i) * step * 0.44, 0), 0], { paint: 'accent', both: false, cut: 0.08, rot: [0, 0, a] });
  }
  for (const z of [-0.55 * L, 0.55 * L]) for (let i = -2; i < 2; i++) k.rod([...at(i * step, -0.75), z], [...at((i + 1) * step, -0.75), z], 0.24, { seg: 6, paint: 'metal' });
  for (const z of [-0.55 * L, 0.55 * L]) for (const s of [-1, 1]) k.rod([-1.9, s * 0.5, z * 0.35], [...at(s * step * 1.5, -0.6), z], 0.16, { seg: 6, paint: 'dark' });
  k.box([1.3, 1.7, 5.4], [-2.0, 0, 0], { paint: 'body', both: false, nose: [0.7, 0.7], tail: [0.7, 0.7], cut: 0.3 });
  k.box([1.36, 0.4, 3.6], [-2.0, 0, 0], { paint: 'accent', both: false, cut: 0.05 });
  for (const s of [-1, 1]) { // a small drive at each corner, and one lamp at each end of its middle
    k.bell([-0.9, s * 3.4, 0.62 * L + 1.3], 0.5, 0.5, { seg: 12, both: false });
    k.rod([-0.9, s * 3.4, 0.62 * L - 0.9], [-0.9, s * 3.4, 0.62 * L + 0.7], 0.46, { seg: 10, paint: 'patch' });
    k.box([0.1, 0.16, 1.3], [0.46, 0, s * (L - 1.4)], { paint: 'lamp', both: false, cut: 0 });
  }
}

/** The Hegemony's: a graphite slab with its corners struck off, blocks of armour bolted over it, two orange chevrons across them, on a truss. */
function slabPlate(k) {
  const face = (outline, x, thick, o) => k.sheet(outline.map(([y, z]) => [-y, z]), x, thick, { ...o, both: false, rot: [0, 0, Math.PI / 2], pivot: [0, 0, 0] });
  const eight = (h, l, c) => [[-h + c, -l], [h - c, -l], [h, -l + c], [h, l - c], [h - c, l], [-h + c, l], [-h, l - c], [-h, -l + c]];
  // Rotated a quarter about Z, a sheet's height is along -X: its face is laid at the height -x.
  const lay = (outline, x, thick, o) => face(outline, -x, thick, o);
  lay(eight(H, L, 1.9), 0, 0.8, { paint: 'body', edge: 'dark', cut: 0.2 });
  for (const z of [-1, 0, 1]) for (const s of [-1, 1]) {
    const w = L * 0.3, mid = z * L * 0.62, h0 = 0.3, h1 = H - 0.55, lean = Math.abs(z) * 1.2;
    const q = [[s * h0, mid - w], [s * h1, mid - w + (z < 0 ? lean : 0)], [s * h1, mid + w - (z > 0 ? lean : 0)], [s * h0, mid + w]];
    lay(q, 0.62, 0.62, { paint: z ? 'body' : 'patch', edge: 'dark', cut: 0.18 });
    k.detail(() => { for (const y of [0.3, 0.8]) for (const e of [-0.78, 0.78]) brick(k, [0.18, 0.26, 0.26], [0.95, s * h1 * y, mid + e * w * (y > 0.5 ? 0.7 : 1)], 'metal'); });
  }
  for (const s of [-1, 1]) for (const dz of [0, 1.35]) { // two chevrons, pointing out to its ends
    for (const v of [-1, 1]) lay([[v * 0.1, s * (1.0 + dz)], [v * (H - 0.8), s * (0.1 + dz)], [v * (H - 0.8), s * (0.75 + dz)], [v * 0.1, s * (1.65 + dz)]], 1.08, 0.24, { paint: 'accent', cut: 0.04 });
  }
  for (const y of [-2.4, 2.4]) k.box([0.8, 0.7, 2 * L - 2.6], [-0.85, y, 0], { paint: 'dark', both: false, cut: 0.15 });
  for (const z of [-0.6 * L, 0, 0.6 * L]) k.box([0.7, 5.8, 0.8], [-1.25, 0, z], { paint: 'metal', both: false, cut: 0.12 });
  k.box([1.7, 2.6, 5.0], [-2.1, 0, 0], { paint: 'body', both: false, nose: [0.75, 0.7], tail: [0.75, 0.7], cut: 0.25 });
  k.box([1.76, 0.5, 3.2], [-2.1, 0, 0], { paint: 'accent', both: false, cut: 0.05 });
  for (const s of [-1, 1]) {
    k.box([1.1, 1.1, 1.9], [-1.0, s * 3.3, 0.7 * L], { paint: 'patch', both: false, cut: 0.15 });
    k.bell([-1.0, s * 3.3, 0.7 * L + 1.6], 0.5, 0.5, { ring: 'square', both: false });
    k.box([0.1, 0.8, 0.2], [0.98, s * 2.4, 0], { paint: 'lamp', both: false, cut: 0 });
  }
}

/** The Compact's gun platform: a ring of its ship's own kind, small, three spokes in to a hub with a twin gun on top and one under it. */
function ringPlatform(k) {
  k.drum([0, 0], [[-0.52, R - 0.95, R - 0.95, 'body'], [-0.52, R - 0.1, R - 0.1, 'body'], [-0.2, R, R, 'accent'], [0.2, R, R, 'body'], [0.52, R - 0.1, R - 0.1, 'body'], [0.52, R - 0.95, R - 0.95, 'patch'], [-0.52, R - 0.95, R - 0.95, 'patch']], { stand: [0, 0], seg: 36, both: false });
  for (let i = 0; i < 3; i++) {
    const a = TAU * (i / 3) + 0.5, out = (r, y = 0) => [Math.cos(a) * r, y, Math.sin(a) * r];
    k.rod(out(1.0), out(R - 0.6), 0.34, { seg: 8, paint: 'body' });
    k.rod(out(1.3), out(R - 1.1), 0.4, { seg: 8, paint: 'patch' });
    k.box([0.5, 1.5, 0.9], out(R - 0.02), { paint: 'patch', both: false, cut: 0.12, rot: [0, -a, 0] });
    k.box([0.12, 0.2, 0.44], out(R + 0.27), { paint: 'lamp', both: false, cut: 0, rot: [0, -a, 0] });
  }
  k.drum([0, 0], [[-0.86, 0.9, 0.9, 'body'], [-0.6, 1.45, 1.45, 'body'], [-0.16, 1.6, 1.6, 'accent'], [0.16, 1.6, 1.6, 'body'], [0.6, 1.45, 1.45, 'body'], [0.86, 0.9, 0.9, 'body'], [0.86, 0.01, 0.01, 'body']], { stand: [0, 0], seg: 20, both: false });
  PLATFORM_GUNS.forEach((m, i) => twinGun(k, m, i));
}

/** The Hegemony's: a squat eight-sided block stepped like its ship, orange round its deck, a prong of armour out to each side, a square twin gun on top and one under it. */
function blockPlatform(k) {
  const tier = (y0, y1, r0, r1, paint) => k.drum([0, 0], [[y0, r0, r0, paint], [y1, r1, r1, paint], [y1, 0.01, 0.01, paint]], { stand: [0, 0], seg: 8, both: false });
  k.drum([0, 0], [[-0.62, 0.01, 0.01, 'dark'], [-0.62, 2.2, 2.2, 'body'], [-0.3, 2.62, 2.62, 'body'], [0.24, 2.62, 2.62, 'accent'], [0.4, 2.55, 2.55, 'body'], [0.52, 2.3, 2.3, 'patch'], [0.52, 0.01, 0.01, 'patch']], { stand: [0, 0], seg: 8, both: false });
  tier(0.5, 0.86, 1.8, 1.6, 'body');
  k.drum([0, 0], [[-0.86, 0.01, 0.01, 'dark'], [-0.86, 1.6, 1.6, 'body'], [-0.6, 1.8, 1.8, 'body']], { stand: [0, 0], seg: 8, both: false });
  for (const s of [-1, 1]) {
    k.box([1.5, 0.95, 5.2], [s * 2.75, -0.05, 0], { paint: 'body', both: false, nose: [0.55, 0.6], tail: [0.8, 0.8], cut: 0.2 });
    k.box([0.5, 0.3, 3.6], [s * 3.0, 0.5, -0.1], { paint: 'patch', both: false, cut: 0.08 });
    k.box([1.56, 1.0, 0.34], [s * 2.75, -0.05, -1.3], { paint: 'accent', both: false, cut: 0.05 });
    k.box([0.1, 0.16, 0.7], [s * 3.52, 0.0, 0.5], { paint: 'lamp', both: false, cut: 0 });
    k.bell([s * 2.75, -0.05, 3.1], 0.42, 0.42, { ring: 'square', both: false });
  }
  PLATFORM_GUNS.forEach((m, i) => twinGun(k, m, i, { square: true }));
}

/** A decoy: a finned canister of its side's paint, all fire behind. */
function decoy(k, round) {
  if (round) k.drum([0, 0], [[-1.0, 0.02, 0.02, 'accent'], [-0.7, 0.24, 0.24, 'accent'], [-0.4, 0.32, 0.32, 'body'], [0.0, 0.32, 0.32, 'accent'], [0.5, 0.32, 0.32, 'body'], [0.7, 0.26, 0.26, 'dark']], { seg: 14, both: false });
  else k.box([0.62, 0.62, 1.7], [0, 0, -0.15], { paint: 'body', both: false, nose: [0.55, 0.55], cut: 0.14 });
  if (!round) k.box([0.68, 0.68, 0.3], [0, 0, -0.1], { paint: 'accent', both: false, cut: 0.1 });
  for (let i = 0; i < 4; i++) k.box([0.07, 0.55, 0.6], [Math.cos(TAU * (i / 4 + 0.125)) * 0.5, Math.sin(TAU * (i / 4 + 0.125)) * 0.5, 0.42], { paint: 'accent', both: false, cut: 0.02, nose: [1, 0.5], rot: [0, 0, TAU * (i / 4 + 0.125) - TAU / 4] });
  k.bell([0, 0, 0.95], 0.3, 0.3, { ring: round ? 'round' : 'square', seg: 12, both: false });
}

/** Every drawing by navy and kind. */
export const DRAW_GUARD = {
  compact: { plate: ringPlate, platform: ringPlatform, decoy: (k) => decoy(k, true) },
  hegemony: { plate: slabPlate, platform: blockPlatform, decoy: (k) => decoy(k, false) },
};
