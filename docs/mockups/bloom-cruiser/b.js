// Shape B, two hulls: a pair of tall blades side by side with a plated roof across them. A wreck is drawn up between
// them, clamped under the roof and grown over, and dropped out below awake.
import { block, brick, hash, horn, house, lames, lerp, ship, solid, spitter, tile, winch } from './kin.js';

const UNIT = 17.5, X = 3.35;
const WINCHES = [[[X, 1.0, -5.6], [0, 0.72, -0.69]], [[-X, 1.0, -5.6], [0, 0.72, -0.69]], [[X - 0.7, -0.6, -4.6], [-0.8, 0, -0.6]], [[-X + 0.7, -0.6, -4.6], [0.8, 0, -0.6]]];
const SPITS = [[[X, -2.3, 1.2], [0, -1, 0]], [[-X, -2.3, 1.2], [0, -1, 0]]];

/** A blade along z: half its thickness, its deck's and its keel's height: an axe of a prow, deep amidships. */
const RUN = [[-11.6, 0.08, 0.3, -0.35], [-9.4, 0.34, 0.75, -1.1], [-6.6, 0.66, 1.0, -1.75], [-3, 0.92, 1.1, -2.2], [2, 1.0, 1.1, -2.25], [6, 0.9, 1.0, -1.8], [8, 0.65, 0.8, -1.0]];
function blade(s) {
  return (z) => {
    let i = 0;
    while (i < RUN.length - 2 && z > RUN[i + 1][0]) i++;
    const [a, b] = [RUN[i], RUN[i + 1]], t = Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0]))), [w, top, foot] = [1, 2, 3].map((n) => lerp(a[n], b[n], t)), y = (f) => lerp(foot, top, f);
    return [[0.15, 1], [0.85, 0.86], [1.15, 0.55], [0.75, 0.2], [0.1, 0], [-0.35, 0.05], [-0.8, 0.3], [-0.8, 0.8]].map(([x, f]) => [s * (X + x * w), y(f), z]);
  };
}
/** The roof at z: how tall its ridge stands, how wide its eaves. */
const ROOF = [[-7.4, 3.35, 0.35], [-3.9, 3.95, 2.7], [-1.2, 4.35, 4.4], [2.5, 4.7, 4.9], [6.8, 4.1, 4.1]];
function roof(z) {
  let i = 0;
  while (i < ROOF.length - 2 && z > ROOF[i + 1][0]) i++;
  const [a, b] = [ROOF[i], ROOF[i + 1]], t = Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0]))), h = lerp(a[1], b[1], t), w = lerp(a[2], b[2], t);
  const half = [[w, 2.72], [w * 0.98, 2.98], [w * 0.5, lerp(2.98, h, 0.62)], [0, h]], under = [[w * 0.88, 2.76], [w * 0.8, 2.8], [w * 0.4, 2.98], [0, 3.05]];
  const both = (p) => [...p, ...p.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
  return [...both(half), ...both(under).reverse()].map(([x, y]) => [x, y, z]);
}
const STOPS = [-7.2, -4.6, -2.0, 0.8, 3.6, 6.4], PLATES = [-4.2, -1.6, 1.0];

/** One of the clamps that close on a wreck: a grown jaw with ivory teeth, out of the wall of its hull. */
function clamp(k, s) {
  const ring = (z, g) => [[3.1, 1.45], [2.35, 1.3 * g], [2.0, 0.75], [2.3, 0.2 * g], [3.0, 0.0]].map(([x, y]) => [s * x, y, z]);
  solid(k, [[-2.0, 0.5], [-1.5, 1], [2.3, 1], [2.8, 0.5]].map(([z, g]) => ring(z, g)), { paint: () => 'accent', ends: ['accent', 'accent'], armour: (i, j) => (j < 4 ? { cut: i === 1 ? 4 : 1, rise: 0.07, paint: j % 3 ? 'patch' : 'metal' } : null) });
  for (let i = 0; i < 4; i++) for (const y of [1.15, 0.45]) k.rod([s * 2.15, y, -1.2 + i * 0.95], [s * 1.55, y, -1.25 + i * 0.95], 0.16, { r1: 0.05, seg: 5, paint: 'metal' });
  brick(k, [s * 1.96, s * 2.15], [0.68, 0.84], [-1.4, 2.2], 'vein');
}

