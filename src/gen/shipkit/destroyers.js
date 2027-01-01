// The two navies' destroyers (docs/superpowers/specs/2026-12-31-destroyers-design.md; the owner's pick is the third round's drawing, docs/mockups/destroyers).
// The Hegemony's is one long gun, its blunt muzzle in two blocks that slide apart; the Compact's a missile ship under a fan of radar that folds along its back.
// Warships' designs (render/warship.js), drawn 20 long, nose -z, up +y, and stood UNIT times as large. What works or breaks is a fitting:
//   Hegemony: `gun` (open: the muzzle apart; heat: the rails, breech first), `plate-r1` to `-l3`, `engine-r`, `engine-l`, `missile` and `charge` (open: on its way out; spent: gone).
//   Compact: `dish` (open: the fan stands up; heat: its bars and its eye), `hatch-1` to `-4` (a pair each) and `great` (open: the lids, then the heads; spent), `rack-r`, `rack-l` (three drones each; heat: the drones' own lamps, lit at rest), `cells-r`, `cells-l` (heat: the lamp over each cell, bow first; gone with its rack), `engine-r`, `engine-l`.
import { armour, face, torn } from '../warships/fittings.js';
import { DRONE_GUN, DRONE_POD } from '../warships/swarm.js';

export const UNIT = 5;
const SIDES = [1, -1], END = ['r', 'l'];
const HEGEMONY = Object.freeze({ body: 0x6d747d, accent: 0xf07818, patch: 0x51575f, dark: 0x26292e, metal: 0x80868d, soot: 0x07080a, glass: 0x0a1118, fire: 0xff8a2c, lamp: 0xff9a2a, vein: 0xffc070, mark: 0x5a2414 });
const COMPACT = Object.freeze({ body: 0xe2dbc8, accent: 0x2d7fd6, patch: 0xb9b3a1, dark: 0x343a44, metal: 0x8b929b, soot: 0x07080a, glass: 0x0a1118, fire: 0x9fd8ff, lamp: 0x58c8ff, vein: 0xdcecff, iron: 0xa9b1bb, keen: 0x858e9a });
/** What the drones in the Compact's racks wear (render/deckdroneview.js): the Swarm's shape in its ship's own paints. */
export const DECK_PAINTS = Object.freeze({ ...COMPACT, body: COMPACT.iron, patch: COMPACT.keen });

/** A box: a stout one with its corners cut (forty triangles), a thin one, or one with `cut` 0, with six flat faces (twelve). */
function box(k, size, at, paint, { both = false, cut = Math.min(...size) < 0.5 ? 0 : undefined, ...o } = {}) {
  if ((cut === 0 || !k.fine) && !Object.keys(o).length) return brick(k, size, at, paint, both);
  return k.box(size, at, { paint, both, cut, ...(cut === 0 ? { section: SQUARE } : {}), ...o });
}
const SQUARE = [[0, 1], [1, 1], [1, -1], [0, -1]];
function brick(k, [w, h, l], [x, y, z], paint, both, ends = [paint, paint]) {
  const ring = (q) => [[-1, 1], [1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [x + (a * w) / 2, y + (b * h) / 2, q]);
  k.drape([ring(z - l / 2), ring(z + l / 2)], { paint, both, ends });
}
/** A strip laid on a face, its [x, z] corners `at` and its top at `y`, its open underside let into the face. */
const strip = (k, at, y, paint = 'accent') => { const ring = (q) => [...at, at[0]].map(([x, z]) => [x, q, z]); k.drape([ring(y - 0.11), ring(y)], { paint, ends: [null, paint] }); };
const pair = (k, size, at, paint, o = {}) => box(k, size, at, paint, { both: true, ...o });
/** `draw` stood on end at [x, y, z]: what is drawn towards +z points up. */
const upright = (k, [x, y, z], draw) => k.turned(([a, b, c]) => [x + a, y + c, z - b], draw);
/** `draw` on the right side (`s` 1) or as its mirror image on the left (-1); nothing in it is drawn on both sides. */
const sided = (k, s, draw) => (s > 0 ? draw() : k.mirrored(draw));
/** `draw` leaned forward: what stands `up` above `y0` goes `a` times that ahead. */
const lean = (k, a, y0, draw) => k.turned(([x, y, z]) => [x, y, z - a * (y - y0)], draw);
/** `draw` turned `a` about the upright through `at` (what lies aft goes to the right for a > 0) and stood there. */
const swung = (k, at, a, draw) => { const [c, s] = [Math.cos(a), Math.sin(a)]; k.turned(([x, y, z]) => [at[0] + x * c + z * s, at[1] + y, at[2] - x * s + z * c], draw); };
/** What is torn off short on the near drawing; from afar the black hole says it. */
const split = (k, f, o) => k.detail(() => torn(k, f, o));
/** A hull of the square section, its ends dark. */
const slab = (k, rows, o = {}) => k.hull(rows, { section: 'block', ends: ['dark', 'dark'], ...o });
/** One storey of a tower, from `y0` to `y1` and `z0` to `z1`, `w` across its half, its front raked back by `rake` and its corners cut. */
function storey(k, x, [y0, y1], [z0, z1], w, { rake = 0.3, paint = 'body', cut = 0.24 } = {}) {
  const m = (y0 + y1) / 2, h = (y1 - y0) / 2, at = (q) => { const c = cut * 0.9; return [[x - w + c, z0 + q], [x + w - c, z0 + q], [x + w, z0 + q + c], [x + w, z1 - c], [x + w - c, z1], [x - w + c, z1], [x - w, z1 - c], [x - w, z0 + q + c]]; };
  const ring = (y, q) => { const r = at(q).map(([a, b]) => [a, y, b]); return [...r, r[0]]; };
  k.drape([ring(m - h, 0), ring(m + h, rake)], { paint, ends: [paint, paint] });
}
/** A band of lit panes round a storey's front and both its sides, `y` up, the front's `n` panes at `z`, the sides' from there aft. */
function panes(k, x, y, z, w, n, back, tall = 0.17) {
  if (!k.fine) { // from afar one band
    box(k, [w * 1.62, tall * 0.8, 0.06], [x, y, z], 'vein');
    for (const s of SIDES) box(k, [0.06, tall * 0.75, back * 0.4], [x + s * w, y, z + 0.32 + back * 0.2], 'vein');
    return;
  }
  const step = (w * 1.62) / n;
  for (let i = 0; i < n; i++) box(k, [step * 0.72, tall, 0.06], [x + (i - (n - 1) / 2) * step, y, z], 'vein', { cut: 0 });
  for (const s of SIDES) for (let i = 0; i < back; i++) box(k, [0.06, tall, 0.26], [x + s * w, y, z + 0.52 + i * 0.4], 'vein', { cut: 0 });
}

/** What glows once `name` is at work, a box seen from the side `way`: dull red at rest, the burnt face over it drawn in behind the lamp as it opens. */
function ember(k, rig, name, delay, size, at, way) {
  rig.act(name, { when: 'always', delay }, () => box(k, size, at, 'lamp', { cut: 0 })); // the hull's own: it stays when the fitting is shot off
  const n = way.findIndex(Boolean), u = (n + 1) % 3, v = (n + 2) % 3, half = size.map((q) => q / 2 + 0.01);
  const corner = (a, b) => { const p = [...at]; p[n] += way[n] * (half[n] + 0.02); p[u] += way[n] * a * half[u]; p[v] += b * half[v]; return p; };
  rig.act(name, { when: 'always', how: 'slide', delay, way: way.map((q) => q * -0.07) }, () => k.drape([[corner(-1, -1), corner(1, -1)], [corner(-1, 1), corner(1, 1)]], { paint: 'mark' }));
}
/** A seismic charge: a banded ball, a pale eye in its end, always lit. */
function charge(k, [x, y, z], r = 0.62) {
  const ring = (t, p, by = 1) => [z + Math.sin(t) * r, Math.cos(t) * r * by, Math.cos(t) * r * by, p];
  k.drum([x, y], [ring(-1.5, 'metal'), ring(-1.1, 'metal'), ring(-0.7, 'metal'), ring(-0.32, 'dark'), ring(-0.3, 'accent', 1.1), ring(0.3, 'accent', 1.1), ring(0.32, 'metal'), ring(0.7, 'metal'), ring(1.1, 'metal'), ring(1.5, 'metal')], { seg: 14, both: false });
  k.drum([x, y], [[z + r * 0.86, 0.24, 0.24, 'dark'], [z + r * 1.08, 0.24, 0.24, 'dark'], [z + r * 1.08, 0.15, 0.15, 'vein'], [z + r * 1.06, 0.01, 0.01, 'vein']], { seg: 10, both: false });
}
/** The Hegemony's one missile that opens into six, as it lies in its cradle and as it flies (render/greatmissile.js), in the world's units: its radius, its length, and its rounds from the nose aft, each how far along, how wide of its radius, and its paint from there on. Its shell is in six as far as `shell`. */
export const GREAT_BODY = Object.freeze({ r: 5.1, long: 40, shell: 0.74, rounds: [[0, 0.02, 'metal'], [0, 0.34, 'metal'], [0.09, 0.74, 'accent'], [0.2, 0.97, 'body'], [0.27, 1, 'body'], [0.74, 1, 'dark'], [0.745, 1.05, 'dark'], [0.8, 1.05, 'body'], [0.805, 0.98, 'body'], [0.95, 0.86, 'soot'], [1, 0.7, 'soot'], [1, 0.02, 'soot']] });
/** That missile, its six petals parted by dark seams. */
function fatMissile(k, [x, y, z]) {
  const r = GREAT_BODY.r / UNIT, long = GREAT_BODY.long / UNIT;
  k.drum([x, y], GREAT_BODY.rounds.map(([t, w, paint]) => [z + (t - 0.5) * long, r * w, r * w, paint]), { seg: 16, both: false });
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * Math.PI * 2;
    box(k, [0.09, 0.09, long * 0.52], [x + Math.sin(a) * r * 0.985, y + Math.cos(a) * r * 0.985, z + long * 0.005], 'soot', { cut: 0, rot: [0, 0, -a] });
  }
}

