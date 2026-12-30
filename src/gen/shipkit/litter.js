// What the rogues' space is littered with (see gen/roguespace.js), drawn with the ship kit: a capital come apart, its
// plating, frames and decks where gen/roguehull.js has them, which its solids are read from too; and what drifts loose at
// a cut. A great piece is drawn about the middle its solids stand about (`middleOf`), bow at -z. A kit that is not `fine`
// draws what is told from far off: the plating, the great frames and the bells.
import { createRng } from '../../core/rng.js';
import { HULLS, framesOf, girth, ledge, middleOf, onHull } from '../roguehull.js';

/** The paints: old steel, `accent` in the ship's own paint; a capital's frames and decks in the pale primers they were built in. */
const STEEL = Object.freeze({ body: 0x98a0a8, accent: 0xffffff, patch: 0xc4c8c8, dark: 0x6a727c, metal: 0xa4a9ae, soot: 0x1a1a1c, iron: 0xb0a7a1 });
const PRIMED = Object.freeze({ ...STEEL, body: 0xdde3e3, iron: 0xb9d6cb, dark: 0x9ab4bc });

const FACETS = 20;              // plates round a hull
const STRINGERS = [0.07, 0.17, 0.25, 0.33, 0.42, 0.5, 0.58, 0.67, 0.75, 0.83, 0.93];
const ONE = { both: false };
const box = (k, size, at, paint, o = {}) => k.box(size, at, { paint, ...ONE, ...o });
const round = (k, rows, seg) => k.drum([0, 0], rows.map(([z, r, paint]) => [z, r, r, paint]), { ...ONE, seg });
const pipe = (k, points, r, paint = 'metal', seg = 7) => { for (let i = 1; i < points.length; i++) k.rod(points[i - 1], points[i], r, { paint, seg }); };

