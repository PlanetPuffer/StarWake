// The Gate, the story's last boss, second round: one ring that has swallowed the warships of both navies. Six great shells
// of the Bloom's lapped armour, each standing over the next one's front; a warship bent round the ring inside each, its
// decks and guns coming up out of it and its bow leaving it as a tooth; a throat lit red, with a door of eight petals; and
// the heart, a cocoon with a small ship in it. Two versions: C1 half metal, C2 nearly all Bloom.
// Kit lengths, 10 world units to one. The ring lies across z, its face to -z; its bows lead toward +angle.
import * as THREE from 'three';
import { LOOK, block, faces, horn, lames, solid } from '../../../src/gen/warships/crescentkit.js';
import { PAINTS, TAU, clamp, ease, gun, hash, mix, ship } from './blocks.js';

export const N = 6, R = 41, STEP = TAU / N, DOOR = 27, PETALS = 8;
const DEG = Math.PI / 180;
/** A place `r` out and `z` deep on the ring, `q` radians round from the arc's middle. */
export const on = (q, r, z) => [Math.cos(q) * r, Math.sin(q) * r, z];

// ---------- the outline of a shell ----------

/** Its outline, by its half width (out from the ring's middle line) and half depth (to the back): round from the front, by the outside. */
const OUTLINE = [[0.12, -1], [0.72, -0.82], [1, -0.28], [1, 0.32], [0.62, 0.9], [-0.4, 1], [-0.88, 0.6], [-1, 0], [-0.88, -0.62], [-0.45, -0.95]];
/** The deck's side of it: the faces a warship comes up through. */
const DECK = new Set([9, 0, 1]);
/** Half its width and depth at `d` degrees round its arc: heavy at its lip aft, slim where it goes in under the next. */
const girth = (d) => { const t = clamp((d + 34) / 70); return [mix(12.4, 8.2, ease(t)), mix(13, 9, ease(t))]; };
const ringAt = (g = 1) => (d) => { const [w, h] = girth(d); return OUTLINE.map(([u, v]) => on(d * DEG, R + u * w * g, v * h * g)); };
const outline = ringAt();
/** Which way a deck faces: out and to the front. */
const LEAN = 0.62, UP = [Math.sin(LEAN), 0, -Math.cos(LEAN)];

// ---------- the warships in it ----------

const KIND = ['compact', 'hegemony'], HULL = { compact: 'talon', hegemony: 'bastion' };
const tint = (hex, to, t) => new THREE.Color(hex).lerp(new THREE.Color(to), t).getHex();
/** A navy's paints with the living hull's red and green for its lights; `stain`: how far the Bloom has dulled them. */
const worn = (side, stain) => ({ ...Object.fromEntries(Object.entries(PAINTS[side]).map(([slot, hex]) => [slot, tint(hex, 0x5a4450, stain)])), vein: LOOK.paints.vein, lamp: PAINTS[side].lamp, fire: PAINTS[side].fire, flesh: 0xa9a08c, skin: 0x50394a, fibre: LOOK.paints.vein });
/** The Bloom's paints on a shell, with two slots for the plates of the navy's it has kept: `mark` its hull, `skin` its stripe. */
const grown = (side) => ({ ...LOOK.paints, body: 0x968e82, metal: 0xa89c86, mark: tint(PAINTS[side].body, 0x6a5a5c, 0.25), skin: tint(PAINTS[side].accent, 0x5a4450, 0.15) });