function* draw(k, rig) {
  for (const s of [1, -1]) {
    lames(k, blade(s), [-11.5, -9.6, -7.6, -5.4, -3.0, -0.4, 2.3, 5.0, 7.6], { salt: s > 0 ? 5 : 11, under: (j) => j > 3 && j < 6, cut: 2, swells: [0.96, 1.05, 1.03] });
    // The cutwater, an ivory edge down the prow.
    const at = blade(s), [head, foot] = [at(-11.6)[0], at(-11.6)[4]], low = at(-9.6)[4], o = (p, x, z) => [p[0] + x, p[1], p[2] + z];
    for (const [a, b] of [[head, foot], [foot, low]]) block(k, [o(a, -0.09, -0.2), o(a, 0.09, -0.2), o(a, 0.16, 0.25), o(a, -0.16, 0.25)], [o(b, -0.09, -0.2), o(b, 0.09, -0.2), o(b, 0.16, 0.25), o(b, -0.16, 0.25)], 'metal');
    // Three bays of red light in the inner wall, where a wreck lies, each in a heavy frame.
    for (const z of [-1.9, 0.6, 3.1]) {
      const x = s * (X - 0.78);
      brick(k, [x - s * 0.12, x + s * 0.2], [-1.6, 0.6], [z - 1.0, z + 1.0], 'patch');
      brick(k, [x - s * 0.17, x + s * 0.1], [-1.4, 0.4], [z - 0.78, z + 0.78], 'soot');
      for (let i = 0; i < 4; i++) brick(k, [x - s * 0.24, x], [-1.3, 0.3], [z - 0.66 + i * 0.38, z - 0.5 + i * 0.38], i % 2 ? 'flesh' : 'vein');
    }
    // The pillars the roof stands on, raked, and open between: from abeam you see right through, and the wreck held there.
    for (const z of [-3.2, -0.6, 2.0, 4.6]) solid(k, [[0.7, 0.62, z - 0.75], [1.5, 0.42, z - 0.35], [2.95, 0.6, z + 0.35]].map(([y, w, m]) => [[X - 0.55, m - w], [X + 0.2, m - w * 1.1], [X + 0.5, m], [X + 0.2, m + w * 0.9], [X - 0.55, m + w * 0.8]].map(([x, q]) => [s * x, y, q])), { paint: () => 'patch', ends: ['patch', 'patch'], armour: (i, j) => (j < 3 ? { paint: 'body', gap: 0.05 } : null) });
    brick(k, [s * (X - 0.35), s * (X + 0.35)], [2.62, 2.74], [-2.4, 5.4], 'vein'); // red light under its eaves
    // A gallery of guns' slits and a fender down the outer side.
    solid(k, [[-6.2, 0.1], [-4.2, 0.4], [4.0, 0.42], [6.6, 0.12]].map(([z, t]) => [[0.6, -0.1], [0.85 + t, -0.3], [0.85 + t, -0.75], [0.6, -1.05]].map(([x, y]) => [s * (X + x), y, z])), { paint: () => 'patch', ends: ['patch', 'patch'], armour: (i, j) => (j < 3 ? { cut: i === 1 ? 5 : 1, paint: j === 1 ? 'body' : 'accent' } : null) });
    for (let z = -3.6; z < 3.8; z += 0.55) if (hash(z, s) > 0.25) brick(k, [s * (X + 1.24), s * (X + 1.38)], [-0.58, -0.46], [z, z + 0.28], 'vein');
    yield;
  }
  lames(k, roof, STOPS, { out: (j) => j < 6, salt: 21, about: (z) => [0, 2.9, z], cut: 2, rise: 0.1 });
  yield;
  // The ridge: three great plates along it, over the hold. Shot off, they leave holes you can fire down.
  PLATES.forEach((z0, i) => {
    const lap = (z, w, up) => { const y = roof(z)[3][1]; return [[-w, y - w * 0.32 + up], [0, y + up + 0.1], [w, y - w * 0.32 + up], [w * 0.8, y - w * 0.3 - 0.1], [0, y - 0.15], [-w * 0.8, y - w * 0.3 - 0.1]].map(([x, h]) => [x, h, z]); };
    rig.act(`roof-${i + 1}`, {}, () => solid(k, [lap(z0 + 0.1, 0.35, 0.25), lap(z0 + 0.9, 1.3, 0.36), lap(z0 + 2.5, 1.5, 0.46), lap(z0 + 2.8, 1.1, 0.42)], { ends: ['metal', 'metal'], paint: (m, j) => (m === 2 ? 'metal' : 'body'), armour: (m, j) => (j < 2 && m < 2 ? { rise: 0.09, paint: m ? 'body' : 'patch' } : null) }));
    rig.act(`roof-${i + 1}`, { when: 'gone' }, () => { const y = roof(z0 + 1.5)[3][1]; for (let n = 0; n < 7; n++) { const a = (n / 7) * 6.28, r = 0.7 + 0.3 * hash(n, i); tile(k, [[0, 0], [0.3, 0], [0.3, 0.4], [0, 0.4]].map(([u, v]) => [Math.cos(a) * r + u, y - 0.75 + v * 2.2, z0 + 1.5 + Math.sin(a) * r * 1.3 + v * 0.3]), { rise: 0.1, gap: 0, paint: 'soot' }); } });
  });
  // The engine deck across the stern, high, so the belly under it is open.
  solid(k, [[4.9, 2.2, 0.9], [5.6, 3.4, 0.3], [7.4, 3.4, 0.2], [7.9, 2.7, 0.6]].map(([z, w, foot]) => [[w, 0.7], [w, 2.3], [w * 0.5, 3.6], [-w * 0.5, 3.6], [-w, 2.3], [-w, 0.7], [-w * 0.6, foot], [w * 0.6, foot]].map(([x, y]) => [x, y, z])), { paint: () => 'patch', armour: () => ({ paint: 'body', gap: 0.06 }) });
  for (const [x, y, r] of [[0, 1.95, 1.05], [2.0, 1.5, 0.75], [-2.0, 1.5, 0.75], [X, -0.5, 0.7], [-X, -0.5, 0.7]]) horn(k, [x, y, 9.0], r);
  yield;
  for (const s of [1, -1]) rig.act('clamps', { how: 'slide', way: [s * -0.7, 0, 0] }, () => clamp(k, s));
  house(k, [0, 4.3, 4.6], 0.85);
  for (let i = 0; i < 6; i++) for (const s of [1, -1]) brick(k, [s * (0.5 + i * 0.3), s * (0.66 + i * 0.3)], [2.84, 2.96], [-6.0 + i * 0.42, -5.8 + i * 0.42], 'vein'); // slits along its brow
  WINCHES.forEach(([at, n], i) => winch(k, rig, `winch-${i + 1}`, at, n, 0.6));
  SPITS.forEach(([at, n], i) => spitter(k, rig, `spit-${i + 1}`, at, n, 0.6));
}

export const B = ship({ id: 'twin-hulls', name: 'twin hulls', unit: UNIT, length: 20.4, size: 0.6, winches: WINCHES, spits: SPITS, cuts: [-3.2, 3.2], draw,
  more: { clamps: { at: [0, 0, 0.4], n: [0, -1, 0] }, ...Object.fromEntries(PLATES.map((z, i) => [`roof-${i + 1}`, { at: [0, roof(z + 1.5)[3][1], z + 1.5], n: [0, 1, 0], r: 24 }])) } });
