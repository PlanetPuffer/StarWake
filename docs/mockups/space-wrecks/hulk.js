// Rough dead warships for the wreck field, each drawn inside the sim's own chain of spheres (gen/hulks.js): one piece of
// `n` spheres, their centres 0.8 of a radius apart along z, the bow at -z. Everything is pulled inside the spheres as it is
// put down (`within`), so nothing drawn can stick out of what is hit. Drawn R to a radius.
import { hash } from '../../../src/gen/shipkit/growparts.js';
import { block, faces, pipe, plate, run, solid, stand } from '../../../src/gen/shipkit/groundparts.js';
import { HULK_SPACING } from '../../../src/gen/hulks.js';

export const R = 6;
const BAY = HULK_SPACING, ROWS = 3; // rows of plates to a bay
const TAU = Math.PI * 2;
export const halfOf = (n) => ((n - 1) / 2) * BAY;

/** Half of each navy's section, top round the right side to the keel, in radii: the Hegemony's flat deck over a belt, the Compact's steep cheeks over a blade of a keel. */
const HALF = {
  hegemony: [[0, 0.7], [0.34, 0.7], [0.5, 0.6], [0.62, 0.36], [0.9, 0.24], [0.92, -0.12], [0.66, -0.3], [0.58, -0.62], [0.36, -0.86], [0, -0.86]],
  compact: [[0, 0.88], [0.15, 0.87], [0.4, 0.58], [0.9, 0.24], [0.92, 0.1], [0.68, 0.04], [0.68, -0.14], [0.86, -0.24], [0.52, -0.66], [0.16, -0.87], [0, -0.88]],
};
const ringOf = (side) => { const h = HALF[side]; return [...h, ...h.slice(1, -1).reverse().map(([x, y]) => [-x, y])]; };
export const PAINTS = {
  hegemony: { body: 0x5a626d, patch: 0x4e5661, accent: 0x80573a, dark: 0x23272d, metal: 0x82868b, soot: 0x211f1e, glass: 0x0c0f14, iron: 0x6e6a66, lamp: 0xcfe0ea },
  compact: { body: 0xaaa699, patch: 0x9a9a93, accent: 0x3d6488, dark: 0x2b2e33, metal: 0x8e9295, soot: 0x2a2624, glass: 0x0c0f14, iron: 0x7c776f, lamp: 0xcfe0ea },
};

/** `p` (kit units) pulled inside the nearest of `n` spheres. */
const within = (n) => ([x, y, z]) => {
  const h = halfOf(n), i = Math.min(n - 1, Math.max(0, Math.round((z / R + h) / BAY))), c = (i * BAY - h) * R, d = Math.hypot(x, y, z - c), most = R * 0.985;
  return d <= most ? [x, y, z] : [x * (most / d), y * (most / d), c + (z - c) * (most / d)];
};

/**
 * One piece: `wounds` ([{ z (of its half length), a (radians from the top, right about), rz, ra (its reach along and round, radii and radians) }]);
 * `bow` and `stern` 'whole' or 'broken'; `skin` how much of the plating is left where there is no wound (1 all); `stripped`: its outer
 * plates cut away in squares, bright at the cut; `dress` false: no guns nor tower.
 */