/** `draw` bent round the ring: a ship's length along it, bow to +angle, its deck facing `UP`, `lift` off the middle line; only what lies from `from` to `to` degrees, over `floor` and between the well's sides (`wide`) is kept. */
function bent(k, { s, lift, from, to, floor, middle = 0, wide }, draw) {
  const across = ([x, y, z]) => (Math.hypot(x, y) - R) * -UP[2] + z * UP[0], beside = (t) => t.every((p) => height(p) < 13 && (across(p) < -wide[0] || across(p) > wide[1]));
  const height = ([x, y, z]) => (Math.hypot(x, y) - R) * UP[0] + z * UP[2], angle = ([x, y]) => Math.atan2(y, x) / DEG;
  // Nor what faces down into the living hull, which nobody sees.
  const under = ([a, b, c]) => { const u = b.map((v, i) => v - a[i]), v = c.map((w, i) => w - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; return n[0] * UP[0] + n[2] * UP[2] < -0.2 * Math.hypot(...n); };
  k.without((...t) => under(t) || beside(t) || t.every((p) => height(p) < floor) || t.every((p) => angle(p) < from) || t.every((p) => angle(p) > to), () => k.turned(([x, y, z]) => {
    const q = middle * DEG - (z * s) / R, h = y * s + lift, w = -x * s;
    return on(q, R + h * Math.sin(LEAN) + w * Math.cos(LEAN), -h * Math.cos(LEAN) + w * Math.sin(LEAN));
  }, draw));
}
/** `draw` stood on the deck, `d` degrees round, `out` off the middle line, `side` across it: +y off the deck, -z round toward the bow. */
function decked(k, d, out, side, s, turn, draw) {
  const c = Math.cos(turn), n = Math.sin(turn);
  k.turned(([x0, y, z0]) => {
    const x = x0 * c + z0 * n, z = z0 * c - x0 * n, h = y * s + out, w = -x * s + side, [px, py, pz] = [R + h * Math.sin(LEAN) + w * Math.cos(LEAN), -z * s, -h * Math.cos(LEAN) + w * Math.sin(LEAN)], a = d * DEG;
    return [px * Math.cos(a) - py * Math.sin(a), px * Math.sin(a) + py * Math.cos(a), pz];
  }, draw);
}
/** A root of the living hull over a deck, from edge to edge of the opening. */
function root(k, points, r, paint = 'skin') { for (let i = 0; i < points.length - 1; i++) k.rod(points[i], points[i + 1], r * (1 - i * 0.12), { r1: r * (0.88 - i * 0.12), seg: 6, paint }); }

/** The warship of one arc: what of its decks stands over the living hull, and its great guns. */
const deck = (side, { s, half, wide }) => (k) => {
  bent(k, { s, wide, lift: side === 'compact' ? 6.4 : 5.6, from: -half - 1, to: half + 1, floor: 7.4, middle: side === 'compact' ? 6 : 3 }, () => k.coarser(0.5, () => ship(k, HULL[side], [0, 0, 0], [], 1)));
  const [a, b] = side === 'compact' ? [13.4, 12.8] : [12.6, 12.6];
  decked(k, half - 9, a, -1, 1.5, 0.5, () => gun(k, [0, 0, 0], [], 1, { n: 3, long: 10, up: 0.16 }));
  decked(k, -half + 6, b, -2.5, 1.35, -0.35, () => gun(k, [0, 0, 0], [], 1, { n: 3, long: 10, up: 0.2 }));
  // Roots of the living hull laid over its plates.
  for (let i = 0; i < 4; i++) {
    const d = -half + 4 + i * ((2 * half - 6) / 3), p = (u, f) => { const h = 13 + 1.4 * Math.sin(f * 3 + i), w = u; return on((d + f * 5 - 2) * DEG, R + h * Math.sin(LEAN) + w * Math.cos(LEAN), -h * Math.cos(LEAN) + w * Math.sin(LEAN)); };
    root(k, i % 2 ? [p(-11, 0), p(-6, 0.5), p(-2, 0.8)] : [p(11, 0), p(6, 0.6), p(1, 1)], 1.15);
  }
};

// ---------- the shell ----------

const STOPS = [-33, -17, 0, 17, 32];
/** One arc of the living hull: its lapped armour, the well a warship comes up out of, its engines and its own guns. */
const shell = (side, { half, open }) => (k) => {
  // The well's floor lies deep in it, the warship's hull over it.
  const well = (d) => outline(d).map((p, j) => (open.has(j) && open.has((j + 9) % 10) ? p.map((v, c) => mix(on(d * DEG, R, 0)[c], v, 0.62)) : p));
  for (let i = 0; i < STOPS.length - 1; i++) {
    const inside = Math.abs((STOPS[i] + STOPS[i + 1]) / 2) < half, shows = (j) => !(inside && open.has(j));
    // Laid from the bow aft, so each plate's after edge stands over the next one's front.
    lames(k, inside ? well : outline, [STOPS[i + 1], STOPS[i]], { lap: i ? 2.6 : 0, about: (d) => on(d * DEG, R, 0), out: shows, under: (j) => j === 3 || j === 6 || j === 8, swells: [0.95, i ? 1.05 : 1.1, i ? 1.02 : 1.06], cut: 1, rise: 0.5, salt: i * 7 + (side === 'compact' ? 1 : 4), ends: ['patch', 'dark'] });
  }
  // Plates of the ship it has swallowed, showing where its own have not grown over them.
  const at = ringAt(1.045);
  for (let i = 0; i < 16; i++) {
    const d = -30 + hash(i, 3) * 56, j = [2, 3, 4, 5, 7, 8][Math.floor(hash(i, 7) * 6)], w = 5 + hash(i, 5) * 4, [a, b] = [at(d), at(d + w)], cut = (p, q, t) => p.map((v, c) => mix(v, q[c], t)), u = 0.12 + hash(i, 9) * 0.3, v = u + 0.45, j1 = (j + 1) % 10;
    const low = [cut(a[j], a[j1], u), cut(a[j], a[j1], v), cut(b[j], b[j1], v), cut(b[j], b[j1], u)], high = low.map((p) => { const f = 1 + 0.75 / Math.hypot(...p.map((x, c) => x - on(d * DEG, R, 0)[c])), m = on((d + w / 2) * DEG, R, 0); return p.map((x, c) => m[c] + (x - m[c]) * f); });
    block(k, low, high, i % 4 === 0 ? 'skin' : 'mark');
  }
  // Light in the seams: along the well, and down the flanks.
  const lip = ringAt(0.99), run = (j, t, from, to, wide, paint) => { for (let d = from; d < to; d += 4) { if (hash(d, j * 3 + t) < 0.22) continue; const [a, b] = [lip(d), lip(d + 2.9)], p = (r, f) => r[j].map((x, c) => mix(x, r[(j + 1) % 10][c], f)), m = on((d + 1.4) * DEG, R, 0), up = (q, f) => q.map((x, c) => m[c] + (x - m[c]) * f); const low = [p(a, t), p(a, t + wide), p(b, t + wide), p(b, t)]; block(k, low.map((q) => up(q, 0.98)), low.map((q) => up(q, 1.115)), paint); } };
  run(2, 0.42, -31, 30, 0.12, 'vein');
  run(7, 0.4, -31, 30, 0.14, 'vein');
  run(4, 0.44, -28, 26, 0.1, 'vein');
  // Its two ends, seen when the ring breaks: red light behind ivory frames.
  for (const [d, way] of [[-33, -1], [32, 1]]) {
    const cut = (g, e) => ringAt(g)(d + way * e);
    solid(k, [cut(0.72, 0.1), cut(0.72, 0.5)], { paint: () => 'vein', ends: ['vein', 'vein'] });
    for (const [u, wide] of [[-0.45, 0.09], [0, 0.09], [0.45, 0.09]]) { const [w, h] = girth(d), p = (x, z, e) => on((d + way * e) * DEG, R + x * w, z * h); block(k, [p(u - wide, -0.84, 0.3), p(u + wide, -0.84, 0.3), p(u + wide, 0.84, 0.3), p(u - wide, 0.84, 0.3)], [p(u - wide * 0.6, -0.76, 1.8), p(u + wide * 0.6, -0.76, 1.8), p(u + wide * 0.6, 0.76, 1.8), p(u - wide * 0.6, 0.76, 1.8)], 'metal'); }
  }
  // Engines under its lip, burning back over the next arc.
  const fires = k.engines.length, [w, h] = girth(-33);
  for (const [u, v, r] of [[-0.1, 0.86, 3.7], [-0.72, 0.42, 3.1], [0.68, 0.62, 3.1]]) { const a = -34 * DEG, r0 = R + u * w, c = Math.cos(a), s = Math.sin(a); k.turned(([x, y, z]) => { const X = r0 + x, Y = -z; return [X * c - Y * s, X * s + Y * c, v * h + y]; }, () => horn(k, [0, 0, 2.5], r, 2.6)); }
  k.engines.length = fires;
  // Its own great gun, grown out of the inner shoulder: a ribbed barrel to the front, green in its mouth.
  for (const [d, r, z, s] of [[-24, R - 9.6, -8.5, 1], [22, R - 5.8, -7, 0.72]]) k.turned(([x, y, z0]) => { const a = d * DEG, X = r + x * s, Y = y * s; return [X * Math.cos(a) - Y * Math.sin(a), X * Math.sin(a) + Y * Math.cos(a), z + z0 * s]; }, () => {
    k.drum([0, 0], [[-13, 1.0, 1.0, 'lamp'], [-13, 1.5, 1.5, 'metal'], [-12, 1.9, 1.9, 'dark'], [-11.6, 1.3, 1.3, 'dark'], [-8.6, 1.5, 1.5, 'metal'], [-8.2, 2.3, 2.3, 'metal'], [-7.2, 2.4, 2.4, 'accent'], [-6.8, 1.9, 1.9, 'accent'], [-3.6, 2.4, 2.4, 'metal'], [-3.2, 3.4, 3.4, 'patch'], [2.5, 4.4, 4.4, 'patch']], { seg: 10, both: false });
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; k.rod([Math.cos(a) * 3.9, Math.sin(a) * 3.9, 0], [Math.cos(a) * 1.9, Math.sin(a) * 1.9, -9.5], 0.7, { r1: 0.25, seg: 5, paint: 'metal' }); }
  });
};
/** Where an arc's grown guns have their mouths, from the ring's middle: [degrees round, out, deep]. */
export const MOUTHS = [[-24, R - 9.6, -21.5], [22, R - 5.8, -16.4]];

