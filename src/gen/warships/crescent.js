// The Crescent, the Bloom's cruiser (README.md): a tall armoured curve, its horns to the front, on a hull with a passage
// right through it. Wrecks hang in the curve on taut lines. One at a time they go into the cradle at the bow, which shuts;
// the hull's lids and scales lift one after another over red light as a wreck goes aft; and a gate of four petals between
// the engines opens on a raider awake. It is a warship's design, as gen/warships' are (render/warship.js draws it).
// Drawn in the ship kit's units, UNIT of the world's to one; forward -z, up +y.
import { AHEAD, LOOK, block, brick, burns, faces, hash, horn, house, lames, lerp, peak, seat, solid, SPITTER, spitter, thorn, tile, winch } from './crescentkit.js';
import { face, torn } from './fittings.js';

export const UNIT = 21;
const R = 7.2, ZC = -4.6, DEG = Math.PI / 180, SIDES = [1, -1];
const world = (v) => v.map((x) => x * UNIT);

// ---------- the curve ----------

/** `r` out from the curve's middle line at `a` degrees round from the stern, up. */
const on = (a, r, x = 0) => [x, Math.sin(a * DEG) * (R + r), ZC + Math.cos(a * DEG) * (R + r)];
/** The curve at `a`: half its width, how far it stands out behind and in to the front. Its upper horn is the longer. */
const RUN = [[-86, 0.14, 0.2, 0.2], [-68, 0.85, 0.95, 0.75], [-40, 1.5, 1.6, 1.0], [0, 1.85, 1.9, 1.1], [45, 1.6, 1.75, 1.05], [80, 1.05, 1.15, 0.8], [108, 0.14, 0.2, 0.2]];
function curve(a) {
  let i = 0;
  while (i < RUN.length - 2 && a > RUN[i + 1][0]) i++;
  const [p, q] = [RUN[i], RUN[i + 1]], t = Math.max(0, Math.min(1, (a - p[0]) / (q[0] - p[0]))), [w, back, front] = [1, 2, 3].map((n) => lerp(p[n], q[n], t));
  return [[0.16, back], [0.72, back * 0.62], [1, -0.05], [0.62, -front], [-0.62, -front], [-1, -0.05], [-0.72, back * 0.62], [-0.16, back]].map(([x, r]) => on(a, r, x * w));
}
/** How far in to the front the curve's inner face stands at `a`. */
const inner = (a) => { const [, y, z] = curve(a)[3]; return Math.hypot(y, z - ZC) - R; };
/** Where it breaks: each horn whole from the hull. */
const BREAK = 21;
const WINCH_AT = [58, 32, -32, -56], WINCHES = WINCH_AT.map((a) => [on(a, inner(a) + 0.1), [0, -Math.sin(a * DEG), -Math.cos(a * DEG)]]);

// ---------- the hull and its passage ----------

/** The hull along the ship: half its width at the sill of its lids, and its height at the ridge. */
const HULL = [[0.2, 1.62, 1.8], [2.2, 1.9, 2.2], [5.0, 1.95, 2.3], [7.9, 1.55, 1.75]];
function hullAt(z) {
  let i = 0;
  while (i < HULL.length - 2 && z > HULL[i + 1][0]) i++;
  const [p, q] = [HULL[i], HULL[i + 1]], t = (z - p[0]) / (q[0] - p[0]);
  return [lerp(p[1], q[1], t), lerp(p[2], q[2], t)];
}
/** The passage: half its width, its height at the lids and at its middle. It is round at the cradle and the gate, an oval `half` by `high`. */
const BORE = { half: 1.0, sill: 0.8, high: 0.92 };
/** The frames between its bays: a lid over each bay on either flank. */
const FRAMES = [0.42, 2.2, 3.98, 5.76, 7.54], RIB = 0.17;
const BAYS = FRAMES.slice(0, -1).map((z, i) => [z + RIB, FRAMES[i + 1] - RIB]);
/** The gate: its hinges' distance from the middle, where they stand, how long its petals are, and how far they swing. */
const GATE = { half: 1.04, z: 8.05, long: 1.5, swing: 1.8 };
const ENGINES = [[2.5, 1.95, 0.6], [2.85, -1.75, 0.68]], MOUTH = 7.8;
/** Its spitters: over and under the stern, and one on each flank of each horn, between its two winches. */
const FLANK = 44, SPIT = 0.55;
const SPITS = [...SIDES.map((y) => [[0, y * (hullAt(6.75)[1] + 0.06), 6.75], [0, y, 0]]),
  ...SIDES.flatMap((y) => SIDES.map((x) => [on(y * FLANK, 0.1, x * (curve(y * FLANK)[2][0] + 0.2)), [x, 0, 0]]))];
