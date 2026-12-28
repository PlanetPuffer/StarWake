// The body of a sky fortress, in either navy's cut (`style`, index.js): a deep belted hull on a keel, wings that carry its fans, a
// castle of three decks with great braces from it down to each fan, jaws for a bow, and what pushes it. Places are the plan's
// (../fortplan.js), in the ship kit's units; what the two navies draw alike is here, what only one has in its style.
import { beam, block, door, faces, hatch, loft, ngon, pipe, run, rungs, solid, stack } from '../shipkit/groundparts.js';
import { SIDES, joint, mast, plate, rail } from '../walkers/shared.js';
import { both, clad, dress, level, number } from './parts.js';

const row = (z, right) => [z, both(right)];
/** Lit ports from `a` to `b` on a side that looks out to `s`, every third one dark. */
const ports = (k, s, a, b, n, { w = 0.22, h = 0.12, skip = (i) => i % 4 === 2 } = {}) => {
  for (let i = 0; i < n; i++) if (!skip(i)) {
    const [x, y, z] = a.map((v, j) => v + ((b[j] - v) * i) / (n - 1)), q = [[s * x, y - h / 2, z - w / 2], [s * x, y - h / 2, z + w / 2], [s * x, y + h / 2, z + w / 2], [s * x, y + h / 2, z - w / 2]];
    faces(k, [s > 0 ? q.toReversed() : q], 'vein');
  }
};

/** The belted hull, its keel in steps under it, and what runs along both. */
export function hull(k, style) {
  const belt = (w, top, bot) => style.belt.map(([x, y]) => [x * w, y > 0 ? y * top : y * -bot]), n = style.belt.length, deck = n - 1;
  const h = loft(k, [[-9.2, 3.15, 1.75, -2.3], [-4.6, 3.75, 1.9, -2.5], [4.8, 3.75, 1.9, -2.5], [9.6, 3.1, 1.8, -2.1], [12.2, 2.3, 1.3, -1.3]].map(([z, w, t, b]) => row(z, belt(w, t, b))), { ends: ['soot', 'dark'], paint: (b, j) => (style.waist.includes(Math.min(j, 2 * n - 2 - j)) ? 'dark' : 'body') });
  clad(k, h, style, { // (but where its wings' roots cover it)
     salt: 3, size: 1.35, over: (b, j) => j !== 2 * n - 1 && !style.waist.includes(Math.min(j, 2 * n - 2 - j)) && !(j === deck && b === 1) && !(b === 1 && Math.min(j, 2 * n - 2 - j) === 3), accent: (b, j, u, v, nu, nv) => style.sash(b, Math.min(j, 2 * n - 2 - j) === n - 2, v / nv) });
  const keel = (w, y0, y1) => style.keel.map(([x, y]) => [x * w, y1 + (y0 - y1) * y]);
  const d = loft(k, [[-8.7, 1.3, -1.8, -2.7], [-6.2, 2.4, -1.9, -5.0], [-3.0, 2.85, -2.0, -6.1], [4.2, 2.85, -2.0, -6.1], [6.6, 2.1, -1.9, -5.3], [11.2, 0.9, -1.5, -2.8]].map(([z, w, a, b]) => row(z, keel(w, a, b))), { ends: ['dark', 'dark'], paint: (b, j) => (b === 2 && j % 2 ? 'patch' : 'body') });
  const m = 2 * style.keel.length;
  clad(k, d, style, { salt: 31, over: (b, j) => j !== m / 2 - 1 && !(b === 2 && j === m - 1), size: 1.5 });
  style.skeg(k);
  k.detail(() => { // along its bottom: a trench of pipes, and doors over what it is loaded by
    for (const x of [-0.55, 0, 0.55]) pipe(k, [x, -6.16, -2.7], [x, -6.16, -1.95], 0.13, { n: 5, paint: 'metal', ends: [true, true] });
    for (const z of [3.35, 7.2]) for (const s of SIDES) block(k, [0.75, 0.12, z > 5 ? 1.5 : 1.0], [s * 0.45, z > 5 ? -5.22 : -6.18, z], { paint: 'patch' });
  });
  for (const s of SIDES) {
    ports(k, s, [2.86, -2.62, -2.6], [2.86, -2.62, 3.8], 13); ports(k, s, [2.86, -3.3, -2.6], [2.86, -3.3, 3.8], 13, { skip: (i) => i % 5 === 1 || i % 7 === 3 });
    k.detail(() => { for (const y of style.pipes) run(k, [[s * 3.7, y, -0.9], [s * 3.78, y, 0.2], [s * 3.78, y, 2.4], [s * 3.7, y, 3.4]], 0.08, { paint: 'metal' }); });
    for (const z of [-2.4, 0.9, 3.6]) beam(k, [[s * 2.0, -2.2, z], [s * 4.6, -2.3, z * 1.25], [s * 5.6, -1.7, z * 1.4]], [[0.9, 1.3], [0.7, 0.9], [0.5, 0.6]], { paint: z < 0 ? 'patch' : 'body', side: [0, 0, 1] }); // the pylons its wings stand on
    block(k, [0.5, 0.7, 1.1], [s * 2.8, -4.6, -1.9], { paint: 'dark', top: [0.7, 0.8] }); // the ballast pumps' boxes, their outfall under them
    k.detail(() => { pipe(k, [s * 2.9, -4.5, -1.6], [s * 2.6, -6.3, -1.6], 0.13, { n: 6, paint: 'metal' }); pipe(k, [s * 2.9, -4.5, -2.2], [s * 2.6, -6.3, -2.2], 0.13, { n: 6, paint: 'metal' }); });
  }
}

