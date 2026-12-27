// The three ways the Bastion's yard bolts armour on a ship (docs/mockups/bolt-on-armour/README.md): `WAYS[way](k, id, made)` draws
// its plates over ship `id`, just drawn in kit `k`, `made` being what its drawing gave. Every plate is a moving part of its own:
// the state's `off1`, `off2`... are how many seconds ago each was shot off (0: still on), odd ones to the right.
import { above, adrift, block, bolt, drawnIn, frame, plate, rest } from './plates.js';
import { solid, sub, unit } from '../../../src/gen/shipkit/groundparts.js';

const scaled = (line, w, l = w) => line.map(([u, v]) => [u * w, v * l]);
/** Half an axe's head, its edge ahead and outward: two of them make a prow. */
const PROW = [[0.03, -1], [0.34, -0.86], [0.82, -0.3], [1, 0.34], [0.9, 0.62], [0.52, 0.3], [0.4, 0.62], [0.03, 0.62]];
/** A bearded axe's head, its edge outward, its beard aft. */
const AXE = [[-0.42, -0.5], [-0.06, -0.56], [0.3, -0.92], [0.5, -0.6], [0.58, -0.1], [0.56, 0.42], [0.42, 0.86], [0.08, 0.38], [-0.42, 0.34]];
/** A scale: square at its head, drawn to a blunt point behind. */
const SCALE = [[-0.46, -0.5], [0.46, -0.5], [0.5, 0.08], [0.2, 0.5], [-0.2, 0.5], [-0.5, 0.08]];

/** `draw(side)` on the right (1), then its mirror image on the left (-1), each a part that comes off by itself: `n` the right one's number. */
function pair(k, n, at, { out = 1.6, up = 1.4, ride = null } = {}, draw, stays) {
  for (const s of [1, -1]) {
    const own = `off${n + (s < 0 ? 1 : 0)}`, way = [s * 1.7 * out, up, 3.6], spin = [1.5 + 0.2 * (n % 3), s * 0.5, -s * 0.7] /* its face turned aft, to who flies it */;
    const both = () => { stays(s); k.move(at, (st) => adrift(st[own] ?? 0, way, spin), () => draw(s), { far: true, name: own }); };
    const put = () => (s > 0 ? both() : k.mirrored(both));
    if (ride === null) put(); else k.ride(ride, s < 0, put);
  }
}