/** The thorns of each horn, upper and lower, root to tip: where each grows on the inner edge, as angles; clear of its winches. */
const THORN_AT = [[38, 41.5, 45, 48.5, 65, 70, 75, 80, 85], [-38, -41.5, -45, -48.5, -62.5, -66.5, -70.5, -74.5, -78.5]], THORN = 1.05;
/** Its peaks, upper and lower: at the end of each horn, on its inner side, each looking at one point ahead of the bow, on the way to its beam's ball of light. */
const MEETS = [0, -0.3, -20.5], PEAK = 0.55;
const PEAKED = [102, -84].map((a) => { const at = on(a, -0.28), to = MEETS.map((v, i) => v - at[i]), l = Math.hypot(...to); return [at, to.map((v) => v / l)]; });
const inward = (a) => [0, -Math.sin(a * DEG), -Math.cos(a * DEG)];

/** The armour over the passage (`y` 1) or under it (-1), at `z`: its outside from the right sill over the ridge, then its inside back. */
function shell(z, y) {
  const [w, h] = hullAt(z), out = [[w, BORE.sill], [w * 0.95, 1.12], [w * 0.52, h * 0.94], [0.2, h]], inside = [[BORE.half + 0.12, BORE.sill], [BORE.half - 0.12, BORE.high], [0.5, BORE.high], [0.15, BORE.high]];
  const both = (half) => [...half, ...half.toReversed().map(([a, b]) => [-a, b])];
  return [...both(out), ...both(inside).toReversed()].map(([a, b]) => [a, y * b, z]);
}
/** A point of the hull's shoulder: `u` of the way up it, `off` out from it. */
function shoulder(z, u, off, s, y) {
  const [w, h] = hullAt(z), [x0, y0, x1, y1] = [w * 0.95, 1.12, w * 0.52, h * 0.94], l = Math.hypot(x1 - x0, y1 - y0);
  return [s * (lerp(x0, x1, u) + ((y1 - y0) / l) * off), y * (lerp(y0, y1, u) + ((x0 - x1) / l) * off), z];
}

/** What a broken end of the curve lays bare, shut in till then: a dark well from `a` in toward `way`, its decks and a post across it, a few lights still on. */
function inside(k, a, way) {
  const DEEP = 4.5, ring = (f, deg) => curve(deg).map((p) => p.map((v, i) => lerp(on(deg, 0)[i], v, f))), [rim, lip, floor] = [ring(1.04, a), ring(0.84, a), ring(0.8, a + way * DEEP)], out = [0, -Math.sign(way) * Math.cos(a * DEG), Math.sign(way) * Math.sin(a * DEG)];
  /** Four corners, wound to face `to`. */
  const facing = (q, to) => { const [u, v] = [1, 3].map((n) => q[n].map((x, i) => x - q[0][i])), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; return n.reduce((sum, x, i) => sum + x * to[i], 0) < 0 ? q.toReversed() : q; };
  const next = (list, j) => list[(j + 1) % list.length], middle = on(a + way * DEEP / 2, 0);
  faces(k, rim.map((p, j) => facing([p, next(rim, j), next(lip, j), lip[j]], out)), 'metal');
  faces(k, lip.map((p, j) => facing([p, next(lip, j), next(floor, j), floor[j]], middle.map((v, i) => v - (p[i] + next(lip, j)[i]) / 2))), 'dark');
  faces(k, [0, 1, 2].map((j) => facing([floor[j], floor[j + 1], floor[6 - j], floor[7 - j]], out)), 'soot');
  const beam = (r, x, thick, wide) => { const c = (deg) => [on(deg, r - thick, x - wide), on(deg, r - thick, x + wide), on(deg, r + thick, x + wide), on(deg, r + thick, x - wide)]; return [c(a + way * 0.4), c(a + way * (DEEP - 0.1))]; };
  for (const r of [-0.45, 0.2, 0.85]) block(k, ...beam(r, 0, 0.05, 1.05 - Math.max(0, r) * 0.45), 'patch');
  for (const x of [-0.5, 0.5]) block(k, ...beam(0.15, x, 0.8, 0.05), 'metal');
  for (const [r, x] of [[-0.3, 0], [0.4, -0.75], [0.4, 0.2]]) block(k, ...beam(r, x, 0.06, 0.12), 'vein');
}

