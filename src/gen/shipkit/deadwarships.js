// The dead warships of a wreck field (gen/hulks.js), and the one crashed on a planet (gen/landmarks.js): a ship of either navy, holed and
// burnt, its decks showing in its wounds, whole or in two. Each piece is drawn inside its own chain of balls, R to their radius, along its
// axis with its bow at -z, and nearly fills them: its hull stands about a tenth of a radius under what is hit, and the bottom of a wound a
// quarter. `stripped`: a Reaver has had its armour, its guns and its tower, and its inner hull lies bare.
import { createRng } from '../../core/rng.js';
import { basis } from '../geom.js';
import { hash } from './growparts.js';
import { TAU, block, faces, pipe, plate, run, solid, stand } from './groundparts.js';

export const R = 6;
const STEP = 4; // the rows or columns of plates drawn between two yields: a Reaver strips one in the middle of a fight
const ROWS = 3;     // rows of plates from one ball's middle to the next
const NOSE = 0.88, STERN = 0.6, TORN = 0.54; // how far its hull runs on past the middle of its last ball: a bow, a stern, and a break
const SKIN = 0.98;  // its plates' feet, of the section below: what they rise by is over that
const FLOOR = 0.76; // nothing in a wound lies deeper than this, about: a dark core closes it, so none is a way through
const DECKS = [-0.55, -0.28, 0, 0.28, 0.55];
/** Half of each navy's section, top round the right side to the keel, in radii: the Hegemony's flat deck over a belt, the Compact's steep cheeks over a blade of a keel. */
const HALF = {
  hegemony: [[0, 0.84], [0.38, 0.84], [0.62, 0.67], [0.7, 0.42], [0.9, 0.2], [0.9, -0.16], [0.74, -0.34], [0.64, -0.64], [0.34, -0.85], [0, -0.85]],
  compact: [[0, 0.9], [0.14, 0.9], [0.53, 0.67], [0.86, 0.3], [0.91, 0.08], [0.82, 0.0], [0.82, -0.18], [0.88, -0.24], [0.57, -0.69], [0.16, -0.9], [0, -0.9]],
};
const RING = Object.fromEntries(Object.entries(HALF).map(([side, h]) => [side, [...h, ...h.slice(1, -1).reverse().map(([x, y]) => [-x, y])]]));
/** Each navy's paint, faded; soot, rust and bare metal alike. */
export const PAINTS = {
  hegemony: { body: 0x717a86, patch: 0x616a76, accent: 0x94623e, dark: 0x2c3138, metal: 0x82868b, soot: 0x35302d, iron: 0x6e6a66, keen: 0xa9adb0, lamp: 0xcfe0ea },
  compact: { body: 0xaaa699, patch: 0x9a9a93, accent: 0x3d6488, dark: 0x2b2e33, metal: 0x8e9295, soot: 0x3a3430, iron: 0x7c776f, keen: 0xb9bdc0, lamp: 0xcfe0ea },
};
const turnTo = (a, b) => Math.abs(((a - b + Math.PI * 3) % TAU) - Math.PI);
const deg = (from, to) => (r) => (r.chance(0.5) ? 1 : -1) * r.range(from, to);

/** Where a piece is holed: `z` of its half length, `a` round it from its top, `rz` and `ra` how far along it and round it a hole reaches (radii, radians). */
function woundsOf(r, broken) {
  const great = deg(0.75, 1.75)(r), other = () => -Math.sign(great) * r.range(1, 2.1), at = r.range(-0.35, 0.35);
  const wounds = broken
    ? [{ z: r.range(-0.4, 0.4), a: great, rz: r.range(0.6, 0.85), ra: r.range(0.65, 0.85) }, { z: r.range(-0.6, 0.6), a: other(), rz: r.range(0.45, 0.65), ra: r.range(0.55, 0.7) }]
    : [{ z: at, a: great, rz: r.range(0.9, 1.2), ra: r.range(0.85, 1.05) }, { z: Math.sign(at || 1) * -r.range(0.45, 0.75), a: other(), rz: r.range(0.55, 0.8), ra: r.range(0.6, 0.8) }, { z: r.range(-0.8, 0.8), a: r.range(2.2, 4), rz: r.range(0.35, 0.5), ra: r.range(0.4, 0.55) }];
  return wounds;
}