// ---------- the Hegemony's ----------

const AXIS = 1.5, TIP = -10.2, REAR = 2.4; // the gun: how high it lies, its rails' tips and their after end
const APART = 0.99; // how far each block of the muzzle slides
const PLATES = [1.5, 3.05, 4.6]; // where the blast plates stand down either flank, bow to stern
const FALL = 0.42; // how steeply the chute falls aft

/** The gun's two rails in their yokes, open on top, the bed between them lit from the breech forward. */
function barrel(k, rig, yokes) {
  const long = REAR - TIP, mid = (TIP + REAR) / 2, runs = 5, run = (long - 0.4) / runs;
  for (const s of SIDES) {
    box(k, [0.54, 1.3, long], [s * 0.62, AXIS, mid], 'patch', { cut: 0.12 });
    box(k, [0.16, 0.34, long - 4.2], [s * 0.94, AXIS + 0.1, mid + 1.9], 'metal', { cut: 0 });
  }
  box(k, [0.8, 0.2, long - 0.2], [0, AXIS - 0.5, mid], 'soot', { cut: 0 });
  for (let i = 0; i < runs; i++) {
    const z = REAR - 0.2 - run * (i + 0.5);
    for (const s of SIDES) ember(k, rig, 'gun', i / runs, [0.06, 0.8, run - 0.06], [s * 0.34, AXIS + 0.06, z], [-s, 0, 0]);
    ember(k, rig, 'gun', i / runs, [0.34, 0.12, run - 0.06], [0, AXIS - 0.36, z], [0, 1, 0]);
  }
  for (const z of yokes) {
    box(k, [2.6, 0.44, 0.66], [0, AXIS - 0.78, z], 'body', { cut: 0.1 });
    for (const s of SIDES) { box(k, [0.4, 1.7, 0.66], [s * 1.12, AXIS - 0.02, z], 'body', { cut: 0.1 }); box(k, [0.44, 0.16, 0.42], [s * 1.12, AXIS + 0.86, z], 'accent', { cut: 0 }); }
  }
}

/** One block of the muzzle, the right one, shut: ribs of burnt steel on its inner face, its armour in three breaks, the middle one a vent. */
function jaw(k) {
  const x = 0.87, y = AXIS, back = TIP + 3.3;
  const j = slab(k, [[TIP - 0.75, 0.66, 0.98, 1.04, x, y], [TIP - 0.45, 0.82, 1.16, 1.24, x, y], [TIP + 2.5, 0.84, 1.24, 1.32, x, y], [TIP + 2.6, 0.74, 1.08, 1.16, x, y], [back, 0.7, 1.0, 1.08, x, y]], { paint: (z, s) => (s < -1 && s > -3 ? 'soot' : z > TIP + 2.5 ? 'dark' : 'patch') });
  k.plate(j, [TIP - 0.42, TIP - 0.06], [-0.9, 3.9], { rise: 0.1, paint: 'accent' });
  box(k, [0.94, 1.5, 0.16], [x, y - 0.03, TIP - 0.78], 'body', { cut: 0.06 });
  for (const [a, b] of [[0.04, 0.9], [1.62, 2.44]]) { k.plate(j, [TIP + a, TIP + b], [1.06, 2.94], { rise: 0.12 }); k.plate(j, [TIP + a, TIP + b], [-0.86, 0.94], { rise: 0.1 }); }
  k.detail(() => { for (let i = 0; i < 3; i++) k.plate(j, [TIP + 1.0 + i * 0.2, TIP + 1.1 + i * 0.2], [1.14, 1.86], { rise: 0.06, paint: 'soot' }); });
  for (const z of [0.2, 1.0, 1.8]) box(k, [0.12, 1.7, 0.34], [x - 0.8, y, TIP + z], 'mark', { cut: 0 });
  // The bars it rides out on, inside the cradle's while it is shut.
  for (const z of [1.0, 2.6]) box(k, [1.14, 0.3, 0.4], [0.62, y - 0.84, TIP + z], 'metal', { cut: 0 });
  box(k, [1.14, 0.2, 0.44], [0.62, y + 0.84, TIP + 2.6], 'metal', { cut: 0 });
}

/** The muzzle: two square blocks that shut to one blunt hammer over the rails' tips and slide straight apart to fire, on two bars across a cradle under the rails and one over them. Shot off, the rails' ends stand bare and split. */
function muzzle(k, rig) {
  const y = AXIS, back = TIP + 3.3;
  slab(k, [[TIP + 0.3, 0.7, 0.16, 0.12, 0, y - 0.82], [TIP + 0.7, 0.84, 0.18, 0.3, 0, y - 0.82], [back + 0.5, 0.84, 0.18, 0.3, 0, y - 0.82]], { paint: 'patch' });
  for (const z of [1.0, 2.6]) box(k, [2.4, 0.44, 0.56], [0, y - 0.84, TIP + z], 'metal', { cut: 0.07 });
  box(k, [2.4, 0.3, 0.6], [0, y + 0.84, TIP + 2.6], 'metal', { cut: 0.07 });
  for (const s of SIDES) rig.act('gun', { how: 'slide', way: [s * APART, 0, 0] }, () => sided(k, s, () => jaw(k)));
  rig.act('gun', { when: 'gone' }, () => {
    for (const s of SIDES) split(k, face([s * 0.9, y, TIP + 1.5], [0, 0, -s], [0, 1, 0]), { L: 3, H: 1.2, D: 0.1, salt: 4 + s });
    for (const s of SIDES) box(k, [0.5, 0.5, 1.1], [s * 0.86, y - 0.3 * s, TIP - 0.2], 'soot', { cut: 0, rot: [0.2 * s, s * 0.4, 0] });
  });
  // The square frame behind the blocks, fixed to the gun, that they slide against.
  pair(k, [0.5, 2.3, 0.62], [1.14, y - 0.06, back + 0.42], 'body', { cut: 0.12 });
  box(k, [2.78, 0.42, 0.62], [0, y - 1.02, back + 0.42], 'body', { cut: 0.1 });
  pair(k, [0.54, 0.18, 0.4], [1.14, y + 1.12, back + 0.42], 'accent', { cut: 0 });
}