/** Hull `h` (a HULLS row), its keel on y = 0: its plating inside and out, its frames, the stringers between them, its decks' ledges and its engines. */
function capital(k, h) {
  const { long, from, to } = h, fine = k.fine, at = (a, z, inner = 0) => onHull(h, a, z, inner);
  const rows = Math.round(((to - from) * long) / 2), zs = Array.from({ length: rows + 1 }, (_, i) => from + ((to - from) * i) / rows);
  const plated = (i, j) => h.skin((j + 0.5) / FACETS, (zs[i] + zs[i + 1]) / 2);
  const lap = (i, j) => 0.09 * (((Math.floor(i / 3) * 5 + Math.floor((j % FACETS) / 2) * 3) % 4) / 3); // one plate a hair over the next
  const paint = (i, j) => { const n = (Math.floor(i / 3) * 7 + Math.floor(j / 2) * 13) % 17; return n === 0 ? 'dark' : n < 3 ? 'patch' : n < 5 ? 'iron' : 'accent'; };
  const sheet = (point) => zs.map((z, i) => Array.from({ length: FACETS + 1 }, (_, j) => point(z, i, j)));
  const bare = !zs.some((_, i) => i < rows && Array.from({ length: FACETS }, (_, j) => j).some((j) => plated(i, j)));
  if (!bare) k.drape(sheet((z, i, j) => at(j / FACETS, z, -lap(i, j))), { paint: (i, j) => (plated(i, j) ? paint(i, j) : null) });
  if (fine && !bare) k.drape(sheet((z, i, j) => at(1 - j / FACETS, z, 0.22)), { paint: (i, j) => (plated(i, FACETS - 1 - j) ? 'dark' : null) });
  if (from <= -0.5) { // the bow's own end, closed
    const [, middle] = at(0.25, from);
    k.drape([[0, 0], [0.45, 0.016], [0.8, 0.012], [1, 0]].map(([share, out]) => Array.from({ length: FACETS + 1 }, (_, j) => {
      const [x, y, z] = at(1 - j / FACETS, from);
      return [x * share, middle + (y - middle) * share, z - (share < 1 ? (1 - share) * 0.02 * long + out : 0)];
    })), { paint: () => 'accent' });
  }
  const frames = framesOf(h), held = (a, z) => h.rib(a, z) && h.rib(a, frames.reduce((n, f) => (Math.abs(f - z) < Math.abs(n - z) ? f : n)));
  for (const z of frames) frame(k, h, z, at);
  if (fine) for (const a of STRINGERS) for (let i = 0; i < rows; i++) if (held(a, zs[i]) && held(a, zs[i + 1])) k.rod(at(a, zs[i], 0.45), at(a, zs[i + 1], 0.45), 0.17, { paint: 'iron', seg: 4, ends: false });
  decks(k, h, zs, rows);
  if (h.engines) k.drape([1, 0.001].map((share) => Array.from({ length: FACETS + 1 }, (_, j) => { // its stern, shut
    const [x, y, z] = at(j / FACETS, to, 0.05), [, middle] = at(0.25, to);
    return [x * share, middle + (y - middle) * share, z - 0.05];
  })), { paint: () => 'iron', way: [0, 0, 1] });
  if (h.engines) for (const [x, y] of [[-0.5, 0.36], [0.5, 0.36], [0, 0.62], [0, 0.22]]) {
    k.turned(([a, b, c]) => [a + x * h.wide * 0.5, b + y * h.high * 0.8, c + long * 0.5 - 0.4], () => round(k, [[-1.6, 1, 'dark'], [0, 1.5, 'metal'], [1.7, 2.1, 'body'], [2.6, 2.3, 'metal'], [2.6, 2.05, 'soot'], [0.6, 1.4, 'soot'], [0, 0.01, 'soot']], fine ? 16 : 9));
  }
}
/** The frame of `h` at `z`, one beam for each run of it there is: every third a great one. */
function frame(k, h, z, at) {
  const fine = k.fine, great = Math.round((z * h.long) / h.step) % 3 === 0, half = great ? 0.34 : 0.2, deep = great ? 1.5 : 0.95, parts = fine ? 40 : 20;
  let run = [];
  const beam = () => {
    if (run.length > 1) k.drape(run.map(([o, n]) => [[-half, 0], [half, 0], [half, 1], [-half, 1], [-half, 0]].map(([along, r]) => [o[0] + (n[0] - o[0]) * r, o[1] + (n[1] - o[1]) * r, o[2] + along])),
      { paint: (i, j) => (!fine && j !== 1 && j !== 2 ? null : j === 1 || j === 3 ? 'iron' : 'body'), ends: fine ? ['dark', 'dark'] : false });
    run = [];
  };
  for (let i = 0; i <= parts; i++) {
    if (h.rib(i / parts, z)) run.push([at(i / parts, z, 0.2), at(i / parts, z, 0.2 + deep)]);
    else beam();
  }
  beam();
}
/** The ledges left of the decks of `h` down its two walls, on struts. */
function decks(k, h, zs, rows) {
  const by = k.fine ? 2 : 6, long = ((h.to - h.from) * h.long * by) / rows - 0.15;
  for (let i = 0; i < rows; i += by) {
    const z = (zs[i] + zs[Math.min(rows, i + 2)]) / 2;
    for (const share of h.deck(z)) for (const s of [-1, 1]) {
      if (h.gap(s, z)) continue;
      const { reach, wide } = ledge(h, share, z, i, s), y = h.high * share, at = [s * (reach - wide / 2), y, z * h.long];
      if (!k.fine) { box(k, [wide, 0.4, long], at, 'body', { cut: 0 }); continue; }
      box(k, [wide, 0.26, long], at, (i / 2) % 3 ? 'body' : 'iron', { cut: 0 });
      box(k, [0.24, 0.5, 2], [s * (reach - wide), y + 0.1, z * h.long], 'dark', { cut: 0 });
      k.rod([s * (reach - wide + 0.3), y - 0.1, z * h.long], [s * (reach + 0.15), y - wide * 0.75, z * h.long], 0.2, { paint: 'iron', seg: 5 });
    }
  }
}
/** The towers and masts on the back of a hulk that is still whole. */
function topside(k, y, towers) {
  for (const [z, w, h] of towers) {
    k.hull([[z - w * 0.9, w * 0.34, h * 0.5, 0.2, 0, y], [z - w * 0.4, w * 0.5, h * 0.8, 0.2, 0, y], [z + w * 0.3, w * 0.5, h, 0.2, 0, y], [z + w * 0.8, w * 0.36, h * 0.55, 0.2, 0, y]], { section: 'block', paint: 'accent', ends: ['dark', 'dark'] });
    box(k, [w * 0.7, h * 0.34, w * 0.5], [0, y + h * 1.05, z], 'body', { cut: 0.2 });
    k.rod([w * 0.1, y + h, z + w * 0.2], [w * 0.12, y + h * 2.1, z + w * 0.3], 0.1, { paint: 'dark', seg: 5 });
  }
}