/** The horns: lapped from each tip to where it joins the hull. */
function horns(k) {
  const dress = { about: (a) => on(a, 0), swells: [0.93, 1.08, 1.05], cut: 2, under: (j) => j === 2 || j === 4 };
  for (const [stops, salt] of [[[106, 92, 78, 64, 50, 36, BREAK + 0.05], 4], [[-85, -72, -59, -46, -34, -BREAK - 0.05], 9]]) {
    lames(k, curve, stops.slice(0, -1), { ...dress, lap: 2.4, salt });
    lames(k, curve, stops.slice(-2), { ...dress, lap: 0, salt: salt + 1, ends: ['patch', null] });
    inside(k, stops.at(-1), Math.sign(stops[0]));
  }
  for (const [a, b] of [[104, 117], [-83, -95]]) k.rod(on(a, 0), on(b, -0.1), 0.3, { r1: 0.03, seg: 6, paint: 'metal' });
  // A keel of plates standing off the outer edge.
  for (let a = -64; a <= 86; a += 11) if (Math.abs(a) > 27) {
    const out = curve(a)[0], r = Math.hypot(out[1], out[2] - ZC) - R, d = Math.sign(a) * 5.2;
    block(k, [on(a - d, r - 0.15, 0.13), on(a + d * 0.7, r - 0.15, 0.13), on(a + d * 0.7, r - 0.15, -0.13), on(a - d, r - 0.15, -0.13)], [on(a - d, r + 0.34, 0.07), on(a + d * 0.1, r + 0.14, 0.07), on(a + d * 0.1, r + 0.14, -0.07), on(a - d, r + 0.34, -0.07)], 'accent');
  }
  // The inner curve, where the wrecks hang: red light between ivory frames.
  for (let a = -71; a <= 89; a += 5) {
    if (Math.abs(a) < 25 || WINCH_AT.some((b) => Math.abs(a - b) < 6)) continue;
    const r = inner(a), w = curve(a)[3][0] * 0.9, frame = a % 10 !== 0, [hw, rise, wide] = frame ? [w * 1.15, 0.26, 1.2] : [w * 0.8, 0.1, 0.8];
    block(k, [on(a - wide, r + 0.05, -hw), on(a + wide, r + 0.05, -hw), on(a + wide, r + 0.05, hw), on(a - wide, r + 0.05, hw)], [on(a - wide * 0.7, r - rise, -hw * 0.8), on(a + wide * 0.7, r - rise, -hw * 0.8), on(a + wide * 0.7, r - rise, hw * 0.8), on(a - wide * 0.7, r - rise, hw * 0.8)], frame ? 'metal' : 'vein');
  }
  // Lit slits down the flanks of the curve.
  k.detail(() => {
    for (let a = -56; a <= 74; a += 3) if (Math.abs(a) > 24 && hash(a, 2) > 0.35) for (const s of SIDES) {
      const x = s * (curve(a)[2][0] + 0.02);
      faces(k, [[on(a - 0.7, 0.1, x + s * 0.09), on(a + 0.7, 0.1, x + s * 0.09), on(a + 0.7, -0.05, x + s * 0.09), on(a - 0.7, -0.05, x + s * 0.09)]].map((q) => (s > 0 ? q.toReversed() : q)), 'vein');
    }
  });
}