/** The breech: a heavy sleeve over the gun's after end, slots in it open on the heat. */
function breech(k, rig, z0, z1, w) {
  const h = slab(k, [[z0, w * 0.8, 0.95, 1.1, 0, AXIS], [z0 + 0.7, w, 1.25, 1.2, 0, AXIS], [z1 - 0.8, w, 1.25, 1.2, 0, AXIS], [z1, w * 0.72, 0.7, 1.1, 0, AXIS]], { paint: 'patch' });
  k.plate(h, [z0 + 0.72, z0 + 1.06], [-2.6, 2.6], { rise: 0.12, paint: 'accent' });
  armour(k, h, [z0 + 1.1, z1 - 0.85], 2, [0.84, 1.9], { rise: 0.09, gap: 0.12, paint: 'body' });
  for (let i = 0; i < 4; i++) {
    const z = z0 + 1.55 + i * 0.8;
    box(k, [w * 1.2, 0.24, 0.58], [0, AXIS + 1.22, z], 'body', { cut: 0.05 });
    box(k, [w * 1.0, 0.1, 0.3], [0, AXIS + 1.32, z], 'soot', { cut: 0 });
    ember(k, rig, 'gun', 0, [w * 0.86, 0.08, 0.16], [0, AXIS + 1.34, z], [0, 1, 0]);
  }
}

/**
 * Blast plates, three a side, lapped and raked like a tank's scales: each a slab of steel with an orange edge, held off the hull (its
 * side at `from`) by two arms, its after edge out over the next one's front. One blown off leaves its arms, split, and scorched hull.
 */
function scales(k, rig, { x, y, high, long, rake, from }) {
  const cut = (i) => [[i, i], [i, long - i], [high * 0.62, long - i - rake * 0.62], [high - i, long - i * 1.4 - rake - 0.35], [high - i, i - rake], [high * 0.3, i * 0.9 - rake * 0.3]].map(([h, d]) => [h - high / 2, d - (long - rake) / 2]);
  for (const s of SIDES) PLATES.forEach((z, i) => sided(k, s, () => {
    const name = `plate-${END[s > 0 ? 0 : 1]}${i + 1}`;
    for (const q of SIDES) {
      const my = y + q * high * 0.2, mz = z - q * rake * 0.2;
      box(k, [x - from + 0.5, 0.42, 0.5], [(x + from) / 2 - 0.2, my, mz], 'metal', { cut: 0 });
      box(k, [0.2, 0.8, 0.86], [from + 0.12, my, mz], 'dark', { cut: 0 });
      rig.act(name, { when: 'gone' }, () => k.detail(() => { box(k, [0.5, 0.2, 0.3], [x + 0.22, my + 0.1, mz - 0.1], 'soot', { cut: 0, rot: [0, q * 0.5, 0.5] }); box(k, [0.4, 0.14, 0.2], [x + 0.2, my - 0.14, mz + 0.14], 'patch', { cut: 0, rot: [0, -0.4, -0.6 * q] }); }));
    }
    rig.act(name, {}, () => swung(k, [x, y, z], 0.24, () => {
      const one = (o, t, paint, bevel) => k.fin(cut(o), t, [0, 0, 0], 0, { paint, cut: bevel, both: false });
      one(0, 0.34, 'accent', 0.1);
      one(0.2, 0.5, 'body', 0.08);
      k.detail(() => { for (const q of SIDES) box(k, [0.66, 0.42, 0.42], [0, q * high * 0.2, -q * rake * 0.2], 'patch', { cut: 0 }); });
    }));
  }));
}

/** The slanted chute: a roofed run falling aft between the engines, the next charge in its mouth behind two orange stops with a lamp on each, another above it in the dark that rolls down as that one goes. */
function chute(k, rig) {
  const z0 = 5.2, down = (d) => [0, -FALL * d, d];
  k.turned(([x, y, z]) => [x, y - FALL * (z - z0), z], () => {
    box(k, [1.9, 0.3, 5.2], [0, 0.55, 7.7], 'dark', { cut: 0.05 });
    for (const s of SIDES) { slab(k, [[5.0, 0.16, 1.0, 0.6, s * 0.95, 1.2], [8.7, 0.16, 1.0, 0.6, s * 0.95, 1.2], [10.3, 0.16, 0.1, 0.6, s * 0.95, 1.2]], { paint: 'patch' }); box(k, [0.24, 0.14, 1.7], [s * 0.95, 1.85, 9.5], 'accent', { cut: 0.03, rot: [0.54, 0, 0] }); }
    const roof = slab(k, [[4.9, 0.9, 0.1, 0.3, 0, 2.15], [5.4, 1.12, 0.24, 0.2, 0, 2.15], [8.4, 1.12, 0.24, 0.2, 0, 2.15]], { paint: 'patch' });
    armour(k, roof, [5.5, 8.0], 2, [0.06, 0.94], { rise: 0.08, gap: 0.14, paint: 'body' });
    box(k, [2.26, 0.5, 0.34], [0, 2.2, 8.3], 'accent', { cut: 0.06 });
    rig.act('charge', { how: 'round', way: down(3) }, () => charge(k, [0, 1.42, 9.25], 0.74));
    rig.act('charge', { how: 'slide', delay: 1, way: down(1.65) }, () => charge(k, [0, 1.42, 7.6], 0.74));
    for (const s of SIDES) {
      box(k, [0.34, 0.5, 0.3], [s * 0.72, 0.85, 10.0], 'accent', { cut: 0.05 });
      rig.act('charge', {}, () => box(k, [0.24, 0.3, 0.08], [s * 0.72, 0.87, 10.17], 'lamp', { cut: 0 }));
    }
  });
}

/** The bridge, low and broad on the right engine block: one sloped house, a slit of lit panes under a heavy brow, and set into its roof the gun's director, a squat hood with one slot. */
function island(k, x, y, z) {
  storey(k, x, [y - 0.2, y + 0.72], [z - 1.3, z + 1.4], 1.24, { rake: 0.62, paint: 'patch', cut: 0.34 });
  for (const s of SIDES) box(k, [0.16, 0.5, 1.3], [x + s * 1.2, y + 0.26, z + 0.5], 'body', { cut: 0.05 });
  storey(k, x, [y + 0.7, y + 1.06], [z - 0.72, z + 1.18], 1.04, { rake: 0, paint: 'glass' });
  panes(k, x, y + 0.89, z - 0.73, 1.05, 6, 3);
  storey(k, x, [y + 1.04, y + 1.4], [z - 1.02, z + 1.34], 1.22, { rake: 0.3, cut: 0.34 });
  storey(k, x, [y + 1.38, y + 1.74], [z - 0.1, z + 1.1], 0.66, { rake: 0.24, paint: 'patch' });
  box(k, [0.8, 0.1, 0.1], [x, y + 1.55, z], 'soot', { cut: 0 });
  box(k, [1.7, 0.1, 0.22], [x, y + 1.42, z - 0.46], 'accent', { cut: 0 });
}

/** The gun's radiator on the left engine block: five thick fins in a tray, hot between. */
function radiator(k, rig, x, y, z) {
  storey(k, x, [y - 0.2, y + 0.26], [z - 1.25, z + 1.3], 1.16, { rake: 0.2, paint: 'patch' });
  for (let i = 0; i < 5; i++) box(k, [1.8, 0.74, 0.2], [x, y + 0.52, z - 0.8 + i * 0.42], i % 2 ? 'body' : 'metal', { cut: 0 });
  ember(k, rig, 'gun', 0, [1.5, 0.3, 1.8], [x, y + 0.4, z + 0.04], [0, 1, 0]);
  for (const s of SIDES) box(k, [0.22, 0.66, 2.1], [x + s * 0.98, y + 0.44, z + 0.04], 'body', { cut: 0.06 });
}

/** What a ship's engine at [x, y, z] leaves when it is out, `w` by `h` its half: a black hole, its shell's edge split outward. */
function burnt(k, [x, y, z], w, h, salt) {
  k.drum([x, y], [[z - 0.5, w, h, 'dark'], [z, w * 0.96, h * 0.96, 'dark'], [z, w * 0.8, h * 0.8, 'soot'], [z - 0.4, w * 0.7, h * 0.7, 'soot'], [z - 0.4, 0.02, 0.02, 'soot']], { ring: 'square', both: false });
  split(k, face([x, y, z - 0.35], [1, 0, 0], [0, 1, 0]), { L: w * 1.7, H: h * 1.7, D: 0.3, salt });
}

