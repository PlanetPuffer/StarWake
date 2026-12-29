// The dead satellites (gen/satellites.js), six kinds, each drawn UNIT to the radius of the ball it is hit by and pulled inside it as it is put
// down. Nothing on one is lit: its one white blink, or the amber light of a recording, is render/satellites.js's, at LIGHTS. SHARDS: where the
// middles of its pieces are once it is shot open, so that a wing, a tank or a dish comes away as itself.
import { hash } from './growparts.js';
import { TAU, block, faces, hatch, ngon, pipe, plate, run, solid, stack, stand } from './groundparts.js';

export const UNIT = 5;
/** Sun-bleached paint, tarnished foil, blind cells, soot. */
export const DEAD_PAINTS = { body: 0xa9a79f, patch: 0x86888a, accent: 0xa07a34, dark: 0x2b2e33, metal: 0x8f9499, soot: 0x26221f, glass: 0x1d2c52, iron: 0x6e6a64 };
/** Where each one's light is, in radii. */
export const LIGHTS = { comsat: [0, 0.4, 0.1], dish: [0, 0.4, 0], telescope: [0, 0.36, 0.55], sentry: [0, 0.57, 0.02], station: [0, 0.5, 0], depot: [0, 0.86, 0] };
/** The middles of its pieces, in radii. */
export const SHARDS = {
  comsat: [[0, 0.2, 0], [0, -0.25, 0], [0.5, 0.05, 0], [0.85, 0.05, 0], [-0.45, 0.05, 0], [-0.75, -0.2, 0.1], [0, 0, 0.35]],
  dish: [[0.45, 0.3, 0], [-0.45, 0.3, 0], [0, 0.15, 0.5], [0, 0.5, -0.45], [0, -0.35, 0], [0.4, -0.72, 0], [-0.4, -0.72, 0]],
  telescope: [[0, 0, 0.6], [0, 0, 0.15], [0, 0, -0.25], [0, 0, -0.65], [0.6, 0, -0.1], [-0.6, 0, -0.1]],
  sentry: [[0, 0.4, 0.05], [0, 0.42, -0.6], [0.2, 0, 0], [-0.2, 0, 0], [0.7, -0.05, 0], [-0.7, -0.05, 0], [0, -0.6, 0]],
  station: [[0, 0, 0.6], [0, 0, -0.5], [0, 0.3, 0], [0.7, 0.2, 0], [0.7, -0.2, 0], [-0.7, 0, 0], [0.3, 0.3, 0.3], [-0.3, -0.3, 0.3]],
  depot: [[0.36, 0.1, 0.36], [-0.36, -0.2, 0.36], [-0.36, 0.1, -0.36], [0.36, 0.1, -0.36], [0, 0.75, 0], [0, -0.75, 0]],
};
const inside = (p) => { const d = Math.hypot(...p), most = UNIT * 0.985; return d <= most ? p : p.map((v) => v * (most / d)); };
const ring = (n, r, y, x = 0, z = 0) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * TAU; return [x + Math.sin(a) * r, y, z + Math.cos(a) * r]; });
/** A round thing standing up through `rows` of [y, radius] (in radii). */
const drum = (k, rows, { n = 12, x = 0, z = 0, ...o } = {}) => solid(k, rows.map(([y, r]) => ring(n, r * UNIT, y * UNIT, x * UNIT, z * UNIT)), { ends: ['dark', 'dark'], ...o });
/** A band round a drum of `r` at `y`. */
const band = (k, y, r, { n = 12, wide = 0.015, paint = 'metal', ...o } = {}) => drum(k, [[y - wide, r], [y + wide, r]], { n, paint, ...o });
const cone = (k, y, r, h, paint = 'dark') => stack(k, [[y, ngon(8, r)], [y + h * 0.7, ngon(8, r)], [y + h, ngon(8, r * 0.5)]], { paint, ends: ['soot', 'metal'] });
const whip = (k, pts, r = 0.01) => run(k, pts.map((p) => p.map((v) => v * UNIT)), r * UNIT, { paint: 'metal', n: 4 });