/** The bow: two jaws round its launching deck, each a tub on its own hinge; `jaws` opens them and lights what is in them. */
export function jaws(k, rig, style) {
  const across = (w, y0, y1, t) => [[-w, y0], [w, y0], [w * t, y1], [-w * t, y1]], [ut, lt] = style.jawTaper;
  // Its cheeks stand still: the hinge is in them, and the navy's number on them.
  for (const s of SIDES) {
    const c = loft(k, [[-12.1, 3.0, 3.25, 0.7], [-11.2, 3.0, 3.6, 1.25], [-8.8, 3.0, 3.75, 1.7]].map(([z, a, b, y]) => [z, [[s * a, -y * 1.1], [s * b, -y * 0.6], [s * b, y * 0.6], [s * a, y]]]), { ends: ['accent', 'dark'], paint: 'body' });
    clad(k, c, style, { salt: 51, over: (b, j) => j < 3, size: 0.8 });
    pipe(k, [s * 2.7, 1.25, -9.2], [s * 3.95, 1.25, -9.2], 0.34, { n: 10, paint: 'metal', ends: [true, true] });
    pipe(k, [s * 2.7, -1.45, -9.2], [s * 3.95, -1.45, -9.2], 0.4, { n: 10, paint: 'metal', ends: [true, true] });
  }
  rig.act('jaws', { how: 'turn', hinge: [0, 1.25, -9.2], axis: [1, 0, 0], turn: 0.2 }, () => {
    const up = loft(k, style.upper.map(([z, w, y0, y1]) => [z, across(w, y0, y1, ut)]), { ends: ['accent', 'dark'], paint: (b, j) => (j === 0 ? 'dark' : 'body') });
    for (let b = 0; b < style.upper.length - 1; b++) { dress(k, up.face(b, 2), style, { salt: 4 + b, rise: 1.2, accent: style.brow(b) }); for (const j of [1, 3]) dress(k, up.face(b, j), style, { salt: 14 + b, size: 0.8 }); }
    for (const s of SIDES) loft(k, style.upper.map(([z, w, y0]) => [z, [[s * (w - 0.42), 0.05], [s * w, 0.05], [s * w, y0 + 0.02], [s * (w - 0.42), y0 + 0.02]]]), { ends: ['accent', 'dark'], paint: (b, j) => (j === 0 ? 'metal' : j === 3 ? 'dark' : 'body') });
    for (const x of [-1.5, -0.5, 0.5, 1.5]) block(k, [0.16, 0.2, 3.2], [x, 0.72, -10.9], { paint: 'dark' }); // ribs in its roof
    for (const s of SIDES) block(k, [0.14, 0.12, 2.6], [s * 1.0, 0.74, -10.9], { paint: 'lamp' }); // the deck's own lights, over it
    style.crest(k);
  });
  rig.act('jaws', { how: 'turn', hinge: [0, -1.45, -9.2], axis: [-1, 0, 0], turn: 0.36 }, () => {
    const low = loft(k, style.lower.map(([z, w, y0, y1]) => [z, across(w, y0, y1, lt)]), { ends: ['accent', 'dark'], paint: (b, j) => (j === 0 ? 'patch' : 'body') });
    for (let b = 0; b < style.lower.length - 1; b++) { dress(k, low.face(b, 2), style, { salt: 24 + b, rise: 1.2 }); for (const j of [1, 3]) dress(k, low.face(b, j), style, { salt: 34 + b, size: 0.8, accent: () => b === 0 && !style.lapped }); }
    for (const s of SIDES) {
      loft(k, style.lower.map(([z, w, y0]) => [z, [[s * (w - 0.34), y0 - 0.02], [s * w, y0 - 0.02], [s * w, -0.06], [s * (w - 0.34), -0.06]]]), { ends: ['accent', 'dark'], paint: (b, j) => (j === 2 ? 'metal' : j === 3 ? 'dark' : 'body') });
      for (let i = 0; i < 6; i++) block(k, [0.18, 0.16, 0.42], [s * 1.55, style.floor(-9.9 - i * 0.72) - 0.1, -9.9 - i * 0.72], { paint: 'lamp' }); // down both sides of its deck
      block(k, [0.09, 0.1, 3.6], [s * 0.55, style.floor(-11) - 0.02, -11.2], { paint: 'metal' }); // the rails they run out on
    }
    for (let i = 0; i < 3; i++) block(k, [0.7, 0.05, 0.5], [0, style.floor(-10 - i * 1.3), -10 - i * 1.3], { paint: i % 2 ? 'dark' : 'accent' });
  });
  // The hangar behind: a black mouth in the hull, its doors' frame, a strip of light over each, and a fighter's worth of deck between.
  block(k, [4.7, 1.9, 0.3], [0, -1.0, -9.22], { paint: 'soot' });
  for (const x of [-2.35, 0, 2.35]) block(k, [0.28, 1.95, 0.42], [x, -1.0, -9.36], { paint: 'patch' });
  for (const s of SIDES) {
    rig.act('jaws', {}, () => { block(k, [1.6, 0.14, 0.24], [s * 1.18, 0.5, -9.42], { paint: 'lamp' }); block(k, [0.1, 1.1, 0.24], [s * 2.02, -0.85, -9.42], { paint: 'lamp' }); });
    for (const y of [-0.9, -0.5, -0.1]) block(k, [1.5, 0.1, 0.2], [s * 1.18, y, -9.4], { paint: 'dark' });
  }
}