/** The Hegemony's: the gun laid high along its back, bare for a third of the ship ahead of it, its blunt muzzle in two blocks; two armoured shoulders lean ahead over it; the one missile lies in a cradle under the barrel; three blast plates cover either side of the waist; the charges come down a chute between the engines. */
/** Where each breaks as it dies, along it: the Hegemony's behind the shoulders, where its waist begins, the Compact's between its dish and its missiles; and what shows there then: burnt decks, `[w, h], [x, y]` each, either side of the break. */
const CUT = { hegemony: 1.15, compact: 0.24 }, DECKS = { hegemony: [[[3.1, 1.9], [0, -0.45]]], compact: [[[5.4, 2.0], [0, -0.3]], [[2.0, 2.2], [4, -0.15]], [[2.0, 2.2], [-4, -0.15]]] };
const broken = (k, side) => { for (const s of SIDES) for (const [[w, h], [x, y]] of DECKS[side]) box(k, [w, h, 0.06], [x, y, CUT[side] + s * 0.06], 'soot', { cut: 0 }); };
function* hegemony(k, rig) {
  rig.act('break', { when: 'gone' }, () => broken(k, 'hegemony'));
  barrel(k, rig, [-3.9, -0.2]);
  breech(k, rig, 0.9, 6.4, 1.6);
  yield;
  muzzle(k, rig);
  yield;
  slab(k, [[-7.0, 0.7, 0.25, 0.4, 0, 0.35], [-5.6, 1.35, 0.4, 0.7, 0, 0.35], [-1, 1.55, 0.5, 1.4, 0, 0.35], [5.8, 1.75, 0.6, 1.6, 0, 0.35]], { paint: 'patch' });
  // The shoulders, their tops ahead of their feet: a glacis, an orange edge, three breaks of armour on the flank and the top.
  lean(k, 0.5, 0, () => {
    const h = slab(k, [[-4.2, 0.62, 1.7, 1.1, 2.0, 0.3], [-3.0, 1.02, 2.5, 1.6, 2.4, 0.3], [-0.2, 1.14, 2.6, 1.75, 2.52, 0.3], [1.0, 0.8, 1.9, 1.4, 2.25, 0.3]], { both: true, paint: 'patch' });
    pair(k, [0.84, 1.9, 0.16], [2.0, 0.6, -4.22], 'patch', { cut: 0.06 });
    k.plate(h, [-4.05, -3.2], [1.12, 2.88], { rise: 0.08, paint: 'body', both: true });
    k.plate(h, [-3.12, -2.8], [-1.0, 2.94], { rise: 0.17, paint: 'accent', both: true });
    for (const [a, b] of [[1.08, 1.52], [1.6, 2.92]]) armour(k, h, [-2.74, -0.24], 2, [a, b], { rise: 0.13, gap: 0.14, paint: 'body' });
    armour(k, h, [-2.74, -0.24], 2, [-0.8, 0.94], { rise: 0.1, gap: 0.14, paint: 'body' });
    k.plate(h, [-0.18, 0.08], [-1.0, 2.94], { rise: 0.15, paint: 'accent', both: true });
  });
  yield;
  // The one missile, half sunk in the belly: a rail along either side with lamps in it, three frames of the hull round it, a hollow over it.
  rig.act('missile', { how: 'round', way: [0, -2.6, -1.2] }, () => fatMissile(k, [0, -1.1, -3.7]));
  slab(k, [[-6.6, 0.16, 0.2, 0.2, 1.24, -1.5], [-6.0, 0.24, 0.3, 0.3, 1.28, -1.5], [0.6, 0.24, 0.3, 0.3, 1.28, -1.5]], { both: true, paint: 'body' });
  for (const z of [-4.5, -2.0]) rig.act('missile', {}, () => pair(k, [0.06, 0.12, 1.1], [1.53, -1.5, z], 'lamp', { cut: 0 }));
  for (const z of [-5.6, -3.4, -0.6]) { pair(k, [0.42, 2.0, 0.7], [1.36, -1.05, z], 'body', { cut: 0.1 }); box(k, [2.7, 0.28, 0.7], [0, -2.14, z], 'accent', { cut: 0.08 }); }
  // The waist, its pipes and frames bare behind the plates.
  for (const z of [1.2, 2.8, 4.4]) pair(k, [0.6, 1.7, 0.44], [1.75, 0.1, z], 'dark');
  for (const yy of [-0.35, 0.45]) k.rod([2.0, yy, -0.4], [2.0, yy, 6.0], 0.17, { seg: 8, paint: 'metal', both: true, ends: false });
  scales(k, rig, { x: 3.05, y: 0.25, high: 3.4, long: 2.5, rake: 1.1, from: 1.95 });
  yield;
  // The stern, parted by the chute: a block a side, and in it, under a cowl of its own armour, two flat engines.
  const stern = slab(k, [[5.6, 1.05, 1.4, 1.3, 2.2, 0.1], [6.3, 1.4, 1.85, 1.7, 2.5, 0.1], [8.8, 1.4, 1.85, 1.7, 2.5, 0.1], [9.1, 1.2, 1.55, 1.45, 2.5, 0.1]], { both: true, paint: 'patch' });
  k.plate(stern, [5.72, 6.24], [1.1, 2.9], { rise: 0.08, paint: 'body', both: true });
  for (const [a, b] of [[1.08, 1.46], [1.54, 2.92]]) armour(k, stern, [6.34, 8.3], 2, [a, b], { rise: 0.12, gap: 0.12, paint: 'body' });
  k.plate(stern, [8.4, 8.74], [-0.95, 2.95], { rise: 0.15, paint: 'accent', both: true });
  k.move([2.5, 0.03, 9.3], () => ({}), () => {
    k.drum([2.5, 0.03], [[8.9, 1.22, 1.5, 'body'], [9.9, 1.22, 1.5, 'body'], [10.15, 1.12, 1.4, 'dark'], [10.15, 0.98, 1.26, 'soot'], [9.3, 0.98, 1.26, 'soot'], [9.3, 0.02, 0.02, 'soot']], { ring: 'square', both: true });
    pair(k, [2.1, 0.16, 0.9], [2.5, 0.03, 9.7], 'dark', { cut: 0 });
    for (const yy of [0.62, -0.56]) k.detail(() => k.bell([2.5, yy, 10.1], 0.9, 0.52, { still: true, both: true, ring: 'square' }));
  }, { name: 'engine' });
  for (const s of SIDES) rig.act(`engine-${END[s > 0 ? 0 : 1]}`, { when: 'gone' }, () => sided(k, s, () => burnt(k, [2.5, 0.03, 9.45], 1.22, 1.5, 20)));
  box(k, [3.0, 1.4, 4.0], [0, -0.95, 6.9], 'patch', { cut: 0.2 });
  chute(k, rig);
  yield;
  island(k, 2.5, 2.0, 7.3);
  radiator(k, rig, -2.5, 2.0, 7.3);
}

// ---------- the Compact's ----------

const DECK = 0.96, PAIRS = [[0.66, 3.35], [1.94, 3.35], [0.66, 4.7], [1.94, 4.7]], GREAT = { y: 0.94, z: 1.45, w: 2.3 }; // the missile deck: its eight hatches, a pair each, and the great one ahead of them
const BERTHS = [0.3, 2.35, 4.4], WIDE = 1.108, RACK_Y = -0.15, RACK_X = 4.96, LEAN = 0.0633; // the racked drones, bow to stern; how wide a cell is inside (corner to corner, so that two share a wall); how far out a rack stands at its middle, and how far it turns with the hull's side, which draws in to the stern (radians)

/**
 * The drone of its racks, nose -z, in DECK_DRONE_UNITs: the Swarm's (gen/warships/swarm.js drawDrone), plainer, for six of them
 * and the hull are held to the hull's triangles. Its gun and its four arms are tagged as the Swarm's are, to break up alike.
 * From afar (`k.fine` false): its block, its barrel and lit slit, its engines on a cross.
 */