/** Horn `n`'s thorns: they light one after another from the root out, are gone as they are thrown, and grow out of the edge again as it opens. */
function thorns(k, rig, n) {
  const name = `thorns-${n + 1}`, list = THORN_AT[n];
  list.forEach((a, i) => {
    const way = inward(a), at = on(a, inner(a) + 0.05), sunk = at.map((v, j) => v - way[j] * THORN);
    block(k, [on(a - 0.9, inner(a) + 0.1, -0.3), on(a + 0.9, inner(a) + 0.1, -0.3), on(a + 0.9, inner(a) + 0.1, 0.3), on(a - 0.9, inner(a) + 0.1, 0.3)], [on(a - 0.6, inner(a) - 0.2, -0.2), on(a + 0.6, inner(a) - 0.2, -0.2), on(a + 0.6, inner(a) - 0.2, 0.2), on(a - 0.6, inner(a) - 0.2, 0.2)], 'patch');
    rig.act(name, { how: 'round', way: way.map((v) => v * THORN), delay: i / list.length }, () => thorn(k, sunk, way, THORN));
  });
}

/** The hull: armour over and under the passage, frames between its bays, and the light within. */
function hull(k) {
  const stops = [0.2, 2.2, 3.98, 5.76, 7.9], shown = (j) => j < 7;
  for (const y of SIDES) {
    lames(k, (z) => shell(z, y), stops, { salt: y > 0 ? 14 : 23, cut: 2, lap: 0.24, about: (z) => [0, y * 0.9, z], out: shown, under: (j) => (y > 0 ? j === 0 || j === 6 : j === 2 || j === 4), swells: [0.97, 1.04, 1.02], rise: 0.1 });
    // The curve's root, out of the armour.
    solid(k, [y * (BREAK - 0.05), y * 11.5].map(curve), { paint: () => 'patch', ends: [null, 'patch'], armour: (i, j) => ({ paint: j === 2 || j === 4 ? 'patch' : 'body', rise: 0.12 }) });
    inside(k, y * (BREAK - 0.05), -y);
    // Its ceiling's light and its floor's.
    for (const [a, b] of BAYS) for (const x of [-0.42, 0.42]) brick(k, [x - 0.3, x + 0.3], [y * (BORE.high + 0.02), y * (BORE.high - 0.07)], [a + 0.12, b - 0.12], 'vein');
  }
  for (const z of FRAMES) for (const s of SIDES) {
    const w = hullAt(z)[0], [x0, x1] = [s * BORE.half, s * (w + 0.1)], h = BORE.high + 0.12;
    block(k, [[x0, -h, z - RIB], [x1, -h, z - RIB], [x1, h, z - RIB], [x0, h, z - RIB]], [[x0, -h, z + RIB], [x1, -h, z + RIB], [x1, h, z + RIB], [x0, h, z + RIB]], 'patch');
    // A rib of ivory down each, swelling to its middle as the lids do.
    for (const y of SIDES) { const cross = (up, out, d) => [[x1 - s * 0.06, y * up, z - d], [x1 + s * out, y * up, z - d], [x1 + s * out, y * up, z + d], [x1 - s * 0.06, y * up, z + d]]; block(k, cross(0, 0.32, 0.1), cross(0.95, 0.02, 0.05), 'metal'); }
  }
}

/** Bay `n`'s lids, two a side as an eye's, and the scales on the hull's shoulders by it: they lift as fitting `passage-n` opens. */
function bay(k, rig, n) {
  const name = `passage-${n + 1}`, [z0, z1] = BAYS[n];
  for (const s of SIDES) for (const y of SIDES) {
    const [wa, wb] = [z0, z1].map((z) => hullAt(z)[0]), hinge = [s * ((wa + wb) / 2), y * (BORE.sill + 0.02), 0];
    const lid = (x, lo, hi, a, b, swell = 0) => [[s * (wa + x + swell), y * lo, a], [s * (wa + x), y * hi, a], [s * (wb + x), y * hi, b], [s * (wb + x + swell), y * lo, b]];
    rig.act(name, { how: 'turn', hinge, axis: [0, 0, 1], turn: s * y * 1.3 }, () => {
      const shut = lid(0.07, 0.07, BORE.sill - 0.02, z0 + 0.06, z1 - 0.06, 0.2);
      block(k, lid(-0.06, 0.03, BORE.sill, z0 + 0.03, z1 - 0.03, 0.2), shut, 'metal');
      tile(k, s * y > 0 ? shut : shut.toReversed(), { paint: 'body', rise: 0.07, gap: 0.05, slope: 0.09 });
      const glow = lid(-0.075, 0.2, 0.62, z0 + 0.2, z1 - 0.2, 0.15);
      faces(k, [s * y > 0 ? glow.toReversed() : glow], 'vein');
    });
    // The scales, foremost first, a slot of light under each.
    for (let i = 0; i < 3; i++) {
      const a = lerp(z0, z1, i / 3) + 0.03, b = lerp(z0, z1, (i + 1) / 3) + 0.05, q = (off, u0, u1, za, zb) => { const c = [shoulder(za, u0, off, s, y), shoulder(za, u1, off, s, y), shoulder(zb, u1, off, s, y), shoulder(zb, u0, off, s, y)]; return s * y > 0 ? c : c.toReversed(); };
      block(k, q(0.05, 0.3, 0.74, a + 0.06, b - 0.1), q(0.2, 0.36, 0.68, a + 0.1, b - 0.14), 'vein');
      const [h0, h1] = [shoulder(a, 0.2, 0.2, s, y), shoulder(a, 0.84, 0.2, s, y)], l = Math.hypot(...h1.map((v, j) => v - h0[j])), axis = h1.map((v, j) => ((v - h0[j]) / l) * s * y);
      rig.act(name, { how: 'turn', hinge: h0, axis, turn: -0.85, delay: i * 0.3 }, () => block(k, q(0.16, 0.2, 0.84, a, b), q(0.3, 0.27, 0.77, a + 0.05, b), 'accent'));
    }
  }
}