/** A lid over the well, `n` 0 the inner one and 1 the outer: two leaves that meet along the deck. */
const LIDS = [{ hinge: 9, faces: [[9, 0], [0, 0.55]] }, { hinge: 2, faces: [[0, 0.55], [1, 0], [2, 0]] }];
const lidRing = (n, half) => (d) => {
  const at = (g) => { const o = ringAt(g)(d); return LIDS[n].faces.map(([j, f]) => o[j].map((x, c) => mix(x, o[(j + 1) % 10][c], f))); };
  return [...at(1.13), ...at(1.04).toReversed()];
};
const lid = (n, half) => (k) => {
  const stops = [half + 3, half / 3, -half / 3, -half - 3], at = lidRing(n, half), faced = LIDS[n].faces.length - 1;
  for (let i = 0; i < 3; i++) solid(k, [stops[i], mix(stops[i + 1], stops[i], 0.02), stops[i + 1] - (i < 2 ? 1.5 : 0)].map((d, m) => at(d).map((p) => { const c = on(d * DEG, R, 0), g = [0.975, 1.02, 1.0][m]; return p.map((x, q) => c[q] + (x - c[q]) * g); })), {
    paint: (m, j) => (j === faced + 1 + (n ? 0 : 0) ? 'flesh' : m ? 'metal' : 'patch'), ends: ['patch', 'patch'],
    armour: (m, j) => (m ? null : j < faced ? { paint: hash(i * 3 + j, n) > 0.8 ? 'mark' : 'body', rise: 0.6, gap: 0.3, slope: 0.25, cut: 1 } : j > faced && j < 2 * faced + 1 ? { paint: 'vein', rise: 0.12, gap: 0.9, cut: 2 } : null),
  });
};
/** The line a lid turns about: its hinge at the middle of the arc. */
const hingeOf = (n) => { const [x, , z] = ringAt(1.06)(0)[LIDS[n].hinge]; return [x, 0, z]; };