export function drawDeckDrone(k) {
  const { x, y, z, r } = DRONE_POD, block = (size, at, paint, ends) => brick(k, size, at, paint, false, ends);
  if (!k.fine) {
    block([1.3, 1.2, 2.2], [0, 0, 0.1], 'body');
    block([0.5, 0.5, 2.2], [0, 0, -2.1], 'dark', ['dark', null]);
    block([0.74, 0.2, 0.86], [0, 0, -1.4], 'lamp', [null, null]);
    for (const b of SIDES) for (const t of [-0.2, 0.2]) k.drape([[[-x, -b * y - t, 0.9], [x, b * y - t, 0.9]], [[-x, -b * y + t, -0.3], [x, b * y + t, -0.3]]], { paint: 'metal' }); // a girder's two faces
    for (const a of SIDES) for (const b of SIDES) block([0.8, 0.72, 2], [a * x, b * y, 0.18], 'body');
    return;
  }
  k.tag(1, () => {
    k.drum([0, 0], [[-1.96, 0.18, 0.18, 'dark'], [-1.86, 0.34, 0.34, 'dark'], [-0.8, 0.38, 0.38, 'dark']], { seg: 6, both: false });
    for (const a of SIDES) block([0.1, 0.17, 0.86], [a * 0.33, 0, -1.36], 'lamp');
    block([0.17, 0.1, 0.86], [0, 0.35, -1.36], 'lamp');
    k.drum([0, 0], [[-DRONE_GUN, 0.02, 0.02, 'lamp'], [-DRONE_GUN, 0.2, 0.2, 'metal'], [-DRONE_GUN + 0.06, 0.32, 0.32, 'metal'], [-2.68, 0.3, 0.3, 'metal'], [-2.62, 0.16, 0.16, 'metal'], [-1.9, 0.18, 0.18, 'metal']], { seg: 6, both: false });
  });
  k.hull([[-1.05, 0.34, 0.34, 0.34], [-0.62, 0.6, 0.56, 0.6], [0.72, 0.66, 0.6, 0.64], [1.3, 0.4, 0.36, 0.38]], { section: 'block', cuts: [0.3], paint: (at) => (at > 0.3 ? 'patch' : 'body'), ends: ['dark', 'soot'] });
  SIDES.flatMap((b) => SIDES.map((a) => [a, b])).forEach(([a, b]) => k.tag(2 + (a > 0 ? 0 : 2) + (b > 0 ? 0 : 1), () => {
    k.rod([a * 0.4, b * 0.36, 0.1], [a * x * 0.93, b * y * 0.92, 0.2], 0.18, { seg: 4, paint: 'metal', ends: false });
    k.drum([a * x, b * y], [[-0.84, 0.04, 0.04, 'soot'], [-0.8, 0.28, 0.28, 'body'], [-0.42, 0.42, 0.42, 'body'], [z, r + 0.06, r + 0.06, 'patch'], [z - 0.16, 0.03, 0.03, 'fire', 1]], { ring: 'square', both: false });
  }));
}

/** Six-sided cells down each flank as on the Swarm's own ship, a drone in each (drawn by themselves: render/deckdroneview.js), in a rack let on to the hull; a lamp over each cell. Shot up, its cells are gone and its back plate bare and torn. */
function* racks(k, rig) {
  const long = BERTHS.at(-1) - BERTHS[0] + 2.56, mid = (BERTHS[0] + BERTHS.at(-1)) / 2, turn = -LEAN;
  for (const s of SIDES) {
    if (s !== SIDES[0]) yield; // a side a slice
    sided(k, s, () => {
      const name = `rack-${END[s > 0 ? 0 : 1]}`;
      swung(k, [RACK_X, RACK_Y, mid], turn, () => {
        box(k, [0.18, 0.56, 0.4], [0.72, -0.86, 0.3 - long / 2], 'patch');
        box(k, [1.2, 0.24, long], [0.29, -1.16, 0], 'patch', { cut: 0.07 });
        box(k, [0.16, 2.18, long - 0.2], [0, 0, 0], 'dark', { cut: 0 });
        rig.act(name, {}, () => { box(k, [0.18, 0.56, 0.4], [0.72, 0.86, long / 2 - 0.3], 'patch'); box(k, [1.2, 0.24, long], [0.29, 1.16, 0], 'patch', { cut: 0.07 }); box(k, [0.1, 0.12, long - 0.5], [0.88, 1.16, 0], 'accent', { cut: 0 }); });
        rig.act(name, { when: 'gone' }, () => split(k, face([-0.02, 0, 0], [0, 0, -1], [0, 1, 0]), { L: long - 0.4, H: 2.08, D: 0.2, salt: 31 }));
      });
      BERTHS.forEach((z, i) => {
        const c = Math.cos(turn), sn = Math.sin(turn), d = z - mid, at = [RACK_X + d * sn, RACK_Y, mid + d * c];
        const stand = (draw) => swung(k, at, turn, draw);
        rig.act(name, {}, () => stand(() => k.turned(([a, b, e]) => [e, b, -a], () => k.drum([0, 0], [[-0.1, WIDE + 0.075, 1.06, 'iron'], [0.84, WIDE + 0.075, 1.06, 'iron'], [0.84, WIDE, 0.95, 'soot'], [0.09, WIDE, 0.95, 'soot'], [0.09, 0.02, 0.02, 'soot']], { seg: 6, both: false }))));
        rig.act(`cells-${END[s > 0 ? 0 : 1]}`, { delay: i / 2 }, () => stand(() => box(k, [0.05, 0.1, 0.5], [0.9, 1.01, 0], 'lamp', { cut: 0 })));
      });
    });
  }
}

/** A missile's head stood on end at [x, y, z], `w` across its half: a collar, a band, its point. */
const head = (k, [x, y, z], w, rows, seg) => upright(k, [x, y, z], () => k.drum([0, 0], rows.map(([a, r, p]) => [a, r * w, r * w, p]), { seg, both: false }));

/** A launch hatch of the deck at [x, y, z], `w` across, hinged on side `s`: a coaming, a lid, and under it a missile's head that comes up once it is open. */
function hatch(k, rig, name, [x, y, z], w, s) {
  const t = 0.16, h = 0.22;
  if (!k.fine) box(k, [w, h, w], [x, y + h / 2, z], 'patch', { cut: 0 });
  else for (const q of SIDES) { box(k, [t, h, w], [x + q * (w - t) * 0.5, y + h / 2, z], 'patch', { cut: 0 }); box(k, [w - t * 2, h, t], [x, y + h / 2, z + q * (w - t) * 0.5], 'patch', { cut: 0 }); }
  box(k, [w - t * 2, 0.1, w - t * 2], [x, y + 0.05, z], 'soot', { cut: 0 });
  rig.act(name, {}, () => k.detail(() => { for (const q of SIDES) box(k, [0.06, 0.08, w - t * 2.4], [x + q * (w / 2 - t - 0.04), y + 0.13, z], 'lamp', { cut: 0 }); }));
  rig.act(name, { how: 'round', delay: s > 0 ? 0.25 : 0.75, way: [0, 0.7, 0] }, () => k.detail(() => head(k, [x, y - 0.7, z], 1, [[0.05, 0.34, 'metal'], [0.3, 0.34, 'accent'], [0.38, 0.32, 'body'], [0.62, 0.2, 'dark'], [0.72, 0.02, 'dark']], 8)));
  rig.act(name, { how: 'turn', hinge: [x + s * (w / 2 - 0.05), y + h, z], axis: [0, 0, -s], turn: LIFT }, () => { box(k, [w - 0.1, 0.12, w - 0.1], [x, y + h + 0.05, z], 'body'); box(k, [w * 0.62, 0.05, 0.16], [x, y + h + 0.13, z], 'accent', { cut: 0 }); });
}