/** A clamp's jaw over edge `e` (`t` along it) of plate `line` in frame `f`, on a post down to what `top` finds under it. It stays when the plate goes. */
function clamp(k, f, line, [e, t], thick, top, z = 1) {
  const a = line[e], b = line[(e + 1) % line.length], d = unit([b[0] - a[0], b[1] - a[1], 0]), way = Math.sign(line.reduce((s, p, i) => { const q = line[(i + 1) % line.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0));
  const o = [way * d[1], -way * d[0]], turn = Math.atan2(d[1], d[0]), on = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], off = (r) => [on[0] + o[0] * r, on[1] + o[1] * r];
  const foot = f.p(...off(0.05 * z), 0), hull = top(foot[0], foot[2]), deep = hull === null ? 0.12 : Math.min(0.5, (foot[1] - hull) / Math.max(0.4, f.n[1]) + 0.05);
  block(k, f, off(0.055 * z), [0.17 * z, 0.08 * z], [-deep, thick + 0.03], 'dark', 0.012, turn);
  block(k, f, off(-0.035 * z), [0.13 * z, 0.26 * z], [thick + 0.01, thick + 0.01 + 0.06 * z], 'dark', 0.016, turn);
  k.detail(() => bolt(k, f, off(-0.09 * z), thick + 0.06 * z, 0.042 * z, 'accent'));
}
/** What a clamp still holds of plate `line` when the rest has gone: a torn corner, out of sight inside the plate until then. */
function torn(k, f, line, [e, t], thick, z) {
  const a = line[e], b = line[(e + 1) % line.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], way = Math.sign(line.reduce((s, p, i) => { const q = line[(i + 1) % line.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0));
  const to = ([x, y]) => [a[0] + d[0] * (l * t + x * z) - way * d[1] * y * z, a[1] + d[1] * (l * t + x * z) + way * d[0] * y * z], w = Math.min(0.2, (l * 0.42) / z);
  plate(k, f, [[-w, 0.03], [w, 0.03], [w * 0.7, 0.13], [w * 0.2, 0.1], [-w * 0.15, 0.24], [-w * 0.6, 0.12]].map(to), [0.012, thick - 0.012], { cut: 0.012, edge: 'bar' });
}
/** Studs a plate stands on, at `spots` of it: they stay on the ship. */
function studs(k, f, spots, top, gap) {
  for (const [u, v] of spots) {
    const p = f.p(u, v, 0), hull = top(p[0], p[2]), deep = hull === null ? 0.1 : Math.max(gap * 0.5, (p[1] - hull) / Math.max(0.4, f.n[1]) + 0.03);
    if (deep > 0.6) continue;
    block(k, f, [u, v], [0.13, 0.13], [-deep, -0.012], 'dark', 0.01, 0.6);
    bolt(k, f, [u, v], -0.02, 0.034);
  }
}

const PROW_KEEN = [1, 2, 3], AXE_KEEN = [2, 3, 4, 5], T = 0.085; // how thick a plate is

// A: a few great plates cut like axe heads, clamped over nose, shoulders and tail.
const CLAMPED = {
  wayfarer: [
    { line: scaled(PROW, 0.86, 0.62), at: [0, -2.05], fold: [[0, 0], [0.32, 0.03], [0.9, 0.3]], gap: 0.05, lean: [0, 0.12], clamps: [[7, 0.22], [5, 0.5]], studs: [[0.2, 0.1]], keen: PROW_KEEN },
    { line: scaled(AXE, 0.98, 0.84), at: [0.72, -0.42], fold: [[-0.1, 0], [0.6, 0.18]], gap: 0.05, lean: [-0.12, -0.24], clamps: [[8, 0.5], [7, 0.4]], studs: [[-0.2, -0.2], [-0.15, 0.2]], keen: AXE_KEEN },
    { line: scaled(AXE, 0.8, 0.72), at: [2.12, 1.42], gap: 0.04, lean: [-0.62, -0.2], clamps: [[8, 0.6]], studs: [[-0.1, 0], [0.1, 0.1]], keen: AXE_KEEN },
  ],
  interceptor: [
    { line: scaled(PROW, 0.6, 0.72), at: [0, -1.86], fold: [[0, 0], [0.2, 0.03], [0.6, 0.2]], gap: 0.045, lean: [0, -0.04], clamps: [[7, 0.22], [5, 0.5]], studs: [[0.09, 0.1]], keen: PROW_KEEN },
    { line: scaled(AXE, 0.56, 0.7), at: [0.36, -0.72], fold: [[-0.05, 0], [0.32, 0.1]], gap: 0.03, lean: [-0.3, -0.12], clamps: [[8, 0.5]], studs: [[-0.12, 0]], keen: AXE_KEEN },
    { line: scaled(AXE, 0.62, 0.62), at: [1.86, -0.12], yaw: 0.5, gap: 0.05, clamps: [[8, 0.5], [7, 0.4]], studs: [[-0.05, 0]], ride: true, keen: AXE_KEEN },
  ],
  // The two that take thought: a carrier's are on its two hulls, clear of the deck between them, and a folding wing's ride on the wing.
  shepherd: [
    { line: scaled(AXE, 0.92, 0.86), at: [1.2, -1.72], fold: [[-0.1, 0], [0.6, 0.24]], gap: 0.06, clamps: [[8, 0.5], [7, 0.4]], studs: [[-0.1, 0]], keen: AXE_KEEN },
    { line: scaled(AXE, 0.8, 1.0), at: [1.84, 0.35], gap: 0.07, lean: [-0.75, 0], clamps: [[8, 0.5]], studs: [[-0.2, 0]], keen: AXE_KEEN },
  ],
  switchblade: [
    { line: scaled(PROW, 0.7, 0.7), at: [0, -2.96], fold: [[0, 0], [0.24, 0.03], [0.7, 0.22]], gap: 0.045, clamps: [[5, 0.5]], studs: [[0.12, 0.1]], keen: PROW_KEEN },
    { line: scaled(AXE, 0.56, 0.66), at: [2.86, -0.72], yaw: 1.5, gap: 0.05, clamps: [[8, 0.5]], studs: [[-0.1, 0]], ride: true, keen: AXE_KEEN },
  ],
  ironclad: [
    { line: scaled(PROW, 1.02, 0.86), at: [0, -3.12], fold: [[0, 0], [0.36, 0.05], [1.02, 0.36]], gap: 0.07, clamps: [[7, 0.22], [5, 0.5]], studs: [[0.2, 0.1]], keen: PROW_KEEN },
    { line: scaled(AXE, 0.9, 0.8), at: [1.02, -0.98], gap: 0.06, lean: [-0.45, -0.18], clamps: [[8, 0.5]], studs: [[-0.2, 0]], keen: AXE_KEEN },
    { line: scaled(AXE, 0.92, 1.0), at: [1.36, 1.72], gap: 0.05, lean: [-0.85, -0.12], clamps: [[8, 0.28], [8, 0.75]], studs: [[-0.2, -0.2], [-0.2, 0.2]], keen: AXE_KEEN },
  ],
};
/** The second plate of a great one: a slab over its thick end. */
const patchOf = (line, keen) => (keen === PROW_KEEN ? [[0.16, -0.36], [0.44, -0.2], [0.44, 0.12], [0.16, 0.36]] : [[-0.32, -0.3], [0, -0.36], [0.08, 0.1], [-0.32, 0.18]]).map(([u, v]) => { const w = Math.max(...line.map((p) => p[0])) / (keen === PROW_KEEN ? 1 : 0.58), l = Math.max(...line.map((p) => p[1])) / (keen === PROW_KEEN ? 0.62 : 0.86); return [u * w, v * l]; });
/** Where bolts go round plate `line`: `by` in from its edges, and none where it is too narrow for one. */
const seats = (line, by) => { const room = drawnIn(line, 0.045); return drawnIn(line, by).filter(([u, v]) => room.reduce((n, a, i) => { const b = room[(i + 1) % room.length]; return a[1] > v !== b[1] > v && u < ((b[0] - a[0]) * (v - a[1])) / (b[1] - a[1]) + a[0] ? !n : n; }, false)); };
/** One great plate dressed: its edge ground bright, a stripe behind it, a second plate welded on not quite straight, its bolts, ribs under it. `odd`: one from another heap, in primer, a yard's mark on it. */
function great(k, f, line, { keen, patch, skew, odd }, z) {
  const [c, s] = [Math.cos(skew), Math.sin(skew)], mid = patch.reduce(([x, y], p) => [x + p[0] / 4, y + p[1] / 4], [0, 0]), laid = patch.map(([u, v]) => [mid[0] + (u - mid[0]) * c - (v - mid[1]) * s, mid[1] + (u - mid[0]) * s + (v - mid[1]) * c]);
  const skin = odd ? 'patch' : 'mark', over = odd ? 'mark' : 'patch', high = (T + 0.035) * z;
  plate(k, f, line, [0, T * z], { cut: 0.028 * z, keen, wide: 0.12 * z, stripe: odd ? 0 : 0.06 * z, paint: () => skin, edge: skin, under: 'patch' });
  plate(k, f, laid, [T * z - 0.01, high], { cut: 0.02 * z, paint: () => over, edge: over });
  k.detail(() => {
    seats(line, line.map((_, i) => (keen.includes(i) ? 0.27 : 0.08) * z)).forEach((p) => bolt(k, f, p, T * z, 0.026 * z));
    for (const p of drawnIn(laid, 0.05 * z)) bolt(k, f, p, high, 0.018 * z);
    // The bead it is welded with, laid by hand: short runs of unlike length round it.
    laid.forEach((p, i) => { const q = laid[(i + 1) % 4], l = Math.hypot(q[0] - p[0], q[1] - p[1]), turn = Math.atan2(q[1] - p[1], q[0] - p[0]); for (const [t, w] of i % 2 ? [[0.45, 0.4]] : [[0.28, 0.36], [0.74, 0.28]]) block(k, f, [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], [l * w, 0.03 * z], [T * z - 0.01, T * z + 0.018 * z], 'metal', 0.006, turn); });
    if (odd) for (const i of [0, 1, 2]) block(k, f, [mid[0] + (i - 1) * 0.075 * z, mid[1]], [0.032 * z, 0.17 * z], [high - 0.01, high + 0.006], 'accent', 0.002, skew);
  });
  for (const v of [-0.16, 0.12]) block(k, f, [mid[0] * 0.8, v * z], [0.34 * z, 0.05 * z], [-0.028, 0.01], 'mark', 0.006);
}
/** The moving part of ship `made` in kit `k` that its wing's rack or, on a folding wing, its gun turns on. */
const wingOf = (k, id, made) => (id === 'switchblade' ? k.parts[made.guns[0].on].on : made.secondary[0].on);
function clamped(k, id, made) {
  const top = above(k), z = { interceptor: 0.72, switchblade: 0.8, ironclad: 1.15, shepherd: 1.05 }[id] ?? 1;
  CLAMPED[id].forEach(({ line, at, clamps, studs: feet, ride, keen, ...how }, i) => {
    const f = rest(top, line, at, how);
    pair(k, 2 * i + 1, f.at, { ride: ride ? wingOf(k, id, made) : null, out: i ? 2.2 : 1.2 }, (s) => great(k, f, line, { keen, patch: patchOf(line, keen), skew: 0.13 * s * (i % 2 ? 1 : -0.8), odd: i === 1 && s < 0 }, z), () => {
      for (const c of clamps) { clamp(k, f, line, c, T * z, top, z); torn(k, f, line, c, T * z, z); }
      studs(k, f, feet, top, how.gap);
    });
  });
}

// B: a crescent blade carried edge first ahead of the ship on struts, low, and open where its guns fire through. Each piece is
// two leaves on ribs, from its `edge` to its `back` ([x, z] at each end); `root` is where its strut stands on the ship.
const AHEAD = {
  wayfarer: { y: -0.17, tall: 0.2, pieces: [
    { edge: [[0.03, -3.42], [0.62, -3.26]], back: [[0.03, -2.72], [0.46, -2.66]], root: [0.2, -0.1, -2.1] },
    { edge: [[0.66, -3.24], [1.22, -2.78]], back: [[0.5, -2.64], [0.86, -2.32]], root: [0.24, -0.08, -1.7] },
    { edge: [[1.25, -2.74], [1.56, -1.82]], back: [[0.89, -2.28], [1.4, -1.86]], root: [0.5, -0.12, -0.6] },
  ] },
  interceptor: { y: -0.06, tall: 0.15, pieces: [
    { edge: [[0.03, -3.2], [0.5, -3.02]], back: [[0.03, -2.58], [0.5, -2.46]], root: [0.1, -0.04, -1.85] },
    { edge: [[0.92, -2.2], [1.36, -1.78]], back: [[0.92, -1.56], [1.1, -1.38]], root: [1.02, 0.0, 0.5], stout: 1.5 },
    { edge: [[1.39, -1.74], [1.7, -0.92]], back: [[1.13, -1.34], [1.56, -0.96]], root: [1.08, 0.0, 0.5], stout: 1.5 },
  ] },
  ironclad: { y: -0.2, tall: 0.27, pieces: [
    { edge: [[0.03, -4.75], [0.56, -4.6]], back: [[0.03, -3.92], [0.56, -3.8]], root: [0.3, -0.14, -3.2] },
    { edge: [[1.08, -4.24], [1.62, -3.62]], back: [[1.08, -3.42], [1.34, -3.1]], root: [1.14, -0.16, -0.6] },
    { edge: [[1.65, -3.58], [1.98, -2.3]], back: [[1.37, -3.05], [1.8, -2.36]], root: [1.24, -0.2, -0.6] },
  ] },
};
function ahead(k, id) {
  const { y, tall, pieces } = AHEAD[id], z = tall / 0.2;
  pieces.forEach(({ edge: [a, b], back: [c, d], root, stout = 1 }, i) => {
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], e = mid(a, b), r = mid(c, d), right = [b[0] - a[0], 0, b[1] - a[1]];
    const leaf = (up) => { // from the edge back and up (or down) to its back
      const aft = [r[0] - e[0], up * tall, r[1] - e[1]], f0 = frame([(e[0] + r[0]) / 2, y + (up * tall) / 2, (e[1] + r[1]) / 2], right, aft), n = up * f0.n[1] < 0 ? f0.n.map((v) => -v) : f0.n;
      const f = frame(f0.at, right, aft), to = ([px, pz], h) => { const o = sub([px, y + up * h, pz], f.at); return [f.u, f.v].map((w) => w.reduce((s, v, j) => s + v * o[j], 0)); };
      return { f: { ...f, n, p: (u, v, h = 0) => f.at.map((v0, j) => v0 + f.u[j] * u + f.v[j] * v + n[j] * h) }, line: [to(a, 0), to(b, 0), to(d, tall), to(c, tall)] };
    };
    const at = [(e[0] + r[0]) / 2, y, (e[1] + r[1]) / 2], hold = [r[0], y, r[1] + 0.02];
    pair(k, 2 * i + 1, at, { out: 0.9 + i, up: 0.7 }, () => {
      for (const up of [1, -1]) {
        const { f, line } = leaf(up);
        plate(k, f, line, [0, 0.06 * z], { cut: 0.022, keen: [0], wide: 0.15 * z, stripe: 0.07 * z, under: 'patch' });
        k.detail(() => { if (up > 0) seats(line, [0.32 * z, 0.07, 0.08, 0.07]).forEach((p) => bolt(k, f, p, 0.06 * z, 0.026 * z)); });
      }
      // Its two ends, shut: a cheek between the leaves.
      const cheek = (t) => { const m = (p, q) => p.map((v, j) => v + (q[j] - v) * t), [ex, ez] = m(a, b), [bx, bz] = m(c, d); return [[ex, y, ez], [bx, y + tall, bz], [bx, y - tall, bz]]; };
      for (const [t0, t1] of [[0.005, 0.05], [0.95, 0.995]]) solid(k, [cheek(t0), cheek(t1)], { paint: 'patch', ends: ['patch', 'patch'] });
      // Its back: a web between the leaves, and the ribs seen in it.
      const f = frame(hold, right, [0, 1, 0]), w = Math.hypot(d[0] - c[0], d[1] - c[1]);
      block(k, f, [0, 0], [w * 0.96, 1.86 * tall], [0.06, 0.12], 'patch', 0.01);
      for (const u of [-0.4, 0, 0.4]) block(k, f, [u * w, 0], [0.05 * z, 1.9 * tall], [-0.03, 0.08], 'mark', 0.008);
    }, () => {
      const shoe = [hold[0], y, hold[2] + 0.07], way = unit(sub(root, shoe));
      const fork = frame(shoe, right, [0, 1, 0]); // a crossbar, and two lugs gripping the blade's ribs
      block(k, fork, [0, 0], [0.34 * z, 0.5 * tall], [-0.04, 0.05], 'mark', 0.015);
      for (const u of [-0.13, 0.13]) block(k, fork, [u * z, 0], [0.06 * z, 1.4 * tall], [-0.02, 0.06], 'dark', 0.01);
      const len = Math.hypot(...sub(root, shoe)), part = (t) => shoe.map((v, j) => v + way[j] * len * t);
      k.rod(shoe, root, 0.045 * z * stout, { paint: 'dark', both: false });
      k.rod(part(0.04), part(0.42), 0.066 * z * stout, { paint: 'accent', both: false });
      if (i < 2) k.rod([shoe[0] + 0.1 * z, y - 0.05, shoe[2]], [root[0] + 0.02, root[1] - 0.12 * z, root[2] + 0.2], 0.026 * z * stout, { paint: 'metal', both: false });
    });
  });
}

// C: many small scales lapped like a roof's tiles, in rows that lie as one: `from` its first to its last at `to` ([x, z]), `n`
// of them, each `w` by `l`, turned `yaw` (the first, the last), the head of each under the one before it (`over`: how much they rise).
const LAPPED = {
  wayfarer: [
    { from: [0.45, -1.7], to: [0.77, -0.3], n: 4, w: 0.42, l: 0.68, yaw: [0.16, 0.28], lean: [-0.45, 0.06] },
    { from: [1.62, 1.38], to: [2.2, 1.44], n: 3, w: 0.4, l: 0.92, yaw: [0.06, 0.34], span: true },
  ],
  interceptor: [
    { from: [0.13, -1.94], to: [0.38, -0.36], n: 4, w: 0.3, l: 0.66, yaw: [0.08, 0.16], lean: [-0.35, 0.07] },
    { from: [1.72, 0.14], to: [2.0, -0.02], n: 2, w: 0.3, l: 0.62, yaw: [0.3, 0.42], span: true, ride: true },
  ],
  ironclad: [
    { from: [0.33, -3.24], to: [0.48, -2.1], n: 3, w: 0.62, l: 0.86, yaw: [0.12, 0.06], lean: [-0.32, 0.2] },
    { from: [1.12, 1.12], to: [1.12, 2.5], n: 3, w: 0.62, l: 0.86, yaw: [0, 0], lean: [-0.9, 0] },
  ],
};
function lapped(k, id, made) {
  const top = above(k), z = id === 'interceptor' ? 0.72 : id === 'ironclad' ? 1.2 : 1, thick = 0.055 * z;
  let n = 1;
  for (const { from, to, n: many, w, l, yaw, lean = null, span, ride } of LAPPED[id]) {
    const at = (t) => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t], line = scaled(SCALE, w, l), mid = at(0.5);
    // The row lies on one plane, over the highest of what is under any of it.
    const reach = span ? [Math.abs(to[0] - from[0]) / 2 + w * 0.45, l * 0.45] : [w * 0.45, Math.abs(to[1] - from[1]) / 2 + l * 0.4], strip = [[-reach[0], -reach[1]], [reach[0], -reach[1]], [reach[0], reach[1]], [-reach[0], reach[1]]];
    const turn = span ? Math.atan2(from[1] - to[1], to[0] - from[0]) : Math.atan2(to[0] - from[0], to[1] - from[1]), bed = rest(top, strip, mid, { yaw: turn, gap: 0.045 * z, lean });
    const step = Math.hypot(to[0] - from[0], to[1] - from[1]) / Math.max(1, many - 1);
    for (let i = 0; i < many; i++) {
      const t = many > 1 ? i / (many - 1) : 0, off = (i - (many - 1) / 2) * step, own = yaw[0] + (yaw[1] - yaw[0]) * t - turn;
      // Tipped so that its far edge rides over the next one's near edge.
      const tip = Math.min(0.3, (thick * 1.5) / step), place = span ? bed.p(off, 0, 0) : bed.p(0, off, 0), [c, s] = [Math.cos(own), Math.sin(own)];
      const tilt = (u, v) => [0, 1, 2].map((j) => bed.u[j] * u + bed.v[j] * v + bed.n[j] * (span ? u * tip : v * tip));
      const f = frame(place, tilt(c, -s), tilt(s, c), { fold: [[-w / 2, 0.03 * z], [0, 0], [w / 2, 0.03 * z]] }), high = 0.5 * tip * (span ? w : l);
      f.at = f.at.map((v, j) => v + bed.n[j] * high);
      const g = frame(f.at, f.u, f.v, { fold: f.fold });
      pair(k, n, g.at, { out: 1.4 + i * 0.3, ride: ride ? wingOf(k, id, made) : null }, () => {
        plate(k, g, line, [0, thick], { cut: 0.02 * z, keen: [2, 3, 4], wide: 0.05 * z, stripe: 0.04 * z, under: 'patch' });
        k.detail(() => { for (const u of [-0.3, 0.3]) bolt(k, g, [u * w, -0.34 * l], thick, 0.03 * z); });
      }, () => studs(k, g, [[-0.22 * w, -0.2 * l]], top, 0.05 * z));
      n += 2;
    }
  }
}

export const WAYS = { clamped, ahead, lapped };