// ---------- the bows ----------

/** Where the plates of a bow's sleeve meet, along it. */
const SLEEVE = [-4, 5, 13, 20, 26];
const BLADE = { d: 21, r: R + 4.5, z: -3.5, out: 0.2 };
/** How far a bow slides out of its shell as it swings. */
const SLIDE = 5;
/** A bow, leaving its shell: along +y from its root, the warship's own... */
const bow = (side, { sleeve }) => (k) => {
  const s = side === 'compact' ? 0.72 : 0.6, back = side === 'compact' ? 2 : 6;
  k.without((...t) => t.every((p) => p[1] < SLEEVE[sleeve] - 3), () => k.turned(([x, y, z]) => [y * s, (back - z) * s + (side === 'compact' ? 3 : 7), -x * s], () => k.coarser(0.5, () => ship(k, HULL[side], [0, 0, 0], [], 1))));
};
/** ...and the living hull's plates over the rest of it. */
const sleeved = (side, { sleeve }) => (k) => {
  const [wide, tall] = side === 'compact' ? [11.5, 9.4] : [13, 9.6];
  const at = (y) => { const t = clamp((y + 4) / 34), w = wide * mix(1, side === 'compact' ? 0.42 : 0.62, t), h = tall * mix(1, 0.52, t); return [[0.16, 1], [0.8, 0.5], [1, -0.1], [0.5, -0.9], [-0.5, -0.9], [-1, -0.1], [-0.8, 0.5], [-0.16, 1]].map(([a, b]) => [b * h - 0.6, y, a * w]); };
  const stops = SLEEVE.slice(0, sleeve + 1).toReversed();
  lames(k, at, stops, { lap: 1.6, cut: 1, about: (y) => [0, y, 0], under: (j) => j === 2 || j === 4, swells: [0.9, 1.1, 1.04], rise: 0.4, salt: side === 'compact' ? 2 : 6, ends: ['dark', 'patch'] });
  // An ivory spine down its outer edge, and light where the plates meet the metal.
  for (let y = 0; y < stops[0] - 3; y += 7) { const h = at(y)[0][0]; block(k, [[h - 0.5, y, -0.9], [h - 0.5, y, 0.9], [h - 0.8, y + 8, 0.7], [h - 0.8, y + 8, -0.7]], [[h + 2, y + 1.5, -0.35], [h + 2, y + 1.5, 0.35], [h + 1, y + 8.4, 0.3], [h + 1, y + 8.4, -0.3]], 'metal'); }
  for (const e of [1, -1]) for (let y = 1; y < stops[0] - 2; y += 4) { const p = at(y)[e > 0 ? 2 : 5], q = at(y + 2.6)[e > 0 ? 2 : 5]; block(k, [[p[0] - 1.8, p[1], p[2] * 0.95], [p[0] - 0.9, p[1], p[2] * 0.95], [q[0] - 0.9, q[1], q[2] * 0.95], [q[0] - 1.8, q[1], q[2] * 0.95]], [[p[0] - 1.8, p[1], p[2] * 1.16], [p[0] - 0.9, p[1], p[2] * 1.16], [q[0] - 0.9, q[1], q[2] * 1.16], [q[0] - 1.8, q[1], q[2] * 1.16]], 'vein'); }
};

// ---------- the throat, its door and the heart ----------