/** An engine block pulled out whole: four bells and their feeds. */
function engines(k) {
  const seg = k.fine ? 16 : 9;
  box(k, [9, 7, 5], [0, 0, -3], 'iron', { cut: 1.2, nose: [0.7, 0.7] });
  box(k, [9.6, 1.2, 3], [0, 0, -2.6], 'accent', { cut: 0.3 });
  for (const [x, y] of [[-2.4, 1.8], [2.4, 1.8], [-2.4, -1.8], [2.4, -1.8]]) {
    k.turned(([a, b, c]) => [a + x, b + y, c], () => {
      round(k, [[-1, 1.2, 'dark'], [0, 1.3, 'metal'], [0.6, 1.1, 'dark'], [2.4, 1.75, 'body'], [4.4, 2.15, 'metal'], [4.6, 2.15, 'dark'], [4.6, 1.95, 'soot'], [2, 1.4, 'soot'], [0.8, 0.01, 'soot']], seg);
      if (k.fine) for (const z of [1.2, 2.4, 3.4]) { const r = z < 2.4 ? 1.1 + (z - 0.6) * 0.36 : 1.75 + (z - 2.4) * 0.2; round(k, [[z, r, 'dark'], [z, r + 0.14, 'iron'], [z + 0.2, r + 0.18, 'dark'], [z + 0.2, r, 'dark']], seg); }
    });
    if (k.fine) pipe(k, [[x * 1.5, y * 1.5, -5], [x * 1.75, y * 1.6, -1], [x * 1.2, y * 1.3, 0.8]], 0.2);
  }
  if (k.fine) pipe(k, [[-1, 3.4, -6.5], [1, 4, -4], [3, 3.3, -1]], 0.3, 'body');
}
/** A torn sheet of plating, bent, its stiffeners behind. */
function plate(k) {
  const r = createRng(3), N = 9, M = 6, rows = (count) => Array.from({ length: count + 1 }, (_, i) => i);
  const at = (i, j, off) => {
    const u = i / N - 0.5, v = j / M - 0.5, e = i === 0 || i === N ? 0.07 * Math.sin(j * 7.3 + i) : 0, f = j === 0 || j === M ? 0.08 * Math.sin(i * 5.1 + j) : 0;
    return [(u + e) * 9, (v + f) * 5.5, 3.6 * u * u + 0.5 * Math.sin(v * 5 + u * 3) + off];
  };
  for (const off of [0, 0.16]) k.drape(rows(N).map((i) => rows(M).map((j) => at(i, j, off))), { paint: (i, j) => ((i * 3 + j * 5) % 13 === 0 ? 'dark' : off ? 'accent' : 'iron'), way: [0, 0, off ? 1 : -1] });
  if (!k.fine) return;
  for (const j of [1, 2, 3, 4, 5]) for (let i = 0; i < N; i++) if (r.chance(0.85)) k.rod(at(i, j, -0.1), at(i + 1, j, -0.1), 0.13, { paint: 'dark', seg: 4 });
  for (const i of [2, 5, 7]) pipe(k, rows(M).map((j) => at(i, j, -0.24)), 0.1, 'iron', 4);
}
function girder(k) {
  const e = (x, y, z) => [x, y + 0.02 * x * x, z], n = k.fine ? 8 : 4, step = 14 / (n - 1);
  for (const [y, z] of [[0.7, 0.7], [-0.7, 0.7], [0, -0.7]]) pipe(k, Array.from({ length: n }, (_, i) => e(-7 + i * step, y, z)), 0.15, y ? 'iron' : 'dark', k.fine ? 5 : 3);
  if (k.fine) for (let i = 0; i < 9; i++) {
    const x = -6.6 + i * 1.5, y = i % 2 ? 0.7 : -0.7;
    k.rod(e(x, y, 0.7), e(x + 1.5, -y, 0.7), 0.08, { paint: 'iron', seg: 4 });
    k.rod(e(x, y, 0.7), e(x + 0.75, 0, -0.7), 0.08, { paint: 'dark', seg: 4 });
  }
}
function tank(k) {
  const seg = k.fine ? 22 : 10;
  round(k, [[-4, 0.01, 'patch'], [-3.8, 0.8, 'patch'], [-3.2, 1.4, 'accent'], [-1, 1.5, 'patch'], [1.6, 1.5, 'accent'], [3.2, 1.4, 'patch'], [3.8, 0.8, 'patch'], [4, 0.01, 'patch']], seg);
  if (!k.fine) return;
  for (const z of [-2.6, 0, 2.6]) round(k, [[z, 1.4, 'dark'], [z, 1.65, 'iron'], [z + 0.3, 1.65, 'dark'], [z + 0.3, 1.4, 'dark']], seg);
  pipe(k, [[1.1, 1.2, -3], [1.2, 1.3, 3], [0.4, 1.45, 3.3]], 0.14);
  for (const s of [-1, 1]) box(k, [0.4, 0.5, 6.4], [s * 1.1, -1.2, 0], 'dark');
}

const TOWERS = { whole: [[8, 9, 6], [-14, 5, 3], [24, 6, 3.4]] };
const SMALL = { engines, plate, girder, tank };
/**
 * What there is to draw, by the name the layout gives it: `draw(kit)`, `unit` world units to one of the kit's, `paints` by
 * the kit's paint (`accent` is each ship's own), and `skin`: whether it is a hull, worn like one and painted at its waterline
 * (`line`, how far over its middle, in world units), and `grain` how many world units its plates' pattern is across.
 */
export const LITTER = Object.freeze({
  ...Object.fromEntries(Object.entries(HULLS).map(([name, h]) => [name, Object.freeze({
    draw(k) {
      const [, my, mz] = middleOf(h);
      k.turned(([x, y, z]) => [x, y - my, z - mz], () => { capital(k, h); if (TOWERS[name]) topside(k, 20.8, TOWERS[name]); });
    },
    unit: h.unit, paints: PRIMED, skin: true, grain: h.unit * 8, line: -0.235 * h.high * h.unit,
  })])),
  ...Object.fromEntries(Object.entries(SMALL).map(([name, draw]) => [name, Object.freeze({ draw, unit: 5, paints: STEEL, skin: false, grain: 30, line: 0 })])),
});