/** The cradle's leaf: half a pod of armour that shuts round a wreck. */
function leaf(k, s) {
  const ring = (z, w, h) => [[0.03, h], [w * 0.7, h * 0.72], [w, 0], [w * 0.7, -h * 0.72], [0.03, -h], [0.03, -h + 0.3], [w * 0.7 - 0.25, -h * 0.6], [w - 0.32, 0], [w * 0.7 - 0.25, h * 0.6], [0.03, h - 0.3]].map(([x, y]) => [s * x, y, z]);
  solid(k, [ring(-4.0, 0.42, 0.5), ring(-3.2, 1.15, 1.25), ring(-1.6, 1.6, 1.65), ring(0.15, 1.5, 1.5)], { ends: ['metal', 'dark'], paint: (i, j) => (j < 4 ? 'patch' : j === 4 || j === 9 ? 'metal' : 'dark'), armour: (i, j) => (j < 4 ? { layer: true, rise: 0.12, gap: 0.045, cut: i ? 2 : 1, paint: 'body' } : null) });
  // Ribs that close on the wreck, a bar of light between each two.
  for (const z of [-3.0, -2.2, -1.4, -0.6]) for (const y of SIDES) { const w = z < -2.6 ? 0.78 : 1.05, cut = (x, up, d) => [[s * x, y * up, z - d], [s * (x + 0.3), y * up, z - d], [s * (x + 0.3), y * up, z + d], [s * x, y * up, z + d]]; block(k, cut(w, 0, 0.07), cut(w * 0.62, 0.85, 0.05), 'metal'); }
  for (const z of [-2.65, -1.85, -1.05]) brick(k, [s * 0.98, s * 1.2], [-0.55, 0.55], [z, z + 0.14], 'vein');
}
function cradle(k, rig) {
  // The passage's mouth behind the leaves, a ring of light round it.
  k.drum([0, 0], [[0.7, BORE.half, BORE.high, 'dark'], [-0.02, BORE.half, BORE.high, 'vein'], [-0.02, 1.13, 1.05, 'metal'], [-0.1, 1.24, 1.2, 'metal'], [0.05, 1.42, 1.46, 'accent'], [0.5, 1.45, 1.5, 'accent']], { seg: 16, both: false });
  for (const s of SIDES) rig.act('cradle', { how: 'turn', hinge: [s * 1.45, 0, 0.3], axis: [0, 1, 0], turn: s * -0.85 }, () => leaf(k, s));
}