const throat = (k) => {
  k.drum([0, 0], [[-7, DOOR + 1.2, DOOR + 1.2, 'metal'], [-6, DOOR + 3.4, DOOR + 3.4, 'patch'], [5, DOOR + 4.4, DOOR + 4.4, 'patch'], [8, DOOR + 2, DOOR + 2, 'metal'], [7.4, DOOR + 0.9, DOOR + 0.9, 'dark'], [-6.4, DOOR + 0.9, DOOR + 0.9, 'dark'], [-7, DOOR + 1.2, DOOR + 1.2, 'dark']], { seg: 48, both: false });
  for (let i = 0; i < 40; i++) { // red light between ivory frames, as in the Crescent's curve
    const q = (i / 40) * TAU, frame = i % 2 === 0, w = frame ? 0.05 : 0.04, [z0, z1] = frame ? [-6.6, 7.6] : [-5.4, 6.2], r = DOOR + 1.1, rise = frame ? 1.5 : 0.5;
    block(k, [on(q - w, r, z0), on(q + w, r, z0), on(q + w, r, z1), on(q - w, r, z1)], [on(q - w * 0.7, r - rise, z0 + 1), on(q + w * 0.7, r - rise, z0 + 1), on(q + w * 0.7, r - rise, z1 - 1), on(q - w * 0.7, r - rise, z1 - 1)], frame ? 'metal' : 'vein');
  }
  for (let i = 0; i < 12; i++) { const q = ((i + 0.5) / 12) * TAU, p = (r, z, e) => on(q + e / r, r, z); block(k, [p(DOOR + 1, -6, -3.4), p(DOOR + 1, -6, 3.4), p(DOOR + 5.6, -4, 3), p(DOOR + 5.6, -4, -3)], [p(DOOR + 1.6, -9, -2.2), p(DOOR + 1.6, -9, 2.2), p(DOOR + 4.4, -8, 2), p(DOOR + 4.4, -8, -2)], i % 3 ? 'body' : 'metal'); }
};
/** A petal of the door, its hinge at 0, lying toward -x: lapped plates to a point, red within. */
const petal = (k) => {
  const half = Math.tan(Math.PI / PETALS), at = (x) => { const w = Math.max(0.35, (DOOR - x) * half * 0.985), t = 1 - x / DOOR, rise = 0.6 + 2.2 * t; return [[0.12, -rise - 1.3], [0.72, -rise * 0.7 - 0.9], [1, -0.5], [0.94, 1], [-0.94, 1], [-1, -0.5], [-0.72, -rise * 0.7 - 0.9], [-0.12, -rise - 1.3]].map(([a, z]) => [-x, a * w, z]); };
  lames(k, at, [25.6, 17, 8.5, 0], { lap: 1.1, cut: 1, about: (x) => [-x, 0, 0], under: (j) => j === 1 || j === 5 || j === 2 || j === 4, swells: [0.96, 1.05, 1.02], rise: 0.4, salt: 3, ends: ['metal', 'patch'] });
  for (const e of [1, -1]) block(k, [[-1, e * DOOR * half * 0.93, -0.5], [-1, e * DOOR * half * 0.99, -0.5], [-24, e * 1.6, -0.5], [-24, e * 0.9, -0.5]], [[-1, e * DOOR * half * 0.93, -1.5], [-1, e * DOOR * half * 0.99, -1.5], [-24, e * 1.6, -1.6], [-24, e * 0.9, -1.6]], 'vein');
  k.rod([-1, 0, -5.2], [-22, 0, -2.6], 0.9, { r1: 0.4, seg: 5, paint: 'metal' });
  for (const [x0, x1, y] of [[3, 11, 0], [13, 19, 0], [3.5, 9, 5.2], [3.5, 9, -5.2]]) block(k, [[-x0, y - 1.1, 0.9], [-x0, y + 1.1, 0.9], [-x1, y * 0.62 + 0.7, 0.9], [-x1, y * 0.62 - 0.7, 0.9]], [[-x0, y - 1.1, 1.5], [-x0, y + 1.1, 1.5], [-x1, y * 0.62 + 0.7, 1.5], [-x1, y * 0.62 - 0.7, 1.5]], 'vein');
};
const HEART = { ...LOOK.paints, body: 0xb9ad9f, vein: 0xffc070, lamp: 0xffe0a8 };
/** The heart: a cocoon of ivory ribs round a gold light. */
const heart = (k) => k.place([0, 0, 0], 2, () => {
  k.drum([0, 0], [[-5.6, 0.4, 0.4, 'lamp'], [-3.6, 2.5, 2.5, 'lamp'], [0, 3.3, 3.3, 'lamp'], [3.6, 2.4, 2.4, 'lamp'], [6, 0.4, 0.4, 'lamp']], { seg: 10, both: false });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, p = (r, z, t = 0) => [Math.cos(a + t) * r, Math.sin(a + t) * r, z], line = [p(0.8, -8.5), p(3.4, -4.6, 0.12), p(4.5, 0, 0.25), p(3.5, 4.8, 0.4), p(1, 8.5, 0.55)]; for (let j = 0; j < 4; j++) k.rod(line[j], line[j + 1], [0.35, 0.8, 0.8, 0.6][j], { r1: [0.8, 0.8, 0.6, 0.3][j], seg: 5, paint: i % 2 ? 'metal' : 'body' }); }
  for (const z of [-3.4, 3.4]) k.drum([0, 0], [[z - 0.6, 3.7, 3.7, 'patch'], [z - 0.4, 4.3, 4.3, 'accent'], [z + 0.4, 4.3, 4.3, 'patch'], [z + 0.6, 3.7, 3.7, 'patch'], [z - 0.6, 3.7, 3.7, 'patch']], { seg: 16, both: false });
});
/** What holds it in the throat, once the door is gone from round it: three grown arms, lit along them. */
const arms = (k) => { for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + TAU / 4 + 0.2, p = (r, t, z) => [Math.cos(a + t) * r, Math.sin(a + t) * r, z], line = [p(DOOR + 1.5, 0, 2), p(20, 0.12, 4), p(13, 0.3, 3), p(7, 0.5, 1)]; for (let j = 0; j < 3; j++) { k.rod(line[j], line[j + 1], [6, 4.4, 3.6][j], { r1: [4.4, 3.6, 3][j], seg: 6, paint: j % 2 ? 'accent' : 'patch' }); k.rod(line[j].map((v, c) => v - (c === 2 ? [5.6, 4.1, 3.3][j] : 0)), line[j + 1].map((v, c) => v - (c === 2 ? [4.1, 3.3, 2.7][j] : 0)), 0.5, { seg: 5, paint: 'vein' }); } } };