export function hulk(k, { n, side, wounds = [], bow = 'whole', stern = 'whole', skin = 1, stripped = false, seed = 1, dress = true, open = null, bones = false }) {
  const H = halfOf(n), ring = ringOf(side), m = ring.length, S = (a, b = 0) => hash(a + seed * 17.3, b + seed * 3.1), heg = side === 'hegemony';
  const z0 = -H - (bow === 'whole' ? 0.86 : 0.42), z1 = H + (stern === 'whole' ? 0.4 : 0.42);
  const rows = Math.round((z1 - z0) / (BAY / ROWS)), dz = (z1 - z0) / rows, Z = (i) => z0 + i * dz;
  /** The section's size at z: [across, over the middle, under it]. */
  const size = (z) => {
    const f = bow === 'whole' ? Math.max(0, (-H - z) / 0.86) : 0, a = stern === 'whole' ? Math.max(0, (z - H) / 0.4) : 0; // 0 to 1 down its nose, down its stern
    const u = (z + H) / (2 * H), t = Math.min(1, Math.max(0, u)); // 0 at its bow's sphere, 1 at its stern's
    if (heg) { // a high forecastle, a low waist, a high stern
      const up = t < 0.36 ? 0.94 : t < 0.6 ? 0.78 : 0.96, wide = t > 0.36 && t < 0.6 ? 0.9 : 1;
      return [wide * (1 - 0.62 * f ** 1.25) * (1 - 0.1 * a), up * (1 - 0.7 * f) * (1 - 0.2 * a), (t < 0.36 ? 0.86 : 1) * (1 - 0.7 * f) * (1 - 0.2 * a)];
    }
    const up = 0.76 + 0.1 * Math.floor(t * 3.4); // it climbs to its stern in steps
    return [(0.86 + 0.14 * t) * (1 - 0.7 * f ** 1.1) * (1 - 0.12 * a), up * (1 - 0.6 * f) * (1 - 0.12 * a), (0.88 + 0.12 * t) * (1 - 0.62 * f ** 0.9) * (1 - 0.2 * a)];
  };
  const at = (z, j, s = 1, out = 0) => { const [x, y] = ring[((j % m) + m) % m], [w, t, b] = size(z), l = Math.hypot(x, y) || 1; return [x * w * s + (x / l) * out, y * (y > 0 ? t : b) * s + (y / l) * out, z].map((v) => v * R); };
  const chord = (z, y) => { // how wide the hull is at height y
    const [w, t, b] = size(z), h = HALF[side], v = y / (y > 0 ? t : b);
    for (let i = 0; i < h.length - 1; i++) if (v <= h[i][1] && v >= h[i + 1][1]) { const f = (h[i][1] - v) / (h[i][1] - h[i + 1][1] || 1); return (h[i][0] + (h[i + 1][0] - h[i][0]) * f) * w; }
    return 0;
  };
  const aim = (j) => { const p = ring[j], q = ring[(j + 1) % m]; return Math.atan2(p[0] + q[0], p[1] + q[1]); };
  const turnTo = (a, b) => Math.abs(((a - b + Math.PI * 3) % TAU) - Math.PI);
  /** How far out of the nearest wound a place is: under 1 it is gone. */
  const hurt = (z, a, rough = 0) => {
    let d = 9;
    for (const w of wounds) d = Math.min(d, Math.hypot((z - w.z * H) / w.rz, turnTo(a, w.a) / w.ra));
    if (bow === 'broken') d = Math.min(d, 0.55 + (z - z0) / 0.62);
    if (stern === 'broken') d = Math.min(d, 0.55 + (z1 - z) / 0.62);
    return d + rough;
  };
  const cells = [];
  for (let i = 0; i < rows; i++) for (let j = 0; j < m; j++) {
    const z = Z(i + 0.5), a = aim(j), d = hurt(z, a, (S(i * 1.7, j * 2.3) - 0.5) * 0.55), clump = S(Math.floor(i / 3) * 5.1, Math.floor(j / 2) * 3.7) * 0.7 + S(i, j * 9.1) * 0.3;
    const cut = stripped && z > -H - 0.1 && S(Math.floor(i / 4) * 2.9, Math.floor(j / 3) * 6.1) > 0.24;
    const side1 = open && z > -H - 0.15 && z < H + 0.1 && turnTo(a, open.a) + (S(i * 0.9, j) - 0.5) * 0.25 < open.ra;
    cells.push({ i, j, d, cut, gone: d < 1 || clump > skin || cut || side1 });
  }
  const cell = (i, j) => (i < 0 || i >= rows ? null : cells[i * m + (((j % m) + m) % m)]), gone = (i, j) => cell(i, j)?.gone ?? false;

  const stripe = (i, j) => { const z = Z(i + 0.5), up = ring[j][1] > 0.1 && ring[(j + 1) % m][1] > 0.1; return heg ? (j === 4 || j === m - 5) && [0.1, 0.84].some((f) => Math.abs(z - (f * 2 - 1) * H) < BAY * 0.52) : up && [0.2, 0.5, 0.8].some((f) => Math.abs(z - (f * 2 - 1) * H) < dz * 0.6); };
  /** Its decks and rooms behind, a dark box at the heart, so that no wound looks like a way through. */
  function rooms() {
    const levels = [-0.62, -0.34, -0.04, 0.24, 0.5], run4 = open ? 3 : 2;
    for (let i = 0; i < rows; i++) {
      if (![-1, 0, 1].some((d) => ring.some((_, j) => gone(i + d, j) && !cell(i + d, j)?.cut))) continue;
      const z = Z(i + 0.5), end = (bow === 'broken' && i === 0) || (stern === 'broken' && i === rows - 1);
      levels.forEach((y, l) => {
        const top = levels[l + 1] ?? 0.72;
        for (const s of [-1, 1]) {
          const w = chord(z, y) * 0.94, w2 = Math.min(w, chord(z, Math.min(top, 0.74)) * 0.92);
          if (w < 0.12 || w2 < 0.1) continue;
          const room = Math.floor((i + l) / run4), kind = S(room * 1.9, l * 3 + s), hall = kind > 0.72; // some are open to the deck over them
          const bite = hurt(z, s * Math.atan2(w, y)) < 0.8 ? S(i * 1.3, l + s) * 0.3 : open ? S(i * 1.3, l + s) * 0.07 : 0.02, deep = w - bite, long = (end ? 0.4 + 0.6 * S(l, s + 3) : 1) * dz;
          if (!(S(Math.floor((i + l - 1) / run4) * 1.9, (l - 1) * 3 + s) > 0.72 && l)) block(k, [deep * R, 0.035 * R, long * R], [(s * deep * R) / 2, y * R, z * R], { paint: S(i, l * 2 + s) > 0.8 ? 'soot' : 'metal' });
          const wall = Math.min(w2, deep) * (hall ? 0.42 : 0.5 + 0.34 * S(room * 4.1, l * 3 + s)), x = s * wall * R, tall = (top - y) * R;
          block(k, [wall * R, tall, dz * R * 0.99], [x / 2, y * R, z * R], { paint: ['patch', 'dark', 'iron', 'body', 'dark'][Math.floor(kind * 5)] });
          if ((i + l) % run4 === 0) block(k, [deep * 0.95 * R, tall, 0.03 * R], [(s * deep * 0.95 * R) / 2, y * R, (z - dz / 2) * R], { paint: 'patch' }); // a bulkhead
          if (!k.fine) continue;
          const what = S(i * 5.3, l * 7 + s), put = (size3, dx, dy, paint) => block(k, size3, [x + s * dx, y * R + dy, z * R], { paint });
          if (what > 0.78) put([0.3, tall * 0.62, 0.75], 0.02, 0.2, 'glass'); // a door, dark
          else if (what > 0.6) put([0.9, tall * 0.5, 1.0], 0.3, 0.2, kind > 0.4 ? 'accent' : 'iron'); // stores, a machine
          else if (what > 0.5) pipe(k, [x + s * 0.3, y * R + tall * 0.75, (z - dz / 2) * R], [x + s * 0.3, y * R + tall * 0.75, (z + dz / 2) * R], 0.17, { n: 5, paint: 'metal' });
          else if (what > 0.46) put([0.12, 0.16, 0.8], 0.03, tall * 0.7, 'lamp'); // one lamp still lit
        }
      });
    }
  }

  k.turned(within(n), () => {
    // Its plating: every plate a slab with a back, burnt round each wound and bent at its edge.
    const backs = [], bent = (i, j) => { const e = [gone(i - 1, j), gone(i + 1, j), gone(i, j - 1), gone(i, j + 1)]; return (di, dj) => ((di ? e[1] : e[0]) || (dj ? e[3] : e[2]) ? (S(i + di, j * 3 + dj) - 0.35) * 0.1 : 0) * (cell(i, j).d < 1.8 ? 1 : 0.2); };
    const whole = (i, j) => i < rows && !gone(i, j) && !stripe(i, j) && cell(i, j).d > 1.9 && ![[-1, 0], [1, 0], [0, 1], [0, -1]].some(([u, v]) => gone(i + u, j + v)) && Z(i + 1) < H + 0.02;
    for (let j = 0; j < m; j++) for (let i = 0; i < rows;) {
      if (gone(i, j)) { i++; continue; }
      // Whole plates run two to five rows, their seams nowhere in line; at a wound they are small and burnt.
      let e = i + 1;
      if (whole(i, j)) { const nose = Z(i + 0.5) < -H, most = nose ? 3 : 2 + Math.floor(S(i * 0.7, j * 3.1) * 4); while (e - i < most && whole(e, j) && (nose ? Z(e + 0.5) < -H : size(Z(e + 0.5))[1] === size(Z(i + 0.5))[1])) e++; }
      const b0 = bent(i, j), b1 = bent(e - 1, j), { d } = cell(i, j);
      const q = [at(Z(i), j + 1, 1, b0(0, 1)), at(Z(i), j, 1, b0(0, 0)), at(Z(e), j, 1, b1(1, 0)), at(Z(e), j + 1, 1, b1(1, 1))];
      const tone = S(i * 3.3, j * 1.9), long = (e - i) * dz, wide = Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]) / R;
      const burnt = d + tone * 0.22, paint = burnt < 1.4 ? 'soot' : burnt < 1.62 ? 'dark' : burnt < 1.95 ? 'iron' : stripe(i, j) ? 'accent' : tone > 0.96 ? 'iron' : tone > 0.6 ? 'patch' : 'body';
      const g = Math.min(0.03, 0.01 / wide), h = Math.min(0.03, 0.01 / long);
      if (k.fine && wide > 0.26 && tone < 0.6) { const c = 0.35 + 0.3 * S(i, j * 7); plate(k, q, [g, c - g], [h, 1 - h], { rise: 0.18, slope: 0.07, paint }); plate(k, q, [c + g, 1 - g], [h, 1 - h], { rise: 0.13, slope: 0.07, paint }); }
      else plate(k, q, [g, 1 - g], [h, 1 - h], { rise: 0.13 + tone * 0.08, slope: 0.07, paint });
      if (k.fine && e - i > 2 && tone > 0.3) { const u = 0.2 + 0.5 * S(j, i * 3), v = 0.15 + 0.6 * S(i, j * 5); plate(k, q.map((p) => p.map((x, c) => (c < 2 ? x * 1.02 : x))), [u, u + 0.14], [v, v + 0.12], { rise: 0.1, slope: 0.05, paint: tone > 0.7 ? 'soot' : 'dark' }); } // a hatch, a vent
      backs.push(q.map((p) => p.map((v, c) => (c < 2 ? v * 0.985 : v))).reverse());
      i = e;
    }
    faces(k, backs, 'dark');
    // Stripped: under the armour cut away its bare inner hull shows, its frames standing on it.
    if (stripped) for (const { i, j, cut, d } of cells) if (cut && d >= 1) { const q = [at(Z(i), j + 1, 0.93), at(Z(i), j, 0.93), at(Z(i + 1), j, 0.93), at(Z(i + 1), j + 1, 0.93)]; faces(k, [q], S(i, j) > 0.55 ? 'iron' : 'metal'); for (const [near, u, v] of [[[i, j - 1], 1, 2], [[i, j + 1], 0, 3]]) if (!gone(...near)) pipe(k, at(Z(u < 4 ? i : i), j + (u === 1 ? 0 : 1), 1.012), at(Z(i + 1), j + (v === 2 ? 0 : 1), 1.012), 0.07, { n: 4, paint: 'keen', ends: [false, false] }); }
    // The frame under it: a hoop at every bay's ends and middle, its longitudinals, wherever the plating is off.
    const every = open ? 4 : 2, thick = bones ? 0.05 : 0.026, deepIn = bones ? 0.78 : 0.85;
    for (let i = 1; i < rows; i++) {
      if (i % every) continue;
      const z = Z(i), t = i % (every * 2) ? thick * 0.7 : thick, list = [];
      for (let j = 0; j < m; j++) {
        if (!(gone(i, j) || gone(i - 1, j)) || (Math.min(cell(i, j).d, cell(i - 1, j).d) < 0.6 && S(i, j * 1.3) > 0.3) || (open && i % 8 === 4 && S(i, j) > 0.4)) continue;
        const o = (s, u) => [at(z, j, s), at(z, j + 1, s)].map(([x, y, w]) => [x, y, w + u * R]);
        const [a, b] = o(0.985, -t), [c, d] = o(0.985, t), [e, f] = o(deepIn, -t), [g, h] = o(deepIn, t);
        list.push([a, b, d, c], [b, a, e, f], [c, d, h, g], [g, h, f, e]);
      }
      faces(k, list, bones ? 'iron' : 'metal');
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < m; j++) if (gone(i, j) && gone(i, j - 1) && S(i * 2.2, j) > (open ? 0.75 : 0.35) && (!bones || j % 2)) pipe(k, at(Z(i), j, 0.95), at(Z(i + 1), j, 0.95), 0.1, { n: 4, paint: 'patch', ends: [false, false] });
    if (bones) guts(k, { H, S }); else if (!stripped) rooms();
    else if (wounds.length) rooms();
    // Torn ends: its beams and pipes run on out of a break.
    for (const [on, z, way] of [[bow === 'broken', z0, -1], [stern === 'broken', z1, 1]]) if (on) for (let i = 0; i < 16; i++) {
      const a = i * 2.4, r = 0.25 + 0.55 * S(i, 5), p = [Math.sin(a) * r * 0.9, Math.cos(a) * r * 0.85], l = 0.12 + 0.3 * S(i, 8), b = (S(i, 9) - 0.5) * 0.24;
      run(k, [[p[0] * R, p[1] * R, (z - way * 0.3) * R], [p[0] * R, p[1] * R, z * R], [(p[0] + b * 0.4) * R, (p[1] + b * 0.6) * R, (z + way * l * 0.6) * R], [(p[0] + b) * R, (p[1] + b * 1.4) * R, (z + way * l) * R]], 0.05 + 0.1 * S(i, 2), { paint: ['metal', 'soot', 'patch'][i % 3], ends: [false, true] });
    }
    if (stern === 'whole') engines(k, H, heg, S);
    if (bow === 'whole') prow(k, H, heg);
    if (dress && !stripped) fittings(k, { H, heg, S, size, hurt });
  });
}