/**
 * Draws `wreck` ({ seed, pieces }) of `side`'s navy into kit `k`: R units to its balls' radius, about the middle of its first piece, its axes the
 * world's. A piece that is not the last is broken at its stern, one that is not the first at its bow.
 */
export function* drawDeadWarship(k, { seed, pieces }, side, stripped) {
  const r = createRng(seed).fork('wreckage'), mid = (p) => p.centers[0].map((v, i) => (v + p.centers.at(-1)[i]) / 2), home = mid(pieces[0]), { radius } = pieces[0];
  for (const [i, p] of pieces.entries()) {
    const n = p.centers.length, half = Math.hypot(...p.centers[0].map((v, c) => v - p.centers[n - 1][c])) / 2 / p.radius;
    // It lies about level, its deck up, and a little over on one side.
    const [u, v] = basis(p.axis), roll = Math.atan2(u[1], v[1]) + deg(0.05, 0.5)(r), up = u.map((x, c) => x * Math.sin(roll) + v[c] * Math.cos(roll)), a = p.axis;
    const right = [up[1] * a[2] - up[2] * a[1], up[2] * a[0] - up[0] * a[2], up[0] * a[1] - up[1] * a[0]], at = mid(p).map((x, c) => ((x - home[c]) / radius) * R), big = p.radius / radius;
    const broken = pieces.length > 1, plan = { half, bay: (2 * half) / (n - 1), n, side, stripped, seed: r.range(1, 60), wounds: woundsOf(r, broken), bow: i > 0 ? 'broken' : 'whole', stern: i < pieces.length - 1 ? 'broken' : 'whole' };
    for (const draw of hulk(k, plan)) { k.turned(([x, y, z]) => [0, 1, 2].map((c) => at[c] + (right[c] * x + up[c] * y + a[c] * z) * big), draw); yield; }
  }
}