/** Crumpled foil round a box [w, h, l], some of it torn off to the dark frame under it. */
function foilBox(k, [w, h, l], salt) {
  const half = [w / 2, h / 2, l / 2].map((v) => v * UNIT), NU = 4;
  block(k, [2 * half[0] * 0.93, 2 * half[1] * 0.93, 2 * half[2] * 0.93], [0, -half[1] * 0.93, 0], { paint: 'dark' });
  for (let axis = 0; axis < 3; axis++) for (const s of [-1, 1]) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3], gold = [], pale = [], burnt = [];
    const at = (i, j) => { // its corners shared by the next face's, so the wrap is whole
      const p = [0, 0, 0], a = i / NU, b = j / NU, rim = i === 0 || j === 0 || i === NU || j === NU;
      p[axis] = s * half[axis] * (rim ? 1 : 1 + 0.16 * (hash(salt + axis * 7 + s + i * 1.7, j * 2.9) - 0.35));
      p[u] = (a * 2 - 1) * half[u] * (rim ? 1 : 1 + 0.12 * (hash(j + salt, i * 3.1) - 0.5)); p[v] = (b * 2 - 1) * half[v];
      return p;
    };
    for (let i = 0; i < NU; i++) for (let j = 0; j < NU; j++) {
      const t = hash(salt + axis * 3.1 + s + i, j * 7.7 + salt);
      if (t > 0.88) continue;
      const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], list = t > 0.78 ? burnt : t > 0.7 ? pale : gold;
      list.push(s > 0 ? q : q.toReversed());
    }
    faces(k, gold, 'accent'); faces(k, pale, 'body'); faces(k, burnt, 'soot');
  }
}
/** A wing of solar cells from its root at the origin out along +x, `long` by `wide`: `nx` by `ny` framed cells, those `out(i, j)` gone. */
function cells(k, long, wide, nx, ny, { out = () => false, salt = 1 } = {}) {
  const L = long * UNIT, W = wide * UNIT, t = 0.012 * UNIT, bar = (a, b, r) => pipe(k, a, b, r * UNIT, { n: 4, paint: 'metal' });
  for (const s of [-1, 1]) bar([0, 0, (s * W) / 2], [L, 0, (s * W) / 2], 0.012);
  for (let i = 0; i <= nx; i++) bar([(i / nx) * L, 0, -W / 2], [(i / nx) * L, 0, W / 2], i % 2 ? 0.008 : 0.014);
  bar([-0.06 * UNIT, 0, 0], [L, 0, 0], 0.016);
  const good = [], spent = [], back = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    if (out(i, j)) continue;
    const g = 0.07, c = (u, v, y) => [((i + u) / nx) * L, y, ((j + v) / ny - 0.5) * W], q = [c(g, g, t), c(g, 1 - g, t), c(1 - g, 1 - g, t), c(1 - g, g, t)];
    (hash(salt + i * 2.7, j * 5.3) > 0.82 ? spent : good).push(q);
    back.push(q.toReversed().map(([x, , z]) => [x, -t, z]));
  }
  faces(k, good, 'glass'); faces(k, spent, 'soot'); faces(k, back, 'patch');
}
/** A dish of `r` looking up from the origin, in `n` petals, those in `lost` gone, on ribs, its horn on three legs, one of them gone with the petals. */
function dish(k, r, { n = 12, lost = [], deep = 0.32, horn = true } = {}) {
  const q = r * UNIT, up = (x) => q * deep * x * x, xs = [0.12, 0.42, 0.72, 1], P = (a, x, d = 0) => [Math.sin(a) * x * q, up(x) + d, Math.cos(a) * x * q];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, b = ((i + 0.94) / n) * TAU, snapped = lost.includes(i) && lost.includes((i + n - 1) % n);
    run(k, xs.slice(0, snapped ? 3 : 4).map((x) => P(a, x, -0.035 * UNIT)), 0.014 * UNIT, { paint: 'metal', n: 4 });
    if (lost.includes(i)) continue;
    const inner = [], outer = [], worn = hash(i, r * 9);
    for (let j = 0; j < xs.length - 1; j++) { const f = [P(a, xs[j]), P(b, xs[j]), P(b, xs[j + 1]), P(a, xs[j + 1])]; inner.push(f); outer.push(f.map(([x, y, z]) => [x, y - 0.02 * UNIT, z]).toReversed()); }
    faces(k, inner, worn > 0.88 ? 'soot' : worn > 0.66 ? 'patch' : 'body'); faces(k, outer, 'patch');
  }
  if (!horn) return;
  for (let i = 0; i < 3; i++) if (i !== 1 || !lost.length) pipe(k, P((i / 3) * TAU, 0.7), [0, q * 0.68, 0], 0.014 * UNIT, { n: 4, paint: 'metal' });
  cone(k, q * 0.6, q * 0.12, q * 0.2);
}