/** What carries the fans: a root each side in two decks, a cheek before the front fan, a heel behind the aft one, and between them the outer keep with its gun. */
export function wings(k, style) {
  for (const s of SIDES) {
    const up = (pts, rows, o) => { const m = pts.reduce((q, p) => [q[0] + p[0] / pts.length, q[1] + p[1] / pts.length], [0, 0]); return stack(k, rows.map(([y, f]) => [y, pts.map(([x, z]) => [s * (m[0] + (x - m[0]) * f), m[1] + (z - m[1]) * f])]), { ends: ['dark', 'body'], paint: 'body', ...o }); };
    const top = (pts, y, o) => dress(k, (s > 0 ? pts : pts.toReversed()).map(([x, z]) => [s * x, y, z]).toReversed(), style, o); // (wound to look up)
    // The root, over a dark arch that its spars show in.
    const root = [[2.8, -1.7], [6.2, -0.7], [6.2, 2.5], [2.8, 3.5]];
    up(root, [[-0.9, 0.96], [0.4, 1], [1.3, 0.97]]); top([[2.9, -1.5], [6.0, -0.6], [6.0, 2.4], [2.9, 3.2]], 1.3, { salt: 61, size: 1.1 });
    up([[2.8, -0.9], [7.4, -0.1], [7.4, 1.9], [2.8, 2.7]], [[-2.1, 0.8], [-0.9, 1]], { paint: 'dark', ends: ['dark', null] });
    for (const z of [-0.2, 0.9, 2.0]) beam(k, [[s * 3.2, -2.3, z], [s * 5.2, -2.0, z], [s * 7.6, -0.9, z]], [[0.34, 0.5], [0.34, 0.5], [0.3, 0.4]], { paint: 'patch', side: [0, 0, 1] });
    const cheek = up([[3.3, -10.6], [4.9, -9.7], [5.9, -8.6], [3.2, -5.4]], [[-1.7, 0.72], [-0.3, 1.04], [0.8, 1], [1.5, 0.78]]), heel = up([[2.9, 7.6], [5.2, 9.4], [4.6, 11.8], [2.2, 11.9]], [[-1.4, 0.72], [-0.2, 1.04], [0.7, 1], [1.4, 0.78]]);
    clad(k, cheek, style, { salt: 71, over: (b, j) => j < 3, size: 1.1 }); clad(k, heel, style, { salt: 81, size: 1.1, over: (b, j) => j < 3 });
    k.detail(() => number(k, s > 0 ? cheek.face(1, 1) : [1, 0, 3, 2].map((i) => cheek.face(1, 1)[i]), style.number, [0.16, 0.84], [0.1, 0.92]));
    // The outer keep: a bastion between the two ducts, out past both, on a foot of its own.
    const keep = [[7.9, 0.2], [10.6, -1.5], [12.5, -0.8], [12.7, 2.2], [10.6, 3.2], [7.9, 1.8]];
    const b = up(keep, [[-1.5, 0.6], [-0.7, 0.94], [0.3, 1], [1.05, 0.93]]);
    clad(k, b, style, { salt: 91, over: (e, j) => j > 0 && j < 4 && e > 0, size: 1.05 });
    stack(k, [level(1.0, ngon(style.round, 1.5), s * 11.0, 0.9), level(1.5, ngon(style.round, 1.3), s * 11.0, 0.9)], { paint: 'patch', ends: [null, 'patch'] });
    ports(k, s, [12.46, -0.1, -0.4], [12.58, -0.1, 1.8], 5);
    rail(k, [[s * 8.6, 1.06, 2.2], [s * 10.6, 1.06, 2.95], [s * 12.2, 1.06, 2.1]]);
    k.detail(() => { for (const z of [-0.95, -0.7, 2.7, 2.95]) pipe(k, [s * 3.0, 1.42, z], [s * 6.3, 1.34, z * 0.8 + 0.2], 0.09, { n: 5, paint: 'metal' }); });
    k.detail(() => { block(k, [0.7, 0.34, 0.5], [s * 5.5, 1.34, -0.1], { paint: 'dark', top: [0.8, 0.8] }); });
    if (style.lapped) k.detail(() => rungs(k, [s * 12.75, -0.7, 1.4], 5, 0.36, 0.5, -s * Math.PI / 2));
    // The braces: from the castle's shoulders down to the duct before and the duct behind.
    for (const [from, to] of [[[1.95, 4.1, 1.9], [5.7, 1.5, -2.6]], [[1.95, 4.1, 6.6], [5.4, 1.5, 6.0]]]) brace(k, s, from, to, style);
  }
}
function brace(k, s, [ax, ay, az], [bx, by, bz], style) {
  const n = style.arch, pts = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [s * (ax + (bx - ax) * t), ay + (by - ay) * t + style.rise0 * Math.sin(t * Math.PI), az + (bz - az) * t]; });
  const across = [bz - az, 0, -(bx - ax) * s], l = Math.hypot(...across) || 1;
  beam(k, pts, pts.map((_, i) => [0.75 + 0.35 * (i / n), 0.62]), { paint: 'body', side: across.map((v) => v / l) });
  k.detail(() => { const up = pts.map(([x, y, z]) => [x, y + 0.34, z]); beam(k, up, up.map((_, i) => [0.4 + 0.2 * (i / n), 0.12]), { paint: style.lapped ? 'patch' : 'accent', side: across.map((v) => v / l) }); });
  block(k, [1.5, 0.5, 1.5], [s * bx, by - 0.3, bz], { paint: 'dark', top: [0.8, 0.8] });
  block(k, [0.7, 1.0, 1.2], [s * (ax - 0.05), ay - 0.5, az], { paint: 'dark', top: [0.8, 0.8] });
}