/** One piece, in steps: each a drawing to make. */
function* hulk(k, { half: H, bay: BAY, n, side, wounds, bow, stern, stripped, seed }) {
  const ring = RING[side], m = ring.length, S = (a, b = 0) => hash(a + seed * 17.3, b + seed * 3.1), heg = side === 'hegemony', { fine } = k;
  const z0 = -H - (bow === 'whole' ? NOSE : TORN), z1 = H + (stern === 'whole' ? STERN : TORN);
  const rows = Math.round((z1 - z0) / (BAY / ROWS)), dz = (z1 - z0) / rows, Z = (i) => z0 + i * dz;
  /** `p` pulled inside its balls: `tube`, where any two such points have all between them inside too; `ball`, up to the skin of the nearest. */
  const neck = Math.sqrt(1 - (BAY / 2) ** 2) * 0.998 * R;
  const tube = ([x, y, z]) => {
    const past = Math.max(0, Math.abs(z) - H * R), most = Math.min(neck, Math.sqrt(Math.max(0, (R * 0.995) ** 2 - past ** 2))), d = Math.hypot(x, y);
    return d <= most ? [x, y, z] : [x * (most / d), y * (most / d), z];
  };
  const ball = ([x, y, z]) => {
    const c = (Math.min(n - 1, Math.max(0, Math.round((z / R + H) / BAY))) * BAY - H) * R, d = Math.hypot(x, y, z - c), s = (R * 0.94) / d;
    return s >= 1 ? [x, y, z] : [x * s, y * s, c + (z - c) * s];
  };
  const within = (how, draw) => () => k.turned(how, draw);
  /** The section's size at z: [across, over the middle, under it]. */
  const size = (z) => {
    const f = bow === 'whole' ? Math.max(0, (-H - z) / NOSE) : 0, a = stern === 'whole' ? Math.max(0, (z - H) / STERN) : 0, t = Math.min(1, Math.max(0, (z + H) / (2 * H))); // down its nose, down its stern, and from its bow's ball to its stern's
    if (heg) { // a high forecastle, a low waist, a high stern
      const waist = t > 0.36 && t < 0.6;
      return [(waist ? 0.96 : 1) * (1 - 0.5 * f ** 1.9) * (1 - 0.12 * a), (waist ? 0.93 : 1) * (1 - 0.6 * f ** 1.7) * (1 - 0.15 * a), (t < 0.36 ? 0.96 : 1) * (1 - 0.6 * f ** 1.7) * (1 - 0.15 * a)];
    }
    return [(0.97 + 0.03 * t) * (1 - 0.52 * f ** 1.9) * (1 - 0.12 * a), (0.91 + 0.03 * Math.floor(t * 3.4)) * (1 - 0.5 * f ** 1.8) * (1 - 0.12 * a), (0.97 + 0.03 * t) * (1 - 0.5 * f ** 1.7) * (1 - 0.15 * a)]; // it climbs to its stern in steps
  };
  const at = (z, j, s = SKIN, out = 0) => { const [x, y] = ring[((j % m) + m) % m], [w, t, b] = size(z), l = Math.hypot(x, y) || 1; return [(x * w * s + (x / l) * out) * R, (y * (y > 0 ? t : b) * s + (y / l) * out) * R, z * R]; };
  /** How wide the hull is at height y. */
  const chord = (z, y) => {
    const [w, t, b] = size(z), h = HALF[side], v = y / (y > 0 ? t : b);
    for (let i = 0; i < h.length - 1; i++) if (v <= h[i][1] && v >= h[i + 1][1]) { const f = (h[i][1] - v) / (h[i][1] - h[i + 1][1] || 1); return (h[i][0] + (h[i + 1][0] - h[i][0]) * f) * w; }
    return 0;
  };
  const aim = (j) => { const p = ring[j], q = ring[(j + 1) % m]; return Math.atan2(p[0] + q[0], p[1] + q[1]); };
  /** How far out of the nearest wound a place is: under 1 its plating is gone. */
  const hurt = (z, a, rough = 0) => {
    let d = 9;
    for (const w of wounds) d = Math.min(d, Math.hypot((z - w.z * H) / w.rz, turnTo(a, w.a) / w.ra));
    if (bow === 'broken') d = Math.min(d, 0.55 + (z - z0) / 0.62);
    if (stern === 'broken') d = Math.min(d, 0.55 + (z1 - z) / 0.62);
    return d + rough;
  };
  const cells = [];
  for (let i = 0; i < rows; i++) for (let j = 0; j < m; j++) {
    const z = Z(i + 0.5), d = hurt(z, aim(j), (S(i * 1.7, j * 2.3) - 0.5) * 0.55), cut = stripped && d >= 1 && z > -H - 0.1 && S(Math.floor(i / 4) * 2.9, Math.floor(j / 3) * 6.1) > 0.24;
    cells.push({ d, cut, gone: d < 1 || cut });
  }
  const cell = (i, j) => (i < 0 || i >= rows ? null : cells[i * m + (((j % m) + m) % m)]), gone = (i, j) => cell(i, j)?.gone ?? false, open = (i, j) => (cell(i, j)?.d ?? 9) < 1;
  const stripe = (i, j) => { const z = Z(i + 0.5), up = ring[j][1] > 0.1 && ring[(j + 1) % m][1] > 0.1; return heg ? (j === 4 || j === m - 5) && [0.1, 0.84].some((f) => Math.abs(z - (f * 2 - 1) * H) < BAY * 0.52) : up && [0.2, 0.5, 0.8].some((f) => Math.abs(z - (f * 2 - 1) * H) < dz * 0.6); };

  // Its plating: every plate a slab with a back, burnt round each wound and bent at its edge. From afar, its face alone.
  const backs = [], far = new Map();
  const bent = (i, j) => { const e = [gone(i - 1, j), gone(i + 1, j), gone(i, j - 1), gone(i, j + 1)]; return (di, dj) => ((di ? e[1] : e[0]) || (dj ? e[3] : e[2]) ? (S(i + di, j * 3 + dj) - 0.35) * 0.1 : 0) * (cell(i, j).d < 1.8 ? 1 : 0.2); };
  const whole = (i, j) => i < rows && !gone(i, j) && !stripe(i, j) && cell(i, j).d > 1.9 && ![[-1, 0], [1, 0], [0, 1], [0, -1]].some(([u, v]) => gone(i + u, j + v)) && Z(i + 1) < H + 0.02;
  for (let from = 0; from < m; from += STEP) yield within(tube, () => {
    for (let j = from; j < Math.min(m, from + STEP); j++) for (let i = 0; i < rows;) {
      if (gone(i, j)) { i++; continue; }
      let e = i + 1; // whole plates run two to five rows, their seams nowhere in line; at a wound they are small and burnt
      if (whole(i, j)) { const nose = Z(i + 0.5) < -H, most = nose ? 3 : 2 + Math.floor(S(i * 0.7, j * 3.1) * 4); while (e - i < most && whole(e, j) && (nose ? Z(e + 0.5) < -H : size(Z(e + 0.5))[1] === size(Z(i + 0.5))[1])) e++; }
      const b0 = bent(i, j), b1 = bent(e - 1, j), { d } = cell(i, j);
      const q = [at(Z(i), j + 1, SKIN, b0(0, 1)), at(Z(i), j, SKIN, b0(0, 0)), at(Z(e), j, SKIN, b1(1, 0)), at(Z(e), j + 1, SKIN, b1(1, 1))];
      const tone = S(i * 3.3, j * 1.9), long = (e - i) * dz, wide = Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]) / R, burnt = d + tone * 0.22;
      const paint = burnt < 1.3 ? 'soot' : burnt < 1.48 ? 'dark' : burnt < 1.85 ? 'iron' : stripe(i, j) ? 'accent' : tone > 0.96 ? 'iron' : tone > 0.6 ? 'patch' : 'body';
      const g = Math.min(0.03, 0.01 / wide), h = Math.min(0.03, 0.01 / long);
      if (!fine) { if (!far.has(paint)) far.set(paint, []); far.get(paint).push(q.map(([x, y, z]) => [x * 1.02, y * 1.02, z])); }
      else if (wide > 0.26 && tone < 0.6) { const c = 0.35 + 0.3 * S(i, j * 7); plate(k, q, [g, c - g], [h, 1 - h], { rise: 0.18, slope: 0.07, paint }); plate(k, q, [c + g, 1 - g], [h, 1 - h], { rise: 0.13, slope: 0.07, paint }); }
      else plate(k, q, [g, 1 - g], [h, 1 - h], { rise: 0.13 + tone * 0.08, slope: 0.07, paint });
      if (fine && e - i > 2 && tone > 0.3) { const u = 0.2 + 0.5 * S(j, i * 3), v = 0.15 + 0.6 * S(i, j * 5); plate(k, q.map((p) => p.map((x, c) => (c < 2 ? x * 1.02 : x))), [u, u + 0.14], [v, v + 0.12], { rise: 0.1, slope: 0.05, paint: tone > 0.7 ? 'soot' : 'dark' }); } // a hatch, a vent
      backs.push(q.map((p) => p.map((x, c) => (c < 2 ? x * 0.985 : x))).reverse());
      i = e;
    }
  });
  yield within(tube, () => {
    for (const [paint, list] of far) faces(k, list, paint);
    if (bow === 'whole') faces(k, ring.map((_, j) => [[0, 0, z0 * R], at(z0, j + 1), at(z0, j)]), 'dark'); // its nose, shut behind the ram
    if (fine) { faces(k, backs, 'dark'); faces(k, backs.map((q) => q.toReversed().map(([x, y, z]) => [x * 1.01, y * 1.01, z])), 'dark'); } // (the second lies under its seams)
  });
  if (stripped) for (let from = 0; from < rows; from += STEP) yield within(tube, () => {
    // Under the armour cut away its bare inner hull shows, its frames standing on it, bright where they were cut.
    const bare = { iron: [], dark: [] };
    for (let i = from; i < Math.min(rows, from + STEP); i++) for (let j = 0; j < m; j++) {
      if (open(i, j)) continue;
      const s = 0.945;
      bare[S(i >> 1, j) > 0.3 ? 'dark' : 'iron'].push([at(Z(i), j + 1, s), at(Z(i), j, s), at(Z(i + 1), j, s), at(Z(i + 1), j + 1, s)]);
      if (fine && cell(i, j).cut) for (const e of [0, 1]) if (e ? !gone(i, j + 1) : !gone(i, j - 1) || j % 2 === 0) pipe(k, at(Z(i), j + e, 0.985), at(Z(i + 1), j + e, 0.985), 0.07, { n: 4, paint: 'keen', ends: [false, false] });
    }
    for (const [paint, list] of Object.entries(bare)) faces(k, list, paint);
  });
  // The frames its plates were on: a hoop at every bay's ends and middle and its longitudinals, wherever the plating is off.
  for (let from = 0; from < rows; from += STEP) yield within(tube, () => {
    const list = [], cut = [], to = Math.min(rows, from + STEP);
    for (let i = Math.max(1, from); i < to; i++) {
      if (i % (fine ? 2 : 4)) continue;
      const z = Z(i), t = (i % 4 ? 0.018 : 0.026) * R;
      for (let j = 0; j < m; j++) {
        if (!(gone(i, j) || gone(i - 1, j)) || (Math.min(cell(i, j).d, cell(i - 1, j).d) < 0.6 && S(i, j * 1.3) > 0.3)) continue;
        const o = (s, u) => [at(z, j, s), at(z, j + 1, s)].map(([x, y, w]) => [x, y, w + u]), [a, b] = o(0.985, -t), [c, d] = o(0.985, t), [e, f] = o(0.85, -t), [g, h] = o(0.85, t);
        (cell(i, j).cut || cell(i - 1, j).cut ? cut : list).push([c, d, b, a], [f, e, a, b], [g, h, d, c], [e, f, h, g]);
      }
    }
    faces(k, list, 'metal');
    faces(k, cut, 'keen');
    if (fine) for (let i = from; i < to; i++) for (let j = 0; j < m; j++) if (gone(i, j) && gone(i, j - 1) && S(i * 2.2, j) > 0.35) pipe(k, at(Z(i), j, 0.95), at(Z(i + 1), j, 0.95), 0.1, { n: 4, paint: 'patch', ends: [false, false] });
  });
  // What lies in its wounds: decks, walls and what stood on them, round a dark core.
  const shows = Array.from({ length: rows }, (_, i) => [-1, 0, 1].some((d) => ring.some((_, j) => open(i + d, j)))), floor = (z, a) => Math.min(FLOOR, 0.94 * Math.hypot(...at(z, a).slice(0, 2)) / R);
  yield within(tube, () => {
    for (let i = 0; i < rows; i++) {
      if (!shows[i] || shows[i - 1]) continue;
      let e = i;
      while (shows[e + 1]) e++;
      const from = i === 0 && bow === 'broken' ? Z(0.6) : Z(i), to = e === rows - 1 && stern === 'broken' ? Z(rows - 0.6) : Z(e + 1), steps = Math.max(1, Math.round((e - i) / 3));
      solid(k, Array.from({ length: steps + 1 }, (_, s) => { const z = from + ((to - from) * s) / steps; return ring.map(([x, y], j) => { const f = floor(z, j) / Math.hypot(x, y); return [x * f * R, y * f * R, z * R]; }); }), { paint: (b, j) => (S(b + i, j) > 0.6 ? 'dark' : 'soot'), ends: ['soot', 'soot'] });
    }
  });
  const run4 = 2 + (S(5) > 0.5 ? 1 : 0);
  for (let from = 0; from < rows; from += STEP) yield within(tube, () => {
    for (let i = from; i < Math.min(rows, from + STEP); i++) {
      if (!shows[i]) continue;
      const z = Z(i + 0.5), end = (bow === 'broken' && i === 0) || (stern === 'broken' && i === rows - 1), way = i === 0 ? -1 : 1;
      DECKS.forEach((y, l) => {
        const top = DECKS[l + 1] ?? 0.76, tall = (top - y) * R, mean = (y + top) / 2;
        for (const s of [-1, 1]) {
          const w = chord(z, y) * 0.95, w2 = Math.min(w, chord(z, Math.min(top, 0.78)) * 0.94), near = hurt(z, s * Math.atan2(w, y));
          if (near > 1.5 && !end) continue;
          const room = Math.floor((i + l) / run4), kind = S(room * 1.9, l * 3 + s), rough = near < 0.8 ? S(i * 1.3, l + s) : 0.1, long = (end ? 0.6 + 1.1 * S(l, s + 3) : 1) * dz, put = z + (end ? (way * (long - dz)) / 2 : 0);
          const deep = Math.max(w - 0.13 * rough, Math.sqrt(Math.max(0.05, FLOOR ** 2 - y * y)) + 0.04), wall = Math.min(w2 - 0.02, Math.sqrt(Math.max(0.03, (FLOOR + 0.14 * S(room * 4.1, l * 3 + s)) ** 2 - mean * mean)));
          if (fine || i % 2 === 0) block(k, [(deep - 0.2) * R, 0.035 * R, (fine ? long : 2 * dz) * R], [s * (0.2 + deep) * 0.5 * R, y * R, put * R], { paint: S(i, l * 2 + s) > 0.8 ? 'soot' : 'metal' });
          if (wall > 0.25 && kind > 0.18) block(k, [(wall - 0.2) * R, tall, dz * R * 0.99], [s * (0.2 + wall) * 0.5 * R, y * R, z * R], { paint: ['patch', 'body', 'iron', 'body', 'dark', 'patch'][Math.floor(kind * 6)] });
          if (!fine) continue;
          if ((i + l) % run4 === 0) block(k, [(w2 - 0.24) * R, tall, 0.03 * R], [s * (0.2 + w2 - 0.04) * 0.5 * R, y * R, (z - dz / 2) * R], { paint: 'patch' }); // a bulkhead
          if (wall < 0.3) continue;
          const x = s * wall * R, what = S(i * 5.3, l * 7 + s), stood = (box, dx, dy, paint) => block(k, box, [x + s * dx, y * R + dy, z * R], { paint });
          if (what > 0.8) stood([0.3, tall * 0.62, 0.75], 0.02, 0.2, 'soot'); // a door, dark
          else if (what > 0.6) stood([0.9, tall * 0.5, 1.0], 0.3, 0.1, kind > 0.4 ? 'accent' : 'iron'); // stores, a machine
          else if (what > 0.48) pipe(k, [x + s * 0.25, y * R + tall * 0.75, (z - dz * 0.7) * R], [x + s * 0.25, y * R + tall * 0.75, (z + dz * 0.7) * R], 0.17, { n: 5, paint: 'metal' });
          else if (what > 0.44) stood([0.12, 0.16, 0.8], 0.03, tall * 0.7, 'lamp'); // one lamp still lit
          else if (what > 0.34) run(k, [[x + s * 0.1, y * R + tall * 0.95, z * R], [x + s * 0.7, y * R + tall * 0.5, (z + 0.03) * R], [x + s * 0.9, y * R - tall * 0.25, (z + 0.05) * R]], 0.05, { paint: 'dark' }); // a cable hanging out
        }
      });
      // Under its deck and over its keel: joists, and what was hung between them.
      for (let j = 0; j < m; j++) {
        const [a, b] = [at(Z(i), j, 0.87), at(Z(i + 1), j + 1, 0.87)], up = Math.abs(Math.cos(aim(j)));
        if (!open(i, j) || up < 0.8 || S(i * 3.7, j) < 0.35) continue;
        block(k, [(0.5 + 0.5 * S(j, i)) * Math.abs(a[0] - b[0]), 0.9, dz * R * (0.5 + 0.4 * S(i, j * 2))], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - (a[1] > 0 ? 0.55 : 0.35), z * R], { paint: ['iron', 'dark', 'patch', 'soot'][Math.floor(S(i, j * 5.1) * 4)] });
      }
    }
  });
  yield within(tube, () => {
    // Torn ends: its beams and pipes run on out of a break.
    for (const [on, z, way] of [[bow === 'broken', z0, -1], [stern === 'broken', z1, 1]]) if (on) for (let i = 0; i < (fine ? 22 : 8); i++) {
      const a = i * 2.4, q = 0.2 + 0.6 * S(i, 5), p = [Math.sin(a) * q, Math.cos(a) * q], l = 0.14 + 0.32 * S(i, 8), b = (S(i, 9) - 0.5) * 0.24;
      run(k, [[p[0] * R, p[1] * R, (z - way * 0.3) * R], [p[0] * R, p[1] * R, z * R], [(p[0] + b * 0.4) * R, (p[1] + b * 0.6) * R, (z + way * l * 0.6) * R], [(p[0] + b) * R, (p[1] + b * 1.4) * R, (z + way * l) * R]], 0.05 + 0.12 * S(i, 2), { paint: ['metal', 'soot', 'patch'][i % 3], ends: [false, true] });
    }
  });
  if (stern === 'whole') yield within(ball, () => engines(k, H, heg));
  if (bow === 'whole') yield within(ball, () => prow(k, H, heg));
  if (!stripped) yield within(ball, () => fittings(k, { H, BAY, heg, S, size, hurt }));
}