/** Its dead engines: a plate shut across the stern and the bells in it, one torn off. */
function engines(k, H, heg, S) {
  const z = H + 0.4;
  const q = [[-0.62, 0.42], [0.62, 0.42], [0.7, 0], [0.5, -0.5], [-0.5, -0.5], [-0.7, 0]];
  solid(k, [[z - 0.1, 1], [z + 0.03, 0.96]].map(([w, s]) => q.map(([x, y]) => [x * s * R, y * s * R, w * R])), { paint: 'dark', ends: [null, 'dark'] });
  const bells = heg ? [[-0.4, 0.14, 0.2], [0.4, 0.14, 0.2], [0, 0.14, 0.22], [-0.24, -0.26, 0.15], [0.24, -0.26, 0.15]] : [[0, 0.06, 0.32], [-0.46, 0, 0.17], [0.46, 0, 0.17], [0, -0.38, 0.13]];
  bells.forEach(([x, y, r], i) => {
    if (i === 3) { pipe(k, [x * R, y * R, z * R], [x * R, y * R, (z + 0.08) * R], r * R * 0.6, { n: 8, paint: 'soot' }); return; } // torn off
    const rows = [[0, 0.7], [0.1, 0.8], [0.2, 0.94], [0.3, 1], [0.3, 0.86], [0.16, 0.7], [0.06, 0.5]], c = (r2) => Array.from({ length: k.fine ? 14 : 8 }, (_, j) => { const a = (j / (k.fine ? 14 : 8)) * TAU; return heg ? [Math.max(-0.82, Math.min(0.82, Math.sin(a) * 1.1)) * r2, Math.max(-0.82, Math.min(0.82, Math.cos(a) * 1.1)) * r2] : [Math.sin(a) * r2, Math.cos(a) * r2]; });
    const bore = rows.map(([d, s]) => c(r * s).map(([u, v]) => [(x + u) * R, (y + v) * R, (z + d) * R]));
    solid(k, bore.slice(0, 4), { paint: (b) => (b === 2 ? 'metal' : b ? 'patch' : 'dark'), ends: [null, null] });
    solid(k, bore.slice(3), { paint: 'soot', ends: [null, 'soot'], bore: [0, 1, 2] });
  });
}
/** Its bow: the Hegemony's split ram, the Compact's blade. */
function prow(k, H, heg) {
  const z = -H;
  if (heg) for (const s of [-1, 1]) solid(k, [[-0.42, 0.1, 0.3, 0.36], [-0.74, 0.08, 0.2, 0.26], [-0.93, 0.03, 0.07, 0.1]].map(([d, w, t, b]) => [[0.16 - w, t], [0.16 + w, t], [0.16 + w, -b], [0.16 - w, -b]].map(([x, y]) => [s * x * R, (y - 0.04) * R, (z + d) * R])), { paint: (b, i) => (i === 0 ? 'accent' : 'dark'), ends: [null, 'metal'] });
  else solid(k, [[-0.3, 0.09, 0.84, 0.8], [-0.62, 0.07, 0.6, 0.55], [-0.95, 0.025, 0.2, 0.18]].map(([d, w, t, b]) => [[-w, t], [w, t], [w, -b], [-w, -b]].map(([x, y]) => [x * R, y * R, (z + d) * R])), { paint: (b, i) => (b ? 'accent' : 'patch'), ends: [null, 'metal'] });
}
/** Its tower, guns, masts and dark hangar doors, those a wound took left out. */
function fittings(k, { H, heg, S, size, hurt }) {
  const G = 1.3, deck = heg ? 0.69 : 0.87, spots = heg ? [-0.78, -0.42, 0.86] : [-0.6, -0.2, 0.9];
  spots.forEach((f, i) => {
    const z = f * H;
    if (hurt(z, 0) < 1.15) return;
    const y = (deck * size(z)[1] - 0.02) * R;
    k.turned(([x, a, b]) => [x * G, y + a * G, z * R + b * G], () => {
      block(k, [2.5, 0.3, 2.5], [0, 0, 0], { paint: 'dark' });
      stand(k, [0, 0.2, 0], [0, [0.5, -0.9, 2.6][i], i === 1 ? 0.16 : 0], () => {
        block(k, [1.9, 0.85, 2.2], [0, 0, 0.1], { paint: i === 1 ? 'soot' : 'body', top: [0.72, 0.62], cut: 0.12, shift: [0, 0.2] });
        for (const s of [-1, 1]) if (!(i === 1 && s > 0)) pipe(k, [s * 0.45, 0.45, -0.7], [s * 0.45, 0.45 - (i === 1 ? 0.25 : 0), -3.1], 0.17, { n: 6, paint: 'dark' });
      });
    });
  });
  const z = 0.5 * H;
  if (hurt(z, 0) > 1.1) { // the bridge, its windows dark
    const y = (deck - 0.03) * R, w = heg ? [3.8, 2.9, 2.2] : [1.7, 1.4, 1];
    (heg ? [[0, 0.95], [0.9, 0.8], [1.6, 0.6]] : [[0, 0.62], [0.55, 0.55], [1, 0.4]]).forEach(([h, t], i) => { block(k, [w[i], t, 5.6 - i * 1.5], [0, y + h, z * R + i * 0.35], { paint: i === 1 ? 'patch' : 'body', top: [0.86, 0.9] }); block(k, [w[i] * 0.93, 0.14, 0.1], [0, y + h + t * 0.45, z * R + i * 0.35 - (5.6 - i * 1.5) / 2 - 0.02], { paint: 'glass' }); });
    run(k, [[0.4, y + 0.9, z * R + 1.4], [0.7, y + 1.5, z * R + 1.6], [1.6, y + 1.3, z * R + 2.6]], 0.07, { paint: 'metal' }); // a mast bent over
  }
  for (const s of [-1, 1]) for (const f of [-0.55, -0.18, 0.2, 0.6]) { // doors in its flanks
    const zz = f * H, a = s * 1.5;
    if (hurt(zz, a) < 1.35) continue;
    const x = heg ? 0.9 : 0.83;
    k.turned(([u, v, w]) => [s * (x * R + u), v + (heg ? -0.35 : 0.1), zz * R + w], () => {
      block(k, [0.55, 1.5, 1.7], [-0.05, -0.75, 0], { paint: heg ? 'accent' : 'metal' });
      block(k, [0.6, 1.2, 1.35], [0, -0.6, 0], { paint: 'soot' });
      if (S(f * 9, s) > 0.4) block(k, [0.66, 0.55, 1.35], [0, 0.05, 0], { paint: 'patch' }); // a door half down
    });
  }
}
/** What is left in the ribs of one picked bare: its keel and spine, its tanks and its reactor, nearly filling them. */
function guts(k, { H, S }) {
  const girder = (y, w) => { for (const s of [-1, 1]) pipe(k, [s * w * R, y * R, (-H - 0.3) * R], [s * w * R, y * R, (H + 0.35) * R], 0.3, { n: 4, paint: 'iron' }); for (let z = -H - 0.2, i = 0; z < H + 0.1; z += 0.27, i++) pipe(k, [-w * R, y * R, z * R], [w * R, y * R, (z + (i % 2 ? 0.27 : 0)) * R], 0.16, { n: 4, paint: 'metal' }); };
  girder(0.66, 0.2); girder(-0.76, 0.24);
  for (let z = -H, i = 0; z < H + 0.1; i++) {
    const kind = Math.floor(S(i, 3) * 2.999), long = [0.95, 0.62, 0.8][kind], mid = (z + long / 2) * R;
    if (kind === 0) for (const s of [-1, 1]) { // two long tanks, one of them burst
      const r = 0.34 * R, l = long * R, burst = S(i, s) > 0.6, c = (q, w) => Array.from({ length: 12 }, (_, j) => { const a = (j / 12) * TAU; return [(s * 0.37) * R + Math.sin(a) * q, -0.04 * R + Math.cos(a) * q, w]; });
      solid(k, [[0.35, -0.5], [0.8, -0.43], [1, -0.3], [1, 0.3], [0.8, 0.43], [0.35, 0.5]].slice(0, burst ? 4 : 6).map(([q, w]) => c(r * q, mid + w * l * 0.96)), { paint: (b) => (b === 2 ? 'body' : 'patch'), ends: ['dark', burst ? 'soot' : 'dark'] });
      for (const w of [-0.18, 0.18]) solid(k, [w - 0.03, w + 0.03].map((v) => c(r * 1.05, mid + v * l)), { paint: 'dark', ends: ['dark', 'dark'] });
    } else if (kind === 1) { // the reactor in its cradle
      const c = (q, w) => Array.from({ length: 14 }, (_, j) => { const a = (j / 14) * TAU; return [Math.sin(a) * q, -0.03 * R + Math.cos(a) * q, w]; }), r = 0.62 * R;
      solid(k, [[0.4, -0.62], [0.78, -0.5], [1, -0.2], [1, 0.2], [0.78, 0.5], [0.4, 0.62]].map(([q, w]) => c(r * q, mid + w * long * 0.75 * R)), { paint: (b, j) => (b === 2 ? (j % 3 ? 'dark' : 'accent') : 'iron'), ends: ['soot', 'soot'] });
    } else for (const s of [-1, 1]) for (const [y, h] of [[-0.55, 0.42], [-0.1, 0.5]]) { // machine decks
      const w = (0.42 + 0.3 * S(i, s + y)) * R; block(k, [w, h * R, long * 0.8 * R], [(s * w) / 2, y * R, mid], { paint: S(i, y + s) > 0.5 ? 'patch' : 'dark', cut: 0.3 });
      if (k.fine) for (const u of [-0.3, 0, 0.3]) block(k, [0.5, h * 0.7 * R, 0.8], [s * w, (y + 0.06) * R, mid + u * long * R * 0.8], { paint: u ? 'iron' : 'soot' });
    }
    z += long + 0.06;
  }
}