/** The castle: three decks up from the hull's back, each stepped in from the one below, and a bridge wider than its neck. */
export function castle(k, rig, style) {
  const { deck } = style, tier = (rows, o) => stack(k, rows.map(([y, w, z0, z1, c]) => [y, deck(w, z0, z1, c)]), { ends: [null, 'dark'], paint: 'body', ...o });
  style.tiers.forEach((rows, i) => clad(k, tier(rows), style, { salt: 101 + i * 12, size: i > 1 ? 0.9 : 1, accent: (b, j, u, v, nu, nv) => i === 2 && style.lapped && j === 0 && v === nv - 1 }));
  style.bridge(k);
  for (const s of SIDES) {
    ports(k, s, [2.8, 2.25, -3.2], [2.8, 2.25, 8.4], 16, { skip: (i) => i % 4 === 2 || (i > 4 && i < 8) });
    ports(k, s, [style.sill, 3.7, 3.0], [style.sill, 3.7, 7.6], 7);
    rail(k, [[s * 2.0, 1.92, -5.2], [s * 2.6, 1.86, -8.6]]);
    k.detail(() => { door(k, [s * 2.8, 1.92, 8.9], 0.6, s * -Math.PI / 2, { lit: true }); rungs(k, [s * 1.36, 4.55, 6.8], 5, 0.3, 0.36, s * -Math.PI / 2); });
    mast(k, [s * 1.6, 7.0, 5.4], 1.3);
    style.stack(k, s);
  }
  k.detail(() => { hatch(k, [0, 1.92, -8.3], 0.3); for (const x of [-1.1, 1.1]) block(k, [0.6, 0.4, 0.8], [x, 1.86, -5.4], { paint: 'dark', top: [0.8, 0.8] }); });
  mast(k, [0, 7.5, 5.6], 2.7);
  // The dish that looks for you, turning.
  const TURN = { turn: [0, 0, 0] }, eye = [0, 7.6, 4.0];
  pipe(k, [0, 7.4, 4.0], [0, 8.0, 4.0], 0.14, { n: 6, paint: 'metal' });
  joint(k, eye, (s) => { TURN.turn[1] = s.sweep; return TURN; }, () => { beam(k, [[-1.2, 8.1, 3.78], [-0.6, 8.16, 4.06], [0.6, 8.16, 4.06], [1.2, 8.1, 3.78]], [[0.5, 0.1], [0.66, 0.12], [0.66, 0.12], [0.5, 0.1]], { paint: 'metal', side: [0, 1, 0] }); block(k, [0.3, 0.3, 0.5], [0, 7.95, 4.3], { paint: 'dark' }); });
}

/** What pushes it: three square bells under its stern's deck, and a fin raked aft each side. */
export function stern(k, style) {
  for (const [x, w] of [[-1.55, 0.6], [0, 0.72], [1.55, 0.6]]) {
    const box = (q, h) => [[x - q, -0.1 - h], [x + q, -0.1 - h], [x + q, -0.1 + h], [x - q, -0.1 + h]];
    loft(k, [[11.9, box(w * 0.85, 0.6)], [12.9, box(w, 0.78)], [13.1, box(w, 0.78)]], { paint: (b) => (b ? 'metal' : 'dark'), ends: ['dark', 'soot'] });
    for (const y of [-0.58, -0.2, 0.18]) block(k, [w * 1.4, 0.17, 0.05], [x, y, 13.12], { paint: 'vein' });
  }
  for (const s of SIDES) style.fin(k, s);
}