/** The gate: four petals shut to a point, hinged round the passage's end. Shot off, their burst rim is left and the passage stands open. */
function gate(k, rig) {
  k.drum([0, 0], [[7.2, BORE.half, BORE.high, 'dark'], [7.2, 1.3, 1.25, 'patch'], [7.95, 1.55, 1.5, 'accent'], [8.12, 1.42, 1.38, 'metal'], [8.12, 1.06, 1.0, 'vein'], [7.9, BORE.half, BORE.high, 'dark'], [7.2, BORE.half, BORE.high, 'dark']], { ring: 'round', seg: 16, both: false });
  const { half, z, long, swing } = GATE;
  [0, 1, 2, 3].forEach((q) => {
    const [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][q], at = (r, u, d) => [c * r - s * u, s * r + c * u, z + d];
    const ring = (f, r) => [at(r, -r * 0.93, f * long), at(r, r * 0.93, f * long), at(Math.max(0.02, r - 0.12), Math.max(0.01, r * 0.93 - 0.12), f * long), at(Math.max(0.02, r - 0.12), -Math.max(0.01, r * 0.93 - 0.12), f * long)];
    rig.act('gate', { how: 'turn', hinge: at(half, 0, 0), axis: [-s, c, 0], turn: swing }, () => {
      solid(k, [ring(0, half), ring(0.5, half * 0.8), ring(1, 0.1)], { ends: ['metal', 'metal'], paint: (i, j) => (j === 0 ? 'patch' : j === 2 ? 'flesh' : 'metal'), armour: (i, j) => (j === 0 ? { paint: 'body', rise: 0.07, gap: 0.06 } : null) });
      // Three seams of light down its inner face, drawn together at the tip.
      for (const [u0, u1, wide] of [[-0.62, -0.5, 0.05], [0, 0, 0.1], [0.62, 0.5, 0.05]]) faces(k, [[at(half - 0.135, u0 - wide, 0.1), at(half * 0.8 - 0.135, u1 - wide, long * 0.5), at(half * 0.8 - 0.135, u1 + wide, long * 0.5), at(half - 0.135, u0 + wide, 0.1)], [at(half * 0.8 - 0.135, u1 - wide, long * 0.5), at(0.14, u1 * 0.2 - wide * 0.4, long * 0.92), at(0.14, u1 * 0.2 + wide * 0.4, long * 0.92), at(half * 0.8 - 0.135, u1 + wide, long * 0.5)]], 'vein');
    });
    rig.act('gate', { when: 'gone' }, () => torn(k, face(at(half + 0.12, 0, 0.02), [-s, c, 0], [c, s, 0]), { L: 1.7, H: 0.5, D: 0.12, salt: q + 3 }));
  });
}

/** Two engines over the gate and two under it, clear of its petals: the lower pair on lances that run on to the bow. */
function engines(k, rig) {
  const [high, low] = ENGINES;
  for (const s of SIDES) {
    lames(k, (z) => { const w = lerp(0.16, 0.6, Math.min(1, (z - 2.6) / 2.6)); return [[-0.7, 0.75], [0.45, 0.9], [1, 0.1], [0.5, -0.9], [-0.7, -0.75]].map(([a, b]) => [s * (high[0] + a * w), high[1] + b * w, z]); }, [2.6, 4.4, 6.5], { salt: s > 0 ? 31 : 33, cut: 1, under: (j) => j > 1 && j < 4 });
    lames(k, (z) => { const w = z < 0 ? lerp(0.12, 0.6, (z + 3.4) / 3.4) : lerp(0.6, 0.72, Math.min(1, z / 5)); return [[-0.6, 0.9], [0.5, 0.8], [1, 0], [0.4, -1.1], [-0.7, -0.7]].map(([a, b]) => [s * (low[0] + a * w), low[1] + b * w, z]); }, [-3.4, -0.6, 2.9, 6.4], { salt: s > 0 ? 17 : 19, cut: 2, under: (j) => j > 1 && j < 4 });
    for (const [[x, y], zs] of [[high, [4.7, 6.2]], [low, [1.6, 4.9]]]) for (const z of zs) {
      const w = hullAt(z)[0], up = Math.sign(y), a = [s * w * 0.72, up * 1.45], b = [s * (x - 0.25), y], rail = (t, d) => [[a[0], a[1] + 0.2, z - t], [b[0], b[1] + 0.2, z - t], [b[0], b[1] - 0.24, z - t], [a[0], a[1] - 0.2, z - t]].map(([p, q, r]) => [p, q, r + d]);
      block(k, rail(0.4, 0), rail(0.4, 0.8), 'patch');
    }
    horn(k, [s * high[0], high[1], MOUTH], high[2]);
    // The lower pair can be shot off, their fires with them.
    const at = [s * low[0], low[1], MOUTH], name = `drive-${s > 0 ? 1 : 2}`;
    k.move(at, () => ({}), () => horn(k, at, low[2]), { name, far: true });
    rig.act(name, { when: 'gone' }, () => torn(k, face([at[0], at[1], 6.35], [1, 0, 0], [0, 1, 0]), { L: 1.3, H: 1.3, D: 0.4, salt: s + 8 }));
  }
}