/** The great missile's hatch, `w` across: two thick leaves in a blue coaming with dogs along their seam, blue lamps round the well under them; they part and its steel point stands up out of it. */
function great(k, rig, [x, y, z], w) {
  const t = 0.26, h = 0.32, up = (a, b, p) => [a * w, b, p];
  for (const q of SIDES) { box(k, [t, h, w], [x + q * (w - t) / 2, y + h / 2, z], 'accent'); box(k, [w - t * 2, h, t], [x, y + h / 2, z + q * (w - t) / 2], 'accent'); }
  box(k, [w - t * 2, 0.06, w - t * 2], [x, y + 0.02, z], 'soot', { cut: 0 });
  rig.act('great', {}, () => { for (const q of SIDES) { box(k, [w - t * 2.4, 0.05, 0.08], [x, y + 0.045, z + q * (w / 2 - t - 0.05)], 'lamp', { cut: 0 }); box(k, [0.08, 0.05, w - t * 2.8], [x + q * (w / 2 - t - 0.05), y + 0.045, z], 'lamp', { cut: 0 }); } });
  rig.act('great', { how: 'round', delay: 0.5, way: [0, 1.9, 0] }, () => head(k, [x, y - 1.9, z], w * 0.31, [up(0.03, 1, 'metal'), up(0.24, 1, 'accent'), up(0.32, 1, 'metal'), up(0.44, 0.94, 'dark'), up(0.45, 0.82, 'dark'), up(0.62, 0.6, 'dark'), up(0.76, 0.3, 'dark'), up(0.8, 0.02, 'dark')], 16));
  for (const q of SIDES) box(k, [0.2, 0.16, w * 0.6], [x + q * (w / 2 - 0.22), y + h + 0.06, z], 'body');
  for (const q of SIDES) rig.act('great', { how: 'turn', hinge: [x + q * (w / 2 - 0.27), y + h + 0.06, z], axis: [0, 0, -q], turn: LIFT }, () => {
    box(k, [w / 2 - 0.3, 0.3, w - 0.56], [x + q * (w / 4 - 0.11), y + 0.22, z], 'body', { cut: 0.07 });
    for (const d of SIDES) box(k, [0.34, 0.1, 0.18], [x + q * 0.2, y + 0.4, z + d * 0.5], 'iron', { cut: 0 });
  });
}
const LIFT = 1.78; // how far a lid swings (radians): past upright, clear of what comes up

// ---------- the Compact's fan of radar ----------

const FAN = { at: [0, 1.15, -4.2], long: 4.1, foot: 0.4, head: 0.87, stand: 1.3, step: 0.62, hub: 1.25 }; // its hub; a face's length and its half widths; how far each stands up at work (radians), the angle between two, and how far out they are hinged
const SHELL = { a: 0.5, lap: 0.85, front: 2.2, rear: 3.13, under: 0.13 }; // folded: the angle between two faces, how much of each its neighbour leaves bare, how high the middle one's foot and head lie, and how far each lies under the next

const add = (a, b, f = 1) => a.map((v, i) => v + b[i] * f), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => a.map((v) => v / Math.hypot(...a));
/** A frame a piece of the fan is drawn in: where its foot is, and which way go x (across it), y (out of its face) and d (along it). */
const frame = (o, x, d) => ({ o, x, y: cross(d, x), d });
/** Piece `i` of the fan at work, -2 to 2 across the crown (a leaf's at a half), `sink` under the faces. */
function atWork(i, sink) {
  const [sp, cp, sa, ca] = [Math.sin(i * FAN.step), Math.cos(i * FAN.step), Math.sin(FAN.stand), Math.cos(FAN.stand)], out = FAN.hub - sink * ca;
  return frame([FAN.at[0] + sp * out, FAN.at[1] + cp * out, FAN.at[2] + sink * sa], [cp, -sp, 0], [sp * sa, cp * sa, ca]);
}
/** Piece `i` folded: the faces edge to edge, a low faceted shell along the back; a leaf lies under the edge of two of them. */
function folded(i, sink) {
  const s = Math.sign(i), n = Math.abs(i), lean = n * SHELL.a;
  // From the middle face's own middle, half a face at a time.
  const ring = (w, top) => { let [x, y] = [0, top]; for (let j = 0; j < n * 2; j++) { const a = Math.floor((j + 1) / 2) * SHELL.a; x += (w / 2) * Math.cos(a); y -= (w / 2) * Math.sin(a); } return [s * x, y]; };
  const foot = ring(FAN.foot * 2 * SHELL.lap, SHELL.front), tip = ring(FAN.head * 2 * SHELL.lap, SHELL.rear), z = FAN.at[2];
  const d = unit([tip[0] - foot[0], tip[1] - foot[1], FAN.long]), x0 = [Math.cos(lean), -s * Math.sin(lean), 0], f = frame([...foot, z], unit(add(x0, d, -dot(x0, d))), d);
  return { ...f, o: add(f.o, f.y, -sink - Math.floor(n) * SHELL.under) };
}
/** The one turn that takes a frame `from` to where `to` is: about which axis, how far, and round which point. `from` is moved along the axis by what a turn alone cannot do. */
function oneTurn(from, to) {
  const col = (f) => [f.x, f.y, f.d], [A, B] = [col(from), col(to)], R = [0, 1, 2].map((r) => [0, 1, 2].map((c) => A.reduce((t, a, j) => t + B[j][r] * a[c], 0)));
  const turn = Math.acos((R[0][0] + R[1][1] + R[2][2] - 1) / 2), axis = unit([R[2][1] - R[1][2], R[0][2] - R[2][0], R[1][0] - R[0][1]]);
  const off = add(to.o, R.map((r) => dot(r, from.o)), -1), o = add(from.o, axis, dot(axis, off)), t = add(to.o, R.map((r) => dot(r, o)), -1);
  return { from: { ...from, o }, axis, turn, hinge: add(t, cross(axis, t), 1 / Math.tan(turn / 2)).map((v) => v / 2) };
}

/**
 * The fan: five flat radar faces, a leaf between each two. Folded they lie aft along the back, a low faceted shell over the drum that
 * holds their works; at work each stands up in one turn and they make a crown, faces ahead or wherever it is turned (`yaw`), the bars across them and the
 * eye in the hub lit. Shot off, the works are left and a torn stump.
 */