export const DEAD_SATELLITES = {
  /** A relay: a foil box between two great wings of cells, one snapped and hanging by its cable. */
  comsat(k) {
    foilBox(k, [0.42, 0.62, 0.42], 2);
    for (const y of [-0.31, 0.31]) band(k, y, 0.17, { n: 8, wide: 0.03, paint: 'dark' });
    for (const s of [-1, 1]) pipe(k, [s * 0.18 * UNIT, 0.05 * UNIT, 0], [s * 0.3 * UNIT, 0.05 * UNIT, 0], 0.04 * UNIT, { n: 6, paint: 'metal' });
    stand(k, [0.3 * UNIT, 0.05 * UNIT, 0], [0.25, 0, 0.04], () => cells(k, 0.66, 0.46, 6, 3, { out: (i, j) => (i === 4 && j === 2) || (i === 5 && j > 0) }));
    stand(k, [-0.3 * UNIT, 0.05 * UNIT, 0], [0.25, Math.PI, 0.06], () => cells(k, 0.32, 0.46, 3, 3, { out: (i, j) => i === 2 && j === 0, salt: 4 }));
    stand(k, [-0.63 * UNIT, 0.0, 0.02 * UNIT], [0.7, Math.PI + 0.3, -0.95], () => cells(k, 0.32, 0.46, 3, 3, { out: (i, j) => i === 0 && j === 2, salt: 7 }));
    whip(k, [[-0.58, 0.07, 0.1], [-0.66, 0.1, 0.13], [-0.67, 0.0, 0.1], [-0.65, -0.04, 0.06]], 0.012);
    pipe(k, [0, 0.02 * UNIT, 0.18 * UNIT], [0, 0.02 * UNIT, 0.29 * UNIT], 0.05 * UNIT, { n: 6 });
    stand(k, [0, 0.02 * UNIT, 0.25 * UNIT], [1.35, 0, 0], () => dish(k, 0.27, { n: 8, lost: [2] }));
    pipe(k, [0.02 * UNIT, -0.3 * UNIT, 0], [0.04 * UNIT, -0.42 * UNIT, 0], 0.05 * UNIT, { n: 6, r1: 0.09 * UNIT, paint: 'iron', cap: 'soot' });
    for (const [x, z] of [[0.12, 0.12], [-0.12, -0.12]]) stand(k, [x * UNIT, 0.32 * UNIT, z * UNIT], [0, 0, 0], () => cone(k, 0, 0.05 * UNIT, 0.12 * UNIT, 'patch'));
    whip(k, [[0.1, 0.3, 0], [0.12, 0.8, 0.02]]); whip(k, [[-0.1, 0.3, 0.1], [-0.12, 0.55, 0.12], [-0.28, 0.7, 0.2]]);
  },
  /** A great dish of petals, three gone, on a lattice neck. */
  dish(k) {
    stand(k, [0, -0.02 * UNIT, 0], [0.3, 0, 0], () => dish(k, 0.9, { n: 16, lost: [3, 4, 9], deep: 0.34 }));
    drum(k, [[-0.2, 0.1], [-0.14, 0.2], [-0.02, 0.18], [0.1, 0.1]], { n: 10, paint: 'dark' });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU, p = (y, b = a) => [Math.sin(b) * 0.13 * UNIT, y * UNIT, Math.cos(b) * 0.13 * UNIT];
      pipe(k, p(-0.62), p(-0.15), 0.018 * UNIT, { n: 4, paint: 'metal' });
      pipe(k, p(-0.62), p(-0.15, a + TAU / 4), 0.012 * UNIT, { n: 4, paint: 'metal' });
    }
    k.turned(([x, y, z]) => [x, y - 0.74 * UNIT, z], () => foilBox(k, [0.36, 0.28, 0.36], 5));
    for (const s of [-1, 1]) pipe(k, [s * 0.14 * UNIT, -0.72 * UNIT, 0], [s * 0.22 * UNIT, -0.72 * UNIT, 0], 0.03 * UNIT, { n: 6, paint: 'metal' });
    stand(k, [0.22 * UNIT, -0.72 * UNIT, 0], [0.5, 0, 0], () => cells(k, 0.4, 0.3, 4, 2, { out: (i, j) => i === 3 && j === 1 }));
    stand(k, [-0.22 * UNIT, -0.72 * UNIT, 0], [-0.4, Math.PI, 0], () => cells(k, 0.4, 0.3, 4, 2, { salt: 9 }));
  },
  /** A telescope, looking along +z: a long foil tube, its lid hanging open, its mirror dark. */
  telescope(k) {
    stand(k, [0, 0, 0], [Math.PI / 2, 0, 0], () => {
      const r = 0.3, n = 14;
      drum(k, [[-0.86, 0.2], [-0.8, r * 1.15], [-0.42, r * 1.15], [-0.38, r]], { n, paint: (b, i) => (b === 1 ? (i % 4 ? 'patch' : 'dark') : 'body') });
      drum(k, [[-0.4, r], [-0.1, r], [0.2, r], [0.5, r], [0.78, r]], { n, ends: [null, null], paint: (b, i) => { const t = hash(i * 3.1, b * 2.3); return t > 0.84 ? 'soot' : t > 0.7 ? 'body' : 'accent'; } });
      drum(k, [[0.78, r], [0.8, r * 0.92], [0.3, r * 0.92], [0.28, 0.02]], { n, ends: [null, null], bore: [1, 2], paint: (b) => (b === 2 ? 'glass' : b ? 'soot' : 'metal') });
      for (const y of [-0.12, 0.18, 0.48, 0.77]) band(k, y, r * 1.05, { n });
      drum(k, [[0.26, 0.07], [0.44, 0.07]], { n: 8, paint: 'dark' }); // the hood over its mirror's eye
      pipe(k, [0, -0.86 * UNIT, 0], [0, -0.93 * UNIT, 0], 0.09 * UNIT, { n: 8, r1: 0.13 * UNIT, paint: 'iron', cap: 'soot' });
      for (const a of [0.4, 2.2, 4.1]) block(k, [0.1 * UNIT, 0.26 * UNIT, 0.05 * UNIT], [Math.sin(a) * 0.345 * UNIT, -0.74 * UNIT, Math.cos(a) * 0.345 * UNIT], { paint: 'dark' });
      stand(k, [0, 0.79 * UNIT, -0.3 * UNIT], [-1.9, 0, 0], () => k.turned(([x, y, z]) => [x, y, z + 0.3 * UNIT], () => { drum(k, [[-0.014, r], [0.014, r]], { n, paint: 'metal', ends: ['patch', 'body'] }); block(k, [0.12 * UNIT, 0.03 * UNIT, 0.08 * UNIT], [0, -0.03 * UNIT, -0.3 * UNIT], { paint: 'dark' }); }));
      for (const s of [-1, 1]) {
        pipe(k, [s * 0.28 * UNIT, -0.1 * UNIT, 0], [s * 0.42 * UNIT, -0.1 * UNIT, 0], 0.025 * UNIT, { n: 5, paint: 'metal' });
        stand(k, [s * 0.4 * UNIT, -0.1 * UNIT, 0], [s > 0 ? 0.3 : -0.7, s > 0 ? 0 : Math.PI, s > 0 ? 0 : 0.35], () => cells(k, 0.5, 0.62, 3, 4, { out: (i, j) => s < 0 && i === 2 && j > 1, salt: s }));
      }
    });
    whip(k, [[0, 0.3, 0.5], [0, 0.5, 0.62]]); whip(k, [[0.1, -0.28, 0.4], [0.2, -0.62, 0.5]]);
  },
  /** A navy's gun satellite, dark: one gun bent, one snapped short, its armour holed, half its radiators gone. */
  sentry(k) {
    const holed = (b, i) => b === 1 && (i === 5 || i === 6);
    drum(k, [[-0.34, 0.26], [-0.26, 0.44], [0.16, 0.44], [0.26, 0.3]], { n: 8, paint: (b, i) => (holed(b, i) ? null : b === 1 ? ['body', 'patch', 'body', 'soot', 'iron', 'soot', 'soot', 'patch'][i] : 'dark') });
    drum(k, [[-0.3, 0.3], [0.2, 0.3]], { n: 8, paint: (b, i) => (i % 2 ? 'soot' : 'dark') }); // what is seen of its inside
    for (const y of [-0.12, 0.04]) block(k, [0.3 * UNIT, 0.03 * UNIT, 0.5 * UNIT], [-0.24 * UNIT, y * UNIT, -0.02 * UNIT], { paint: 'metal' });
    for (let i = 0; i < 8; i++) { const a = ((i + 1) / 8) * TAU, p = (r, y) => [Math.sin(a) * r * UNIT, y * UNIT, Math.cos(a) * r * UNIT]; pipe(k, p(0.425, -0.3), p(0.425, i === 5 ? -0.08 : 0.2), 0.035 * UNIT, { n: 4, paint: 'dark' }); }
    drum(k, [[0.22, 0.26], [0.34, 0.26], [0.42, 0.18]], { n: 10, paint: 'patch' });
    stand(k, [0, 0.34 * UNIT, 0], [0.1, 0.35, 0.08], () => {
      block(k, [0.36 * UNIT, 0.22 * UNIT, 0.44 * UNIT], [0, 0, 0], { paint: 'body', top: [0.7, 0.8], cut: 0.1 });
      plate(k, [[-0.13, 0.225, 0.14], [0.13, 0.225, 0.14], [0.13, 0.225, -0.1], [-0.13, 0.225, -0.1]].map((p) => p.map((v) => v * UNIT)), [0, 1], [0, 1], { rise: 0.1, slope: 0.08, paint: 'soot' });
      for (const s of [-1, 1]) {
        const x = s * 0.1;
        pipe(k, [x * UNIT, 0.12 * UNIT, -0.18 * UNIT], [x * UNIT, 0.11 * UNIT, -0.6 * UNIT], 0.05 * UNIT, { n: 8, paint: 'metal' });
        pipe(k, [x * UNIT, 0.12 * UNIT, -0.3 * UNIT], [x * UNIT, 0.12 * UNIT, -0.42 * UNIT], 0.075 * UNIT, { n: 8, paint: 'dark', ends: [true, true] });
        if (s > 0) pipe(k, [x * UNIT, 0.11 * UNIT, -0.57 * UNIT], [0.27 * UNIT, -0.05 * UNIT, -0.8 * UNIT], 0.036 * UNIT, { n: 8, paint: 'soot' });
        else for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, u = [Math.sin(a), Math.cos(a)]; pipe(k, [(x + u[0] * 0.04) * UNIT, (0.11 + u[1] * 0.04) * UNIT, -0.58 * UNIT], [(x + u[0] * 0.09) * UNIT, (0.11 + u[1] * 0.09) * UNIT, (-0.66 - 0.05 * hash(i, 3)) * UNIT], 0.016 * UNIT, { n: 4, paint: 'soot' }); }
      }
      block(k, [0.3 * UNIT, 0.05 * UNIT, 0.05 * UNIT], [0, 0.15 * UNIT, -0.18 * UNIT], { paint: 'accent' });
    });
    for (const s of [-1, 1]) {
      pipe(k, [s * 0.4 * UNIT, -0.06 * UNIT, 0], [s * 0.64 * UNIT, -0.06 * UNIT, 0], 0.05 * UNIT, { n: 6, paint: 'dark' });
      for (let i = 0; i < (s > 0 ? 3 : 2); i++) stand(k, [s * 0.6 * UNIT, -0.06 * UNIT, 0], [(i - 1) * 0.75 + (s < 0 ? 0.5 : 0), s > 0 ? 0 : Math.PI, 0], () => {
        const torn = s < 0 && i, long = torn ? 0.2 : 0.42;
        solid(k, [[0.0, 0.05], [0.12, 0.24], [long, 0.24], [long + 0.02, 0.2]].map(([y, w]) => [[-0.018, -w], [0.018, -w], [0.018, w], [-0.018, w]].map(([x, z]) => [x * UNIT, y * UNIT, z * UNIT])), { paint: (n) => (n === 1 ? 'patch' : 'accent'), ends: ['dark', torn ? 'soot' : 'metal'] });
        for (const z of [-0.14, 0, 0.14]) block(k, [0.05 * UNIT, (long - 0.16) * UNIT, 0.02 * UNIT], [0, 0.13 * UNIT, z * UNIT], { paint: 'dark' });
      });
    }
    drum(k, [[-0.86, 0.06], [-0.8, 0.2], [-0.42, 0.2], [-0.3, 0.12]], { n: 10, paint: (b, i) => (b === 1 && i % 2 ? 'dark' : 'iron') });
    whip(k, [[-0.12, 0.5, 0.1], [-0.16, 0.86, 0.16]]);
  },
  /** A little station: four rooms on a node, a truss of cells, a wheel broken through. */
  station(k) {
    const room = (r, l, holed) => {
      drum(k, [[0.1, r * 0.55], [0.14, r], [0.14 + l * 0.5, r], [0.14 + l, r], [0.18 + l, r * 0.6]], { paint: (b, i) => (holed && b === 2 && i < 5 ? 'soot' : b === 0 || b === 3 ? 'patch' : i % 6 === 2 ? 'accent' : 'body'), ends: ['dark', holed ? 'soot' : 'dark'] });
      for (const y of [0.16, 0.14 + l * 0.5, 0.12 + l]) band(k, y, r * 1.06, { wide: 0.012 });
      stand(k, [0, 0, 0], [0, 0.262, 0], () => { for (let i = 0; i < Math.floor(l / 0.12); i++) block(k, [0.05 * UNIT, 0.05 * UNIT, 0.03 * UNIT], [0, (0.2 + i * 0.09) * UNIT, -r * 0.965 * UNIT], { paint: 'glass' }); });
    };
    drum(k, [[-0.14, 0.1], [-0.1, 0.16], [0.1, 0.16], [0.14, 0.1]], { n: 8, paint: 'patch' });
    stand(k, [0, 0, 0], [Math.PI / 2, 0, 0], () => { room(0.15, 0.56); pipe(k, [0, 0.72 * UNIT, 0], [0, 0.8 * UNIT, 0], 0.07 * UNIT, { n: 8, paint: 'iron', cap: 'soot' }); });
    stand(k, [0, 0, 0], [-Math.PI / 2, 0, 0], () => room(0.17, 0.5, true));
    room(0.11, 0.24);
    stand(k, [0, 0, 0], [Math.PI, 0, 0], () => room(0.13, 0.4));
    for (const s of [-1, 1]) {
      for (const y of [-0.03, 0.03]) pipe(k, [s * 0.1 * UNIT, y * UNIT, 0], [s * 0.9 * UNIT, y * UNIT, 0], 0.012 * UNIT, { n: 4, paint: 'metal' });
      for (let i = 0; i < 6; i++) pipe(k, [s * (0.18 + i * 0.12) * UNIT, (i % 2 ? 0.03 : -0.03) * UNIT, 0], [s * (0.3 + i * 0.12) * UNIT, (i % 2 ? -0.03 : 0.03) * UNIT, 0], 0.009 * UNIT, { n: 4, paint: 'metal' });
      for (const [y, r] of [[1, -0.15], [-1, 0.2]]) stand(k, [s * 0.68 * UNIT, y * 0.05 * UNIT, 0], [0.15 * y, 0, y * (Math.PI / 2) + (s < 0 && y > 0 ? 0.5 : 0)], () => cells(k, 0.52, 0.34, 4, 2, { out: (i, j) => s < 0 && y > 0 && i > 1 && j > 0, salt: r + s }));
    }
    const at = (i, r, y) => { const a = (i / 18) * TAU; return [Math.sin(a) * r * UNIT, y * UNIT, Math.cos(a) * r * UNIT]; };
    stand(k, [0, 0, 0.3 * UNIT], [Math.PI / 2, 0, 0], () => { // the wheel: two thirds of it left
      for (let i = 0; i < 12; i++) solid(k, [i, i + 0.97].map((j) => [at(j, 0.47, -0.05), at(j, 0.47, 0.05), at(j, 0.36, 0.05), at(j, 0.36, -0.05)]), { paint: i === 0 || i === 11 ? 'soot' : i % 4 === 1 ? 'patch' : 'body', ends: ['soot', 'soot'] });
      for (let i = 0; i < 12; i++) pipe(k, at(i + 0.9, 0.415, 0), at(i + 1.1, 0.415, 0), 0.075 * UNIT, { n: 6, paint: 'metal', ends: [true, true] });
      for (const i of [1.5, 5.5, 10.5]) pipe(k, at(i, 0.12, 0), at(i, 0.38, 0), 0.03 * UNIT, { n: 6, paint: 'metal' });
      for (const i of [0, 12.1]) for (let j = 0; j < 4; j++) pipe(k, at(i, 0.38 + 0.025 * j, 0), at(i + (i ? 1 : -1) * (0.3 + 0.5 * hash(j, i)), 0.37 + 0.035 * j, 0.03 * (j - 1.5)), 0.011 * UNIT, { n: 4, paint: 'soot' });
    });
  },
  /** A fuel depot: four tanks in a cage, one burst open, another dented. */
  depot(k) {
    const r = 0.33, spots = [[0.36, 0.36], [-0.36, 0.36], [-0.36, -0.36], [0.36, -0.36]], C = [[0.49, 0.49], [-0.49, 0.49], [-0.49, -0.49], [0.49, -0.49]];
    spots.forEach(([x, z], t) => {
      const burst = t === 1, rows = [[-0.6, 0.12], [-0.52, 0.24], [-0.36, r], [0, r], [0.34, r], [0.5, 0.24], [0.58, 0.12]];
      drum(k, burst ? rows.slice(0, 4) : rows, { x, z, paint: (b, i) => (b === 2 ? (t === 3 ? 'accent' : 'body') : i % 6 ? (b === 3 ? 'body' : 'patch') : 'iron'), ends: ['dark', burst ? null : 'dark'] });
      if (burst) {
        drum(k, [[0, r], [0, r * 0.94], [-0.3, r * 0.9], [-0.42, 0.02]], { x, z, ends: [null, null], bore: [1, 2], paint: 'soot' });
        for (let i = 0; i < 12; i++) { // its skin peeled back
          const h = 0.08 + 0.26 * hash(i, 3), o = 0.02 + 0.1 * hash(i, 7), P = (q, d, y) => { const b = ((i + q) / 12) * TAU; return [(x + Math.sin(b) * (r + d)) * UNIT, y * UNIT, (z + Math.cos(b) * (r + d)) * UNIT]; }, f = [P(0.5, 0, 0), P(1.5, 0, 0), P(1.2, o, h), P(0.7, o, h * 0.9)];
          faces(k, [f], i % 3 ? 'body' : 'soot'); faces(k, [f.toReversed()], 'soot');
        }
      }
      for (const y of [-0.3, burst ? -0.08 : 0.28]) band(k, y, r * 1.04, { x, z, wide: 0.02 });
      if (!burst) stand(k, [x * UNIT, 0.56 * UNIT, z * UNIT], [0, 0, 0], () => cone(k, 0, 0.07 * UNIT, 0.09 * UNIT, 'iron'));
    });
    drum(k, [[-0.8, 0.1], [-0.7, 0.14], [0.66, 0.14], [0.78, 0.09]], { n: 8, paint: (b) => (b === 1 ? 'dark' : 'metal') });
    for (const y of [-0.62, 0.62]) C.forEach(([x, z], i) => {
      const [u, v] = C[(i + 1) % 4], P = (a, b, c) => [a * UNIT, b * UNIT, c * UNIT];
      if (y < 0 || i !== 1) pipe(k, P(x, y, z), P(u, y, v), 0.022 * UNIT, { n: 4, paint: 'iron' });
      pipe(k, P(x, y, z), P(0, y, 0), 0.018 * UNIT, { n: 4, paint: 'iron' });
      if (y > 0 && i !== 1) pipe(k, P(x * 1.12, -0.62, z * 1.12), P(x * 1.12, y, z * 1.12), 0.022 * UNIT, { n: 4, paint: 'iron' });
    });
    for (const [x, z] of [[0.36, 0.36], [-0.36, -0.36]]) whip(k, [[0, 0.7, 0], [x * 0.6, 0.72, z * 0.6], [x, 0.62, z]], 0.03);
    whip(k, [[0, -0.7, 0], [0.24, -0.72, -0.24], [0.36, -0.58, -0.36]], 0.03);
    hatch(k, [0, 0.77 * UNIT, 0], 0.08 * UNIT);
  },
};

/** Draws dead satellite `kind` into kit `k`. */
export const drawDeadSatellite = (k, kind) => k.turned(inside, () => DEAD_SATELLITES[kind](k));