function* draw(k, rig) {
  horns(k);
  yield;
  hull(k);
  yield;
  BAYS.forEach((_, n) => bay(k, rig, n));
  yield;
  cradle(k, rig);
  gate(k, rig);
  engines(k, rig);
  yield;
  house(k, [0, hullAt(4.9)[1], 4.95], 0.5);
  WINCHES.forEach(([at, n], i) => winch(k, rig, `winch-${i + 1}`, at, n, 0.62));
  SPITS.forEach(([at, n], i) => spitter(k, rig, `spit-${i + 1}`, at, n, SPIT));
  THORN_AT.forEach((_, n) => thorns(k, rig, n));
  PEAKED.forEach(([at, n], i) => peak(k, rig, `peak-${i + 1}`, at, n, PEAK));
}

// ---------- what the game would read ----------

/**
 * The eight seats of one that carries shell pods, in the order they let go, from alternate horns (docs/mockups/bloom-army/crescent-pods.js): on the inner shoulders of its horns, two
 * abreast, either side of its thorns and winches and clear of its lines. Where each stands and the way its pod sits, out of it (the drawing's units).
 */
const SEATED = [[74, 1], [-68, -1], [74, -1], [-68, 1], [45, 1], [-44, -1], [45, -1], [-44, 1]].map(([a, s]) => {
  const [w, r] = [curve(a)[2][0], inner(a) * 0.62 - 0.26], c = Math.cos(a * DEG), y = Math.sin(a * DEG), lean = Math.sign(a) * 0.95, out = [s * 0.6, -y + c * lean, -c - y * lean], l = Math.hypot(...out);
  return [[s * (w * 0.8 + 0.12), y * (R + r), ZC + c * (R + r)], out.map((v) => v / l)];
});
const SEAT = 0.59;

const part = (kind, r, wound) => ([at, n], i) => ({ name: `${kind}-${i + 1}`, kind, at: world(at), normal: n, size: world([r, r]), wound: burns(UNIT, at, n, ...wound) });
const gear = (name, at, n, size, wound = null) => ({ name, kind: 'gear', at: world(at), normal: n, size: world(size), wound });
const ASTERN = [0, 0, 1];

/** Its design. Fittings: `winch-1` to `-4` from the top down, `spit-1` over the stern and `-2` under it, `-3` and `-4` on the
 * upper horn's flanks (right, left) and `-5` and `-6` on the lower's, `thorns-1` the upper horn's and `-2` the lower's, `peak-1` and `-2` the same, `drive-1` and `-2` its lower engines (right, left), `cradle`, `passage-1` to `-4` from the bow aft, `gate`. */