function* fan(k, rig) {
  const { long: L, foot: w0, head: w1, at } = FAN, z = (d) => at[2] + d, FLAT = 0.75, row = (d, r, p) => [z(d), r, r * FLAT, p];
  let mast;
  rig.act('dish', {}, () => k.move(at, ({ fittings: { dish } }) => ({ turn: [0, dish.yaw * dish.open, 0] }), (part) => {
    mast = part;
    k.drum([at[0], at[1]], [row(-0.75, 0.02, 'glass'), row(-0.75, 0.33, 'glass'), row(-0.75, 0.35, 'accent'), row(-0.75, 0.62, 'accent'), row(-0.45, 1.0, 'accent'), row(-0.3, 1.34, 'body'), row(0.35, 1.34, 'body'), row(0.6, 0.9, 'dark'), row(0.6, 0.02, 'dark')], { seg: 20, both: false });
    k.drum([at[0], at[1]], [row(-0.74, 0.25, 'lamp'), row(-0.8, 0.25, 'lamp'), row(-0.8, 0.36, 'lamp'), row(-0.74, 0.36, 'lamp')], { seg: 12, both: false });
  }, { far: true }));
  // What the shell lies over: the works, banded, a door in the after end.
  k.drum([at[0], at[1]], [row(0.3, 0.62, 'patch'), row(1.3, 1.0, 'dark'), row(1.5, 1.0, 'dark'), row(1.5, 1.08, 'patch'), row(2.5, 1.45, 'dark'), row(2.7, 1.45, 'dark'), row(2.7, 1.54, 'patch'), row(3.45, 1.8, 'body'), row(3.7, 1.8, 'body'), row(3.85, 1.6, 'dark'), row(3.85, 0.02, 'dark')], { seg: 16, both: false });
  yield;
  /** `draw` on piece `i`, in its own frame: x across it, y out of its face, z along it from its foot. */
  const piece = (i, sink, draw) => {
    const { from: f, axis, turn, hinge } = oneTurn(folded(i, sink), atWork(i, sink));
    const stand = (body) => k.turned(([x, y, d]) => f.o.map((o, n) => o + f.x[n] * x + f.y[n] * y + f.d[n] * d), body);
    const act = (o, body) => rig.act('dish', { how: 'turn', hinge, axis, turn, ...o }, () => k.ride(mast, false, () => stand(body)));
    draw(act);
  };
  const half = (d, m) => (w0 + ((w1 - w0) * d) / L) - m, trap = (a, b, m) => [[-half(a, m), a], [half(a, m), a], [half(b, m), b], [-half(b, m), b]];
  for (let i = -2; i <= 2; i++) piece(i, 0, (act) => act({}, () => {
    k.sheet([[-w0, -0.2], [w0, -0.2], [w1, L - 0.2], [w1 * 0.86, L], [-w1 * 0.86, L], [-w1, L - 0.2]], 0, 0.34, { paint: 'body', cut: 0.08, both: false });
    for (const [a, b] of [[0.4, 1.45], [1.6, 2.65], [2.8, 3.75]]) strip(k, trap(a, b, 0.16), 0.23);
    for (const d of [1.525, 2.725]) box(k, [half(d, 0.2) * 2, 0.06, 0.09], [0, 0.18, d], 'lamp', { cut: 0 });
    k.detail(() => box(k, [0.3, 0.2, L * 0.8], [0, -0.24, L * 0.44], 'patch', { cut: 0 }));
    box(k, [w0 * 2.0, 0.5, 0.5], [0, -0.05, -0.1], 'dark', { cut: 0 });
  }));
  yield;
  for (let i = -1.5; i <= 1.5; i++) piece(i, 0.42, (act) => act({}, () => {
    k.sheet([[-0.3, -0.2], [0.3, -0.2], [1.1, L - 0.12], [-1.1, L - 0.12]], 0, 0.2, { paint: 'patch', cut: 0.05, both: false });
    for (const [a, b] of [[1.0, 2.2], [2.4, 3.75]]) k.sheet([[-0.2 - a * 0.13, a], [0.2 + a * 0.13, a], [0.2 + b * 0.13, b], [-0.2 - b * 0.13, b]], 0.1, 0.1, { paint: 'accent', cut: 0, both: false });
  }));
  rig.act('dish', { when: 'gone' }, () => {
    k.drum([at[0], at[1]], [row(-0.45, 0.02, 'soot'), row(-0.45, 0.8, 'soot'), row(-0.3, 1.2, 'dark'), row(0.35, 1.2, 'dark'), row(0.35, 0.02, 'dark')], { seg: 9, both: false });
    split(k, face([0, at[1] + 0.7, at[2] + 0.1], [1, 0, 0], [0, 0, -1]), { L: 2.2, H: 1.0, D: 0.4, salt: 11 });
    for (const [a, b, l] of [[-0.9, 0.5, 1.7], [0.2, 0.2, 2.3], [1.0, 0.7, 1.4]]) k.rod([a * 0.8, at[1] + 0.6, at[2] + 0.1], [a * 1.5, at[1] + 1.2 + b, at[2] + l], 0.12, { r1: 0.07, seg: 5, paint: 'metal' });
  });
}

/** One of its engines: the Swarm's command ship's, an armoured square shell stepped down to its collar, `w` by `h` its half, its mouth at `z`. */
function engine(k, x, y, z, w, h) {
  const r = (d, t, p) => [z + d, w * t, h * t, p];
  k.drum([x, y], [r(-3.0, 0.8, 'patch'), r(-2.75, 1, 'body'), r(-1.75, 1, 'accent'), r(-1.45, 1, 'body'), r(-1.0, 0.96, 'patch'), r(-0.6, 0.86, 'dark'), r(-0.5, 0.78, 'dark'), r(-0.5, 0.02, 'dark')], { ring: 'square', both: true });
  k.detail(() => k.bell([x, y, z], w * 0.74, h * 0.74, { still: true, both: true, ring: 'square' }));
}

/** The Compact's bridge, stepped and swept back: two deckhouses, the bridge deck with its wings and its band of panes, and behind it one broad raked stack. */
function castle(k, z) {
  storey(k, 0, [0.8, 1.9], [z - 1.7, z + 1.6], 2.0, { rake: 0.5, paint: 'patch' });
  storey(k, 0, [1.9, 2.9], [z - 1.0, z + 1.4], 1.5, { rake: 0.4 });
  for (const s of SIDES) for (let i = 0; i < 3; i++) box(k, [0.05, 0.16, 0.34], [s * 2.0, 1.45, z - 0.5 + i * 0.6], 'vein', { cut: 0 });
  // The bridge deck and its wings.
  storey(k, 0, [2.86, 3.2], [z - 1.15, z + 1.2], 1.8, { rake: 0 });
  pair(k, [0.9, 0.3, 1.1], [2.05, 3.03, z - 0.1], 'body', { cut: 0.08 });
  pair(k, [0.12, 0.3, 1.1], [2.44, 3.2, z - 0.1], 'patch', { cut: 0 });
  storey(k, 0, [3.2, 3.62], [z - 0.95, z + 1.0], 1.5, { rake: 0.1, paint: 'glass' });
  panes(k, 0, 3.42, z - 0.92, 1.51, 7, 3, 0.2);
  storey(k, 0, [3.6, 3.86], [z - 1.2, z + 1.15], 1.7, { rake: 0.14 });
  box(k, [2.6, 0.1, 0.34], [0, 3.88, z - 0.78], 'accent', { cut: 0.02 });
  // The stack.
  const t = [[3.7, -0.1, 1.3, 0.5], [4.9, 0.55, 1.45, 0.34]].map(([y, a, b, w]) => { const r = [[-w * 0.6, a], [w * 0.6, a], [w, a + 0.25], [w, b], [-w, b], [-w, a + 0.25]].map(([x, d]) => [x, y, z + d]); return [...r, r[0]]; });
  k.drape(t, { paint: 'patch', ends: ['patch', 'dark'] });
  box(k, [0.7, 0.14, 0.06], [0, 4.4, z + 0.32], 'accent', { cut: 0, rot: [-0.5, 0, 0] });
}

/** The Compact's: a deep body between two side hulls that run forward as the halves of one broad, blunt bow, a slip between them for its drones; the fan radar at the slip's head, folded along the deck; the missiles behind it, then the bridge. */
function* compact(k, rig) {
  rig.act('break', { when: 'gone' }, () => broken(k, 'compact'));
  const deck = slab(k, [[-5.6, 1.5, 0.3, 0.9, 0, 0], [-4.6, 2.0, 0.85, 1.3, 0, 0], [0.2, 2.9, 0.9, 1.45, 0, 0], [5.8, 3.0, 0.95, 1.6, 0, 0], [8.4, 2.3, 0.9, 1.3, 0, 0]], { paint: 'patch' });
  armour(k, deck, [-0.1, 6.0], 3, [0.02, 0.96], { rise: 0.06, gap: 0.1, paint: 'body' });
  // The side hulls: square and as broad as they are deep at the bow, out to the racks, in again to the engines.
  const side = k.hull([[-9.4, 1.42, 0.78, 0.86, 2.42, -0.3], [-9.05, 1.6, 1.0, 1.12, 2.5, -0.28], [-5.6, 1.6, 1.15, 1.5, 2.76, -0.12], [-1, 1.2, 1.32, 1.62, 4.0, 0], [4, 1.1, 1.32, 1.58, 3.8, 0.1], [7.6, 1.0, 1.2, 1.35, 3.2, 0.1]], { section: 'block', smooth: true, both: true, steps: 3, paint: 'patch', ends: ['dark', 'dark'] });
  k.plate(side, [-9.0, -8.6], [-3.9, 3.9], { rise: 0.1, paint: 'accent', both: true });
  armour(k, side, [-8.52, -0.3], 4, [1.04, 1.9], { rise: 0.1, gap: 0.12, paint: 'body' });
  armour(k, side, [-8.52, -0.3], 4, [2.0, 2.96], { rise: 0.1, gap: 0.12, paint: (i) => (i === 1 ? 'patch' : 'body') });
  armour(k, side, [-8.52, 6.9], 6, [-0.88, 0.9], { rise: 0.08, gap: 0.12, paint: (i) => (i === 4 ? 'patch' : 'body') });
  k.plate(side, [-8.2, -2.9], [1.9, 2.12], { rise: 0.16, paint: 'accent', both: true });
  pair(k, [2.1, 1.06, 0.16], [2.42, -0.34, -9.42], 'body', { cut: 0.05 });
  yield;
  // The shallow slip between the bow's halves: a floor that runs down and out to the same face as they, lamps set in it, a blue lip.
  slab(k, [[-9.05, 1.2, 0.1, 0.9, 0, -0.42], [-8.75, 1.2, 0.2, 1.0, 0, -0.38], [-5.0, 1.3, 0.2, 0.9, 0, 0.05]], { paint: (z, q) => (q < 1 ? 'dark' : 'patch') });
  for (let i = 0; i < 3; i++) box(k, [1.3, 0.08, 0.14], [0, -0.1 + i * 0.065, -8.3 + i * 0.56], 'lamp', { cut: 0 });
  box(k, [2.0, 0.26, 0.3], [0, -0.3, -8.92], 'accent', { cut: 0.06 });
  // The foredeck that joins the halves, down to its step at the slip's head, and the fan on its block.
  const fore = slab(k, [[-6.95, 1.3, 0.3, 0.7, 0, 0.42], [-6.7, 1.3, 0.42, 0.7, 0, 0.42], [-4.6, 1.5, 0.5, 0.7, 0, 0.42]], { paint: 'patch' });
  k.plate(fore, [-6.66, -5.2], [-0.94, 0.94], { rise: 0.08, paint: 'body' });
  box(k, [1.9, 0.16, 0.1], [0, 0.5, -6.97], 'accent', { cut: 0 });
  slab(k, [[-5.5, 1.1, 0.3, 0.9, 0, 0.2], [-5.0, 1.5, 0.6, 0.9, 0, 0.2], [-0.6, 1.9, 0.9, 0.9, 0, 0.2], [-0.2, 1.7, 0.7, 0.9, 0, 0.2]], { paint: 'body' });
  yield;
  yield* fan(k, rig);
  yield;
  great(k, rig, [0, GREAT.y, GREAT.z], GREAT.w);
  PAIRS.forEach(([x, z], i) => { for (const s of SIDES) hatch(k, rig, `hatch-${i + 1}`, [s * x, DECK, z], 1.2, s); });
  yield;
  yield* racks(k, rig);
  yield;
  castle(k, 7.3);
  k.move([3.15, 0, 8.6], () => ({}), () => engine(k, 3.15, 0, 10.2, 1.3, 1.36), { name: 'engine' });
  for (const s of SIDES) rig.act(`engine-${END[s > 0 ? 0 : 1]}`, { when: 'gone' }, () => sided(k, s, () => burnt(k, [3.15, 0, 8.2], 1.05, 1.1, 24)));
  slab(k, [[7.6, 1.8, 0.9, 1.1, 0, 0], [9.0, 1.7, 0.8, 0.95, 0, 0]], { paint: 'patch' });
  k.detail(() => k.bell([0.86, -0.05, 9.9], 0.74, 0.66, { still: true, both: true, ring: 'square' }));
}