/** The armour the throat grows for itself when the ring is gone: eight lapped shells, a petal's hinge between each two. */
const collar = (k) => {
  for (let i = 0; i < PETALS; i++) {
    const a = ((i + 0.5) / PETALS) * 360, at = (d) => { const t = clamp((d - a) / 47), w = mix(8.4, 5, t), h = mix(10, 7, t); return OUTLINE.map(([u, v]) => on(d * DEG, DOOR + 7.4 + u * w, 1 + v * h)); };
    lames(k, at, [a + 47, a + 23, a], { lap: 2, about: (d) => on(d * DEG, DOOR + 7.4, 1), under: (j) => j === 3 || j === 6 || j === 8, swells: [0.94, 1.08, 1.03], cut: 1, rise: 0.45, salt: i, ends: ['patch', 'patch'] });
    for (let d = a + 4; d < a + 40; d += 5) { const p = (r, z, e) => on((d + e) * DEG, r, z); block(k, [p(DOOR + 9, -9, 0), p(DOOR + 11, -9, 0), p(DOOR + 11, -9, 3.2), p(DOOR + 9, -9, 3.2)], [p(DOOR + 9, -10.6, 0), p(DOOR + 11, -10.6, 0), p(DOOR + 11, -10.6, 3.2), p(DOOR + 9, -10.6, 3.2)], 'vein'); }
  }
};

// ---------- the whole ----------

const Z = new THREE.Vector3(0, 0, 1), LEANS = new THREE.Vector3(0.9, 0.44, 0), V = new THREE.Vector3(), Q = new THREE.Quaternion();
/** Where the heart lies in the throat's rim when the door is open. */
export const NEST = [0, DOOR + 0.5, -4];
/**
 * How arc `i` stands: { turn, at }. With the ring `apart` (0 to 1) every other arc goes out to a wider wheel, which leans over and turns against
 * the near one by `roll`; `lost` (0 to 1): all adrift.
 */