/** Its dead engines: a plate shut across the stern and the bells in it, one torn off. */
function engines(k, H, heg) {
  const z = H + STERN, q = [[-0.66, 0.5], [0.66, 0.5], [0.76, 0], [0.56, -0.56], [-0.56, -0.56], [-0.76, 0]], N = k.fine ? 14 : 6;
  solid(k, [[z - 0.1, 1], [z + 0.03, 0.96]].map(([w, s]) => q.map(([x, y]) => [x * s * R, y * s * R, w * R])), { paint: 'dark', ends: [null, 'dark'] });
  const bells = heg ? [[-0.4, 0.14, 0.2], [0.4, 0.14, 0.2], [0, 0.14, 0.22], [-0.24, -0.26, 0.15], [0.24, -0.26, 0.15]] : [[0, 0.06, 0.32], [-0.46, 0, 0.17], [0.46, 0, 0.17], [0, -0.38, 0.13]];
  bells.forEach(([x, y, r], i) => {
    if (i === 3) { pipe(k, [x * R, y * R, z * R], [x * R, y * R, (z + 0.08) * R], r * R * 0.6, { n: 8, paint: 'soot' }); return; } // torn off
    const c = (r2) => Array.from({ length: N }, (_, j) => { const a = (j / N) * TAU; return heg ? [Math.max(-0.82, Math.min(0.82, Math.sin(a) * 1.1)) * r2, Math.max(-0.82, Math.min(0.82, Math.cos(a) * 1.1)) * r2] : [Math.sin(a) * r2, Math.cos(a) * r2]; });
    const bore = [[0, 0.7], [0.1, 0.8], [0.2, 0.94], [0.3, 1], [0.3, 0.86], [0.16, 0.7], [0.06, 0.5]].map(([d, s]) => c(r * s).map(([u, v]) => [(x + u) * R, (y + v) * R, (z + d) * R]));
    solid(k, bore.slice(0, 4), { paint: (b) => (b === 2 ? 'metal' : b ? 'patch' : 'dark'), ends: [null, null] });
    solid(k, bore.slice(3), { paint: 'soot', ends: [null, 'soot'], bore: [1, 2] });
  });
}
/** Its bow: the Hegemony's split ram, the Compact's blade. */
function prow(k, H, heg) {
  const z = -H;
  if (heg) for (const s of [-1, 1]) solid(k, [[-0.42, 0.1, 0.36, 0.4], [-0.74, 0.08, 0.24, 0.3], [-0.95, 0.03, 0.08, 0.11]].map(([d, w, t, b]) => [[0.16 - w, t], [0.16 + w, t], [0.16 + w, -b], [0.16 - w, -b]].map(([x, y]) => [s * x * R, (y - 0.04) * R, (z + d) * R])), { paint: (b, i) => (i === 0 ? 'accent' : 'dark'), ends: [null, 'metal'] });
  else solid(k, [[-0.3, 0.09, 0.84, 0.8], [-0.62, 0.07, 0.6, 0.55], [-0.95, 0.025, 0.2, 0.18]].map(([d, w, t, b]) => [[-w, t], [w, t], [w, -b], [-w, -b]].map(([x, y]) => [x * R, y * R, (z + d) * R])), { paint: (b) => (b ? 'accent' : 'patch'), ends: [null, 'metal'] });
}
/** Its tower, guns, masts and dark hangar doors, those a wound took left out. */
function fittings(k, { H, BAY, heg, S, size, hurt }) {
  const deck = heg ? 0.84 : 0.9, on = (f) => Math.round((f * H + H) / BAY) * BAY - H, taken = []; // each over the middle of a ball, where there is the most room
  const free = (z) => { const ok = hurt(z, 0) > 1.15 && !taken.some((t) => Math.abs(t - z) < 0.5); if (ok) taken.push(z); return ok; };
  const seat = (z) => (deck * SKIN * size(z)[1] + 0.005) * R, tower = on(0.45);
  if (free(tower)) { // the bridge, its windows dark
    const y = seat(tower), w = heg ? [3.6, 2.7, 1.8] : [2.2, 1.7, 1.1], h = (5.85 - y) / 1.32;
    [[0, 0.55], [0.55, 0.43], [0.98, 0.34]].forEach(([up, t], i) => {
      const long = (heg ? 4.6 : 3.4) - i * (heg ? 1.3 : 0.9), z = tower * R + i * 0.3;
      block(k, [w[i], t * h, long], [0, y + up * h, z], { paint: i === 1 ? 'patch' : 'body', top: [0.86, 0.9] });
      if (!k.fine) return;
      block(k, [w[i] * 0.9, 0.13, 0.1], [0, y + (up + t * 0.4) * h, z - long / 2 + 0.1], { paint: 'soot' });
      for (const s of [-1, 1]) block(k, [0.1, 0.12, long * 0.7], [s * (w[i] * 0.47 - 0.02), y + (up + t * 0.4) * h, z], { paint: 'soot' });
    });
    if (k.fine) run(k, [[0.4, y + 0.6 * h, tower * R + 1.4], [0.9, y + 0.9 * h, tower * R + 2.0], [1.7, y + 0.5 * h, tower * R + 2.8]], 0.07, { paint: 'metal' }); // a mast bent over
  }
  [-0.75, -0.38, 0, 0.86].forEach((f, i) => {
    const z = on(f);
    if (!free(z)) return;
    const y = seat(z);
    block(k, [2.5, 0.26, heg ? 2.5 : 2.2], [0, y - 0.06, z * R], { paint: 'dark' });
    stand(k, [0, y + 0.12, z * R], [0, [0.5, -0.9, 0.2, 2.6][i], i === 1 ? 0.16 : 0], () => {
      block(k, [1.9, 0.75, 2.2], [0, 0, 0.1], { paint: i === 1 ? 'soot' : 'body', top: [0.72, 0.62], cut: 0.12, shift: [0, 0.2] });
      for (const s of [-1, 1]) if (!(i === 1 && s > 0)) pipe(k, [s * 0.45, 0.36, -0.7], [s * 0.45, 0.36 - (i === 1 ? 0.25 : 0), heg ? -3.1 : -1.9], 0.17, { n: k.fine ? 6 : 4, paint: 'dark' });
    });
  });
  if (!k.fine) return;
  // What stands about its deck: lockers, vents, and a pair of pipes from end to end.
  for (let i = 0; i < 2 * H / 0.21; i++) {
    const z = -H + 0.1 + i * 0.21, s = i % 2 ? 1 : -1, x = s * (heg ? 0.18 + 0.16 * S(i, 21) : 0.06), y = seat(z);
    if (S(i, 22) < 0.35 || hurt(z, 0) < 1.3 || taken.some((t) => Math.abs(t - z) < 0.3)) continue;
    block(k, [0.35 + 0.5 * S(i, 23), 0.25 + 0.3 * S(i, 24), 0.4 + 0.7 * S(i, 25)], [x * R, y + 0.08, z * R], { paint: ['patch', 'dark', 'iron', 'body'][Math.floor(S(i, 26) * 4)], top: [0.8, 0.85] });
  }
  if (heg) for (const s of [-1, 1]) for (let i = 0; i < 2 * H / 0.4; i++) { const z = -H + i * 0.4; if (hurt(z, s * 0.4) > 1.25 && hurt(z + 0.4, s * 0.4) > 1.25 && z + 0.4 < H) pipe(k, [s * 0.36 * R, seat(z) + 0.12, z * R], [s * 0.36 * R, seat(z + 0.4) + 0.12, (z + 0.4) * R], 0.09, { n: 5, paint: 'dark', ends: [false, false] }); }
  for (const s of [-1, 1]) for (const f of [-0.55, -0.18, 0.2, 0.6]) { // doors in its flanks
    const z = f * H;
    if (hurt(z, s * 1.5) < 1.35) continue;
    k.turned(([u, v, w]) => [s * ((heg ? 0.86 : 0.8) * R + u), v + (heg ? 0.75 : 0.1), z * R + w], () => {
      block(k, [0.55, 1.5, 1.7], [-0.05, -0.75, 0], { paint: heg ? 'accent' : 'metal' });
      block(k, [0.62, 1.2, 1.35], [0, -0.6, 0], { paint: 'soot' });
      if (S(f * 9, s) > 0.4) block(k, [0.7, 0.55, 1.35], [0, 0.05, 0], { paint: 'patch' }); // a door half down
    });
  }
}