// ---------- what the game reads ----------

const world = (at) => at.map((v) => v * UNIT);
/** A fitting `name` at `at`, facing `normal`, `size` its halves; `wound` ([how wide it burns, its flame's length, its smoke's]) left at `scar`; `heat`: how brightly its lamps burn at rest. */
const part = (name, kind, at, normal, size, wound = null, scar = at, heat = 0) => ({ name, kind, heat, at: world(at), normal, size: world(size), ...(wound && { wound: { at: world(scar), out: normal, r: wound[0], long: wound[1], smoke: wound[2] } }) });
const AHEAD = [0, 0, -1], UP = [0, 1, 0], ASTERN = [0, 0, 1], RIGHT = [[1, 0, 0], [-1, 0, 0]];
const engines = (x, y, z, size, scar) => END.map((n, i) => ({ ...part(`engine-${n}`, 'engine', [SIDES[i] * x, y, z], ASTERN, size, [14, 30, 90], [SIDES[i] * x, y, scar]), rides: i ? 'engine-left' : 'engine' }));

const FITTINGS = {
  hegemony: [
    part('gun', 'gun', [0, AXIS, TIP + 1.2], AHEAD, [1.8, 1.3], [12, 26, 80], [0, AXIS, TIP + 0.6]),
    ...END.flatMap((n, i) => PLATES.map((z, j) => part(`plate-${n}${j + 1}`, 'plate', [SIDES[i] * 3.05, 0.25, z], RIGHT[i], [1.25, 1.7], [6, 10, 34], [SIDES[i] * 2, 0.25, z]))),
    ...engines(2.5, 0.03, 9.6, [1.2, 1.5], 9.4),
    part('missile', 'bay', [0, -1.1, -3.7], [0, -1, 0], [1.1, 4]),
    part('charge', 'bay', [0, 1.42 - FALL * 4.05, 9.25], ASTERN, [0.9, 0.9]),
    part('break', 'break', [0, 0, CUT.hegemony], UP, [2.5, 1.5], [12, 24, 110], [0, 2.6, -1.5]),
  ],
  compact: [
    part('dish', 'dish', [0, 2.2, -2.8], UP, [2.4, 1.6], [10, 24, 80], [0, 1.9, -4.1]),
    ...PAIRS.map(([x, z], i) => part(`hatch-${i + 1}`, 'hatch', [0, DECK, z], UP, [x + 0.6, 0.6])),
    part('great', 'hatch', [0, GREAT.y, GREAT.z], UP, [GREAT.w / 2, GREAT.w / 2]),
    ...END.map((n, i) => part(`rack-${n}`, 'rack', [SIDES[i] * 5.4, RACK_Y, BERTHS[1]], RIGHT[i], [3.2, 1.1], [13, 26, 80], [SIDES[i] * 5, RACK_Y, BERTHS[1]], 1)),
    ...END.map((n, i) => part(`cells-${n}`, 'lamp', [SIDES[i] * 5.6, RACK_Y + 0.9, BERTHS[1]], RIGHT[i], [3, 0.2])),
    ...engines(3.15, 0, 8.7, [1.3, 1.36], 8.2),
    part('break', 'break', [0, 0, CUT.compact], UP, [5, 1.5], [14, 26, 110], [0, 1.5, 0.1]),
  ],
};
/** Where what each fires leaves it, in the world's units: the gun's mouth, the great missile's nose in its cradle and the next charge in the chute's mouth; the Compact's eight hatches (a pair at a time, right then left) and the great one, its racked drones (bow to stern, right then left) and the hub of its dish. */
export const MUZZLES = Object.freeze({
  hegemony: { gun: world([0, AXIS, TIP - 0.86]), missile: world([0, -1.1, -7.7]), charge: world([0, 1.42 - FALL * 4.05, 9.25]) },
  compact: {
    hatches: PAIRS.flatMap(([x, z]) => SIDES.map((s) => world([s * x, DECK + 0.7, z]))), great: world([0, GREAT.y + GREAT.w * 0.8, GREAT.z]),
    drones: SIDES.flatMap((s) => BERTHS.map((z) => world([s * (RACK_X + 0.22 - (z - BERTHS[1]) * Math.tan(LEAN)), RACK_Y, z + 0.014]))), dish: world([0, FAN.at[1], FAN.at[2] - 0.8]),
  },
});
/** About as much of its paint given off as its navy's guard ships do. */
const LIGHT = { hegemony: { paints: HEGEMONY, fill: 0.36, flame: 0xffa040 }, compact: { paints: COMPACT, fill: 0.12, flame: 0x9fd8ff } };
const stood = (side, name, draw) => ({
  id: `destroyer ${side}`, name, unit: UNIT, length: 20 * UNIT, fittings: FITTINGS[side], scars: [], soot: [], draw, cuts: [CUT[side] * UNIT],
  look: { ...LIGHT[side], window: 0.8, lamp: 1.4, flame: { color: LIGHT[side].flame, long: 14, radius: 60, burn: 0.45 } },
});
/** The two, a navy each. */
export const DESTROYERS = Object.fromEntries([['hegemony', hegemony], ['compact', compact]].map(([side, draw]) => {
  const design = { ...stood(side, 'Destroyer', draw), ...(side === 'compact' && { travel: { turretYaw: [-Math.PI, Math.PI] } }) }; // the fan turns all the way round on its hub: for the drawing check (scripts/studio/check.js)
  // Drawn from afar with the same moving parts; it never breaks as that (the pieces are the whole one's), so it is not cut for it.
  return [side, { ...design, far: { ...design, plain: true, cuts: undefined, fittings: design.fittings.map((f) => (f.kind === 'break' ? { ...f, wound: undefined } : f)) } }];
}));