export function stands(i, { apart = 0, roll = 0, spin = 0, lost = 0, loose = {} }) {
  const wide = i % 2, a = i * STEP + spin + (wide ? -roll : roll), u = ease(apart), tilt = Q.setFromAxisAngle(LEANS, wide ? 0.3 * u : -0.12 * u).clone(), go = u * (wide ? 34 : 7) + lost * (50 + 30 * hash(i, 3)) + (loose[i] ?? 0);
  const at = V.set(Math.cos(a) * go, Math.sin(a) * go, lost * 40 * (hash(i, 8) - 0.5)).applyQuaternion(tilt).toArray();
  return { at, turn: tilt.multiply(new THREE.Quaternion().setFromAxisAngle(Z, a)).multiply(new THREE.Quaternion().setFromAxisAngle(LEANS, lost * (hash(i, 5) - 0.5) * 2)) };
}
const VERSIONS = {
  // Half and half: the warship's whole deck side is bare, and the living hull holds it from beneath and behind.
  C1: { s: 0.76, half: 29, open: new Set([9, 0, 1, 2]), wide: [15, 13], sleeve: 1, stain: 0.05, lids: false },
  // Nearly all Bloom: a warship shows only in the well at the middle of each shell, and at the point of its bow.
  C2: { s: 0.6, half: 17, open: DECK, wide: [9.5, 7], sleeve: 4, stain: 0.22, lids: true },
};
/** What is meant: a warship is cut where the living hull covers it, so some of its shapes draw nothing at all. */
const CUT = 'the part of the warship that lies in the living hull is left out', DROPPED = ['hull', 'plate', 'box', 'drum', 'bell', 'rod', 'other'];
const allow = [...Array.from({ length: N }, (_, i) => ['deck', 'bow'].flatMap((part) => DROPPED.map((shape) => ({ kind: 'flat', part: `${shape} of ${part}${i}`, why: CUT })))).flat(), { kind: 'carried', part: 'heart', why: 'hangs in the light behind the door, on nothing' }, ...Array.from({ length: N }, (_, i) => ({ kind: 'carried', part: `arc${i}`, why: 'the ring breaks: its arcs fly on their own engines' }))];
const petals = () => Object.fromEntries(Array.from({ length: PETALS }, (_, j) => { const a = (j / PETALS) * TAU; return [`petal${j}`, { draw: petal, on: 'body', at: on(a, DOOR, -1.5), stood: [0, 0, a] }]; }));
const made = (name, v) => ({
  name, allow, travel: { wake: [0, 1], door: [0, 1], unfold: [0, 1], apart: [0, 1] }, origin: true, unit: 10, radius: 60, paints: LOOK.paints,
  pieces: {
    body: { draw: throat },
    ...Object.fromEntries(Array.from({ length: N }, (_, i) => {
      const side = KIND[i % 2];
      return [
        [`arc${i}`, { draw: shell(side, v), paints: grown(side) }],
        [`deck${i}`, { draw: deck(side, v), paints: worn(side, v.stain), on: `arc${i}` }],
        ...(v.lids ? [0, 1].map((n) => { const h = hingeOf(n); return [`lid${n}${i}`, { draw: (k) => k.turned((p) => p.map((x, c) => x - h[c]), () => lid(n, v.half)(k)), paints: grown(side), on: `arc${i}`, at: h }]; }) : []),
        [`blade${i}`, { draw: sleeved(side, v), paints: grown(side), on: `arc${i}`, at: on(BLADE.d * DEG, BLADE.r, BLADE.z), stood: [0, 0, BLADE.d * DEG] }],
        [`bow${i}`, { draw: bow(side, v), paints: worn(side, v.stain), on: `blade${i}` }],
      ];
    }).flat()),
    ...petals(),
    heart: { draw: heart, paints: HEART, on: 'body' },
  },
  /**
   * `wake`: its lids open and the warships' decks up out of it; `door`: 0 shut, 1 its petals back and the heart in the rim; `unfold`: its bows swung
   * out as one; `apart`, `roll`, `lost`, `spin`: `stands`; `out`: arcs that are away; `husk`: its arcs alone, the heart gone out of them.
   */
  pose(s, p) {
    const { wake = 0, door = 0, unfold = 0, spin = 0, out = [], husk = false } = s;
    p.body.rotation.z = spin;
    p.body.visible = !husk;
    for (let i = 0; i < N; i++) {
      const arc = p[`arc${i}`], { at, turn } = stands(i, s), w = clamp(wake * 1.3 - (i % 3) * 0.1);
      arc.visible = !out.includes(i);
      arc.position.fromArray(at); arc.quaternion.copy(turn);
      p[`deck${i}`].position.fromArray(UP).multiplyScalar(v.lids ? -7.5 * (1 - w) : 0);
      if (v.lids) { p[`lid0${i}`].rotation.y = 1.75 * w; p[`lid1${i}`].rotation.y = -1.15 * w; }
      // As the ring breaks, a bow of the near wheel swings clear of the arc that goes out past it.
      const swing = Math.max(unfold, i % 2 ? 0 : Math.sin(Math.PI * clamp((s.apart ?? 0) * 1.05)) ** 0.5);
      p[`blade${i}`].rotation.z = -BLADE.out - swing * 1.02; p[`blade${i}`].position.x = swing * SLIDE;
    }
    for (let j = 0; j < PETALS; j++) { const u = clamp(door * 1.12 - (j % 2) * 0.1); p[`petal${j}`].rotation.y = u * 1.5; p[`petal${j}`].position.x = -4.2 * u; }
    p.heart.position.set(NEST[0] * door, NEST[1] * door, mix(19, NEST[2], door));
    p.heart.rotation.y = door * Math.PI / 2;
    p.heart.scale.setScalar(mix(1, 0.42, door));
  },
});
export const C1 = made('C1', VERSIONS.C1), C2 = made('C2', VERSIONS.C2);
/** What is left when the ring is gone: the throat in armour it has grown for itself, the door thrown wide behind it, the heart bare on three arms. */
export const HEART_BARE = {
  name: 'the heart', origin: true, unit: 10, radius: 45, paints: LOOK.paints, travel: { grown: [0, 1] },
  pieces: { body: { draw: throat }, ...petals(), arms: { draw: arms, on: 'body' }, collar: { draw: collar, on: 'body' }, heart: { draw: heart, paints: HEART, on: 'body' } },
  /** `grown`: 0 as the door stood, 1 its petals thrown back and its armour grown; `thrown`: its petals gone out from it, whirling (`whirl`); `spin`. */
  pose({ grown = 1, spin = 0, thrown = 0, whirl = 0 }, p) {
    p.body.rotation.z = spin;
    p.collar.scale.setScalar(mix(0.86, 1, grown));
    for (let j = 0; j < PETALS; j++) { p[`petal${j}`].rotation.y = 1.5 + grown * 1.2; p[`petal${j}`].position.x = mix(-4.2, 15, grown) + thrown * 90; if (thrown) p[`petal${j}`].rotation.set(0, Math.PI, whirl + j, 'YXZ'); }
  },
};
/** One arc loose of the ring, drawn about its own middle, its bow to +y: open, its guns up. */
export const LOOSE = Object.fromEntries(KIND.map((side) => {
  const v = VERSIONS.C2, about = (draw) => (k) => k.turned(([x, y, z]) => [x - R, y, z], () => draw(k)), at = on(BLADE.d * DEG, BLADE.r, BLADE.z);
  return [side, {
    name: `loose arc ${side}`, origin: true, unit: 10, radius: 40, paints: grown(side),
    pieces: {
      arc: { draw: about(shell(side, v)) }, deck: { draw: about(deck(side, v)), paints: worn(side, v.stain), on: 'arc' }, lid0: { draw: (k) => { const h = hingeOf(0); k.turned((p) => p.map((x, c) => x - h[c]), () => lid(0, v.half)(k)); }, on: 'arc', at: hingeOf(0).map((x, c) => (c ? x : x - R)) },
      lid1: { draw: (k) => { const h = hingeOf(1); k.turned((p) => p.map((x, c) => x - h[c]), () => lid(1, v.half)(k)); }, on: 'arc', at: hingeOf(1).map((x, c) => (c ? x : x - R)) },
      blade: { draw: sleeved(side, v), on: 'arc', at: [at[0] - R, at[1], at[2]], stood: [0, 0, BLADE.d * DEG] }, bow: { draw: bow(side, v), paints: worn(side, v.stain), on: 'blade' },
    },
    pose(_, p) { p.lid0.rotation.y = 1.75; p.lid1.rotation.y = -1.15; p.blade.rotation.z = -BLADE.out; },
  }];
}));
/** Where the point of arc `i`'s bow is, in the arc's own frame, swung out `unfold`. */
export const bowPoint = (unfold = 0, long = 37) => { const a = BLADE.d * DEG - BLADE.out - unfold * 1.02, [x, y, z] = on(BLADE.d * DEG, BLADE.r, BLADE.z); return [x - Math.sin(a) * long + Math.cos(BLADE.d * DEG) * unfold * SLIDE, y + Math.cos(a) * long + Math.sin(BLADE.d * DEG) * unfold * SLIDE, z]; };
/** A small gate, 14 across: five lapped shells round a green light, red in their seams. It can be shot shut. */
export const SMALL = {
  name: 'small gate', origin: true, unit: 10, radius: 9, paints: LOOK.paints, pieces: { body: { draw: (k) => {
    for (let i = 0; i < 5; i++) {
      const a = i * 72, at = (d) => { const t = clamp((d - a) / 76), w = mix(2.3, 1.2, t), h = mix(2.6, 1.5, t); return OUTLINE.map(([u, v]) => on(d * DEG, 6.4 + u * w, v * h)); };
      lames(k, at, [a + 76, a + 38, a], { lap: 3, about: (d) => on(d * DEG, 6.4, 0), under: (j) => j === 3 || j === 6 || j === 8, swells: [0.92, 1.12, 1.04], cut: 1, rise: 0.15, salt: i, ends: ['vein', 'patch'] });
      k.rod(on((a + 4) * DEG, 8.2, 0), on((a - 16) * DEG, 11, -1), 0.7, { r1: 0.1, seg: 5, paint: 'metal' });
    }
    k.drum([0, 0], [[-0.5, 4.9, 4.9, 'lamp'], [0.5, 5.6, 5.6, 'lamp'], [0.5, 4.7, 4.7, 'lamp'], [-0.5, 4.9, 4.9, 'lamp']], { seg: 20, both: false });
  } } }, pose() {},
};