export const CRESCENT = {
  id: 'crescent', name: 'Crescent', unit: UNIT, length: 17.2 * UNIT, scars: [], look: LOOK, draw,
  fittings: [
    ...WINCHES.map(part('winch', 0.62, [13, 26, 110])), ...SPITS.map(part('spit', SPIT, [8, 26, 0])),
    gear('cradle', [0, 0, -2], AHEAD, [1.6, 1.65]), ...BAYS.map(([a, b], i) => gear(`passage-${i + 1}`, [0, 0, (a + b) / 2], [1, 0, 0], [(b - a) / 2, BORE.sill])),
    gear('gate', [0, 0, GATE.z + 0.2], ASTERN, [1.1, 1.1], burns(UNIT, [0, 0, GATE.z], ASTERN, 27, 30, 150)),
    ...THORN_AT.map((list, i) => gear(`thorns-${i + 1}`, on(list[4], inner(list[4])), inward(list[4]), [0.5, 0.5])),
    ...PEAKED.map(part('peak', PEAK, [9, 24, 0])),
    ...SIDES.map((s, i) => ({ ...part('drive', ENGINES[1][2], [20, 34, 90])([[s * ENGINES[1][0], ENGINES[1][1], MOUTH], ASTERN], i), rides: `drive-${i + 1}` })),
    ...SIDES.map((y, i) => ({ name: `break-${i + 1}`, kind: 'break', at: world(on(y * BREAK, 0)), normal: [0, y, 0], size: world([1.8, 1.8]), wound: burns(UNIT, on(y * BREAK, 0.4), [0, y, 0], 30, 40, 200) })),
  ],
  // It breaks in three: the upper horn, the lower, and the hull with all that is in it.
  pieces: 3,
  pieceOf([x, y, z]) {
    const [up, aft] = [y / UNIT, z / UNIT - ZC], a = Math.atan2(up, aft) / DEG;
    return Math.abs(x) > 2.02 * UNIT || Math.hypot(up, aft) < R - 1.55 || Math.abs(a) < BREAK ? 2 : a > 0 ? 0 : 1;
  },
};
/** The Crescent as it carries shell pods to your base: all of it, and `seat-1` to `-8`, its seats; the lights in its seams, orange elsewhere, and what glows in its wounds are the green of the acid it carries. */
export const LADEN = {
  ...CRESCENT, id: 'crescent laden', look: { ...LOOK, paints: { ...LOOK.paints, vein: 0x86e010 }, ember: [0.5, 1.4, 0.06] },
  *draw(k, rig) {
    yield* draw(k, rig);
    yield;
    SEATED.forEach(([at, n], i) => seat(k, rig, `seat-${i + 1}`, at, n, SEAT));
  },
  fittings: [...CRESCENT.fittings, ...SEATED.map(part('seat', SEAT, [9, 16, 0]))],
};
/** Its seats, as LADEN has them, for the sim: where each stands (the world's units), the way its pod sits, and which horn it is on (1 the upper). */
export const SEATS = Object.freeze(SEATED.map(([at, n]) => Object.freeze({ at: Object.freeze(world(at)), out: Object.freeze(n), horn: Math.sign(at[1]) })));
/** How its pieces drift apart, as gen/cruiserplan.js has it: units a second, radians a second. */
export const DRIFT = [{ way: [1.5, 9.5, -5], spin: [-0.05, 0.02, 0.03] }, { way: [-1.5, -9.5, -5], spin: [0.055, -0.02, 0.03] }, { way: [0, 1, 5], spin: [0.012, 0.02, -0.03] }];
/** A spitter as it is aimed, in the world's units: how high over its foot its barrel turns, and how far out its mouth is. */
export const SPIT_GUN = Object.freeze({ hinge: SPITTER.hinge * SPIT * UNIT, mouth: SPITTER.mouth * SPIT * UNIT });
/** Where each horn's thorns leave it, upper and lower, root to tip, in the world's units: their points. */
export const THORNS = THORN_AT.map((list) => list.map((a) => world(on(a, inner(a) + 0.05 - THORN))));
/** Where each peak's beam leaves it, upper and lower, in the world's units; and along each horn, root to peak, the points its light runs up as it winds up. */
export const PEAKS = PEAKED.map(([at, n]) => world(at.map((v, i) => v + n[i] * PEAK * 1.05)));
export const RUNS = [[26, 98], [-26, -80]].map(([a, b], n) => [...Array.from({ length: 13 }, (_, i) => { const at = lerp(a, b, i / 12); return world(on(at, inner(at) - 0.55)); }), PEAKS[n]]);
/** In its drawing's units: the mouth of each winch, where its line leaves it; the middle of a wreck held in the cradle; and where a raider is clear of the gate's petals. */
export const MOUTHS = WINCHES.map(([at, n]) => at.map((v, i) => v + n[i] * 0.88)), HELD = [0, 0, -1.9], CLEAR_Z = 11;
const ramp = (v, a, b) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How far open the passage stands for a wreck whose middle is at `z` on its way aft: { 'passage-1' … 'passage-4', gate }, each lid up before it comes and shut behind it. */
export const passing = (z) => ({
  ...Object.fromEntries(BAYS.map(([a, b], i) => { const mid = (a + b) / 2; return [`passage-${i + 1}`, ramp(z, mid - 2.1, mid - 0.9) * (1 - ramp(z, mid + 1.1, mid + 2.3))]; })),
  gate: ramp(z, 5.2, 6.9) * (1 - ramp(z, CLEAR_Z + 0.5, CLEAR_Z + 3)),
});
