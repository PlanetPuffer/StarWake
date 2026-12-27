// The Bastion's Bolt-on armour as it is drawn (src/sim/boltarmour.js: what it does): great plates cut like axe heads, clamped over a
// ship that was never made for them. Each lies on whatever of the ship stands under it (axeplates.js `rest`), so a ship drawn
// again takes its plates with it, and each is a part of its own that comes off, leaving its clamps with a torn corner in them.
import { PLATES } from '../../sim/boltarmour.js';
import { above, block, bolt, drawnIn, plate, rest } from './axeplates.js';
import { unit } from './groundparts.js';
import { BOLTED } from './kit.js';

const scaled = (line, w, l = w) => line.map(([u, v]) => [u * w, v * l]);
/** Half an axe's head, its edge ahead and outward: two of them make a prow. */
const PROW = [[0.03, -1], [0.34, -0.86], [0.82, -0.3], [1, 0.34], [0.9, 0.62], [0.52, 0.3], [0.4, 0.62], [0.03, 0.62]];
/** A bearded axe's head, its edge outward, its beard aft. */
const AXE = [[-0.42, -0.5], [-0.06, -0.56], [0.3, -0.92], [0.5, -0.6], [0.58, -0.1], [0.56, 0.42], [0.42, 0.86], [0.08, 0.38], [-0.42, 0.34]];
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
  plate(k, f, [[-w, 0.03], [w, 0.03], [w * 0.7, 0.13], [w * 0.2, 0.1], [-w * 0.15, 0.24], [-w * 0.6, 0.12]].map(to), [0.012, thick - 0.012], { cut: 0.012, edge: 'keen' });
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

/** Each ship's plates, as sim/boltarmour.js PLATES has them (where each is): its outline, how it is tipped (axeplates.js `rest`), where its clamps grip it, its studs, its ground edges, and whether it rides on what turns (`wingOf`). `z`: how big its bolts and clamps are. */
const SHIPS = {
  wayfarer: { z: 1, plates: [
    { line: scaled(PROW, 0.86, 0.62), fold: [[0, 0], [0.32, 0.03], [0.9, 0.3]], gap: 0.05, lean: [0, 0.12], clamps: [[7, 0.22], [5, 0.5]], studs: [[0.2, 0.1]], keen: PROW_KEEN },
    { line: scaled(AXE, 0.92, 0.84), fold: [[-0.1, 0], [0.6, 0.16]], gap: 0.05, lean: [-0.2, -0.08], clamps: [[8, 0.5], [7, 0.4]], studs: [[-0.2, -0.2], [-0.15, 0.2]], keen: AXE_KEEN },
    { line: scaled(AXE, 0.8, 0.72), gap: 0.04, lean: [-0.62, -0.2], clamps: [[8, 0.6]], studs: [[-0.1, 0], [0.1, 0.1]], keen: AXE_KEEN },
  ] },
  interceptor: { z: 0.72, plates: [
    { line: scaled(PROW, 0.52, 0.72), fold: [[0, 0], [0.18, 0.03], [0.52, 0.17]], gap: 0.045, lean: [0, -0.04], clamps: [[7, 0.22], [5, 0.5]], studs: [[0.09, 0.1]], keen: PROW_KEEN },
    { line: scaled(AXE, 0.56, 0.7), gap: 0.04, clamps: [[8, 0.5]], studs: [[-0.12, 0]], keen: AXE_KEEN },
    { line: scaled(AXE, 0.62, 0.62), yaw: 0.5, gap: 0.05, clamps: [[8, 0.5], [7, 0.4]], studs: [[-0.05, 0]], ride: true, keen: AXE_KEEN },
  ] },
  // The two that take thought: a carrier's are on its two hulls, clear of the deck between them, and a folding wing's ride on the wing.
  shepherd: { z: 1.05, plates: [
    { line: scaled(AXE, 0.92, 0.86), fold: [[-0.1, 0], [0.6, 0.24]], gap: 0.06, clamps: [[8, 0.5], [7, 0.4]], studs: [[-0.1, 0]], keen: AXE_KEEN },
    { line: scaled(AXE, 0.8, 1.0), gap: 0.07, lean: [-0.75, 0], clamps: [[8, 0.5]], studs: [[-0.2, 0]], keen: AXE_KEEN },
  ] },
  switchblade: { z: 0.8, plates: [
    { line: scaled(PROW, 0.7, 0.7), fold: [[0, 0], [0.24, 0.03], [0.7, 0.22]], gap: 0.045, clamps: [[5, 0.5]], studs: [[0.12, 0.1]], keen: PROW_KEEN },
    { line: scaled(AXE, 0.56, 0.66), yaw: 1.5, gap: 0.05, clamps: [[8, 0.5]], studs: [[-0.1, 0]], ride: true, keen: AXE_KEEN },
  ] },
  ironclad: { z: 1.15, plates: [
    { line: scaled(PROW, 1.02, 0.86), fold: [[0, 0], [0.36, 0.05], [1.02, 0.36]], gap: 0.07, tip: 0, clamps: [[7, 0.22], [5, 0.5]], studs: [[0.2, 0.1]], keen: PROW_KEEN },
    { line: scaled(AXE, 0.9, 0.8), gap: 0.06, lean: [-0.45, -0.18], clamps: [[8, 0.5]], studs: [[-0.2, 0]], keen: AXE_KEEN },
    { line: scaled(AXE, 0.92, 1.0), gap: 0.05, lean: [-0.85, -0.12], clamps: [[8, 0.28], [8, 0.75]], studs: [[-0.2, -0.2], [-0.2, 0.2]], keen: AXE_KEEN },
  ] },
  nightjar: { z: 0.65, plates: [
    { line: scaled(PROW, 0.46, 0.42), fold: [[0, 0], [0.16, 0.03], [0.46, 0.15]], gap: 0.05, clamps: [[7, 0.22], [5, 0.5]], studs: [[0.09, 0.1]], keen: PROW_KEEN },
    { line: scaled(AXE, 0.5, 0.55), gap: 0.05, clamps: [[8, 0.5]], studs: [[-0.12, 0]], keen: AXE_KEEN },
    { line: scaled(AXE, 0.42, 0.5), gap: 0.05, yaw: 0.4, clamps: [[8, 0.5]], studs: [[-0.12, 0]], keen: AXE_KEEN },
  ] },
  gunship: { z: 1.05, plates: [
    { line: scaled(PROW, 0.8, 0.62), fold: [[0, 0], [0.28, 0.03], [0.8, 0.26]], gap: 0.05, clamps: [[7, 0.22], [5, 0.5]], studs: [[0.16, 0.1]], keen: PROW_KEEN },
    { line: scaled(AXE, 0.86, 0.84), gap: 0.05, clamps: [[8, 0.5]], studs: [[-0.12, 0]], keen: AXE_KEEN },
    { line: scaled(AXE, 0.86, 0.9), gap: 0.05, lean: [-0.55, -0.1], clamps: [[8, 0.5]], studs: [[-0.12, 0]], keen: AXE_KEEN },
  ] },
  tendership: { z: 0.95, plates: [
    { line: scaled(PROW, 0.62, 0.62), fold: [[0, 0], [0.22, 0.03], [0.62, 0.12]], gap: 0.05, clamps: [[7, 0.22], [5, 0.5]], studs: [[0.12, 0.1]], keen: PROW_KEEN },
    { line: scaled(AXE, 0.72, 0.8), gap: 0.05, lean: [-0.7, -0.12], clamps: [[8, 0.5]], studs: [[-0.12, 0]], keen: AXE_KEEN },
    { line: scaled(AXE, 0.72, 0.8), gap: 0.05, lean: [-0.7, -0.12], clamps: [[8, 0.5]], studs: [[-0.12, 0]], keen: AXE_KEEN },
  ] },
  mattock: { z: 1.05, plates: [
    { line: scaled(AXE, 0.78, 0.66), gap: 0.05, yaw: 0.2, clamps: [[8, 0.5]], studs: [[-0.12, 0]], keen: AXE_KEEN },
    { line: scaled(AXE, 0.74, 0.74), gap: 0.05, lean: [-0.6, -0.1], clamps: [[8, 0.5]], studs: [[-0.12, 0]], ride: true, keen: AXE_KEEN },
    { line: scaled(AXE, 0.7, 0.7), gap: 0.05, lean: [-0.6, -0.1], clamps: [[8, 0.5]], studs: [[-0.12, 0]], ride: true, keen: AXE_KEEN },
  ] },
  grafter: { z: 0.95, plates: [
    { line: scaled(PROW, 0.72, 0.56), fold: [[0, 0], [0.25, 0.03], [0.72, 0.24]], gap: 0.05, clamps: [[7, 0.22], [5, 0.5]], studs: [[0.14, 0.1]], keen: PROW_KEEN },
    { line: scaled(AXE, 0.8, 0.8), gap: 0.05, clamps: [[8, 0.5]], studs: [[-0.12, 0]], keen: AXE_KEEN },
    { line: scaled(AXE, 0.6, 0.7), gap: 0.05, clamps: [[8, 0.5]], studs: [[-0.12, 0]], keen: AXE_KEEN },
  ] },
  starwake: { z: 2.1, plates: [
    { line: scaled(PROW, 1.6, 1.5), fold: [[0, 0], [0.56, 0.03], [1.6, 0.53]], gap: 0.05, clamps: [[7, 0.22], [5, 0.5]], studs: [[0.32, 0.1]], keen: PROW_KEEN },
    { line: scaled(AXE, 1.8, 2.0), gap: 0.05, clamps: [[8, 0.5]], studs: [[-0.12, 0]], keen: AXE_KEEN },
    { line: scaled(AXE, 1.9, 1.9), gap: 0.05, clamps: [[8, 0.5]], studs: [[-0.12, 0]], keen: AXE_KEEN },
  ] },
};
/** The second plate of a great one: a slab over its thick end. */
const patchOf = (line, keen) => (keen === PROW_KEEN ? [[0.16, -0.36], [0.44, -0.2], [0.44, 0.12], [0.16, 0.36]] : [[-0.32, -0.3], [0, -0.36], [0.08, 0.1], [-0.32, 0.18]]).map(([u, v]) => { const w = Math.max(...line.map((p) => p[0])) / (keen === PROW_KEEN ? 1 : 0.58), l = Math.max(...line.map((p) => p[1])) / (keen === PROW_KEEN ? 0.62 : 0.86); return [u * w, v * l]; });
/** Where bolts go round plate `line`: `by` in from its edges, and none where it is too narrow for one. */
const seats = (line, by) => { const room = drawnIn(line, 0.045); return drawnIn(line, by).filter(([u, v]) => room.reduce((n, a, i) => { const b = room[(i + 1) % room.length]; return a[1] > v !== b[1] > v && u < ((b[0] - a[0]) * (v - a[1])) / (b[1] - a[1]) + a[0] ? !n : n; }, false)); };
/** One great plate dressed: its edge ground bright, a stripe behind it, a second plate welded on not quite straight, its bolts, ribs under it. `odd`: one from another heap, in primer, a yard's mark on it. */
function great(k, f, line, { keen, patch, skew, odd }, z) {
  const [c, s] = [Math.cos(skew), Math.sin(skew)], mid = patch.reduce(([x, y], p) => [x + p[0] / 4, y + p[1] / 4], [0, 0]), laid = patch.map(([u, v]) => [mid[0] + (u - mid[0]) * c - (v - mid[1]) * s, mid[1] + (u - mid[0]) * s + (v - mid[1]) * c]);
  const skin = odd ? 'primer' : 'iron', over = odd ? 'iron' : 'patch', high = (T + 0.035) * z;
  plate(k, f, line, [0, T * z], { cut: 0.028 * z, keen, wide: 0.12 * z, stripe: odd ? 0 : 0.06 * z, paint: () => skin, edge: skin, under: 'patch' });
  plate(k, f, laid, [T * z - 0.01, high], { cut: 0.02 * z, paint: () => over, edge: over });
  k.detail(() => {
    seats(line, line.map((_, i) => (keen.includes(i) ? 0.27 : 0.08) * z)).forEach((p) => bolt(k, f, p, T * z, 0.026 * z));
    for (const p of drawnIn(laid, 0.05 * z)) bolt(k, f, p, high, 0.018 * z);
    // The bead it is welded with, laid by hand: short runs of unlike length round it.
    laid.forEach((p, i) => { const q = laid[(i + 1) % 4], l = Math.hypot(q[0] - p[0], q[1] - p[1]), turn = Math.atan2(q[1] - p[1], q[0] - p[0]); for (const [t, w] of i % 2 ? [[0.45, 0.4]] : [[0.28, 0.36], [0.74, 0.28]]) block(k, f, [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], [l * w, 0.03 * z], [T * z - 0.01, T * z + 0.018 * z], 'metal', 0.006, turn); });
    if (odd) for (const i of [0, 1, 2]) block(k, f, [mid[0] + (i - 1) * 0.075 * z, mid[1]], [0.032 * z, 0.17 * z], [high - 0.01, high + 0.006], 'accent', 0.002, skew);
  });
  for (const v of [-0.16, 0.12]) block(k, f, [mid[0] * 0.8, v * z], [0.34 * z, 0.05 * z], [-0.028, 0.01], 'iron', 0.006);
}
/** The moving part of ship `made` in kit `k` that turns with plates on it: what its rack is on (a wing, a Mattock's arm), or on folding wings its gun. */
const wingOf = (k, id, made) => (id === 'switchblade' ? k.parts[made.guns[0].on].on : made.secondary[0].on);
/** Every plate is tipped this much further toward the tail than what it lies on (rise for each unit): you fly from behind and a little over them, and see their faces so. A plate that may not (a gun over it) says its own `tip`. */
const TIP = 0.12;
/** `spec`'s ship `id`, just drawn in kit `k` with all it carries (`made`: what its drawing gave), with a whole set of plates bolted on, what draws each of them after the other. None moves by itself. */
export function* drawBolted(k, id, made) {
  const over = above(k), { z, plates } = SHIPS[id];
  for (const [i, { line, clamps, studs: feet, ride, keen, ...how }] of plates.entries()) {
    const side = (s) => {
      const top = (x, z) => over(s * x, z), f = rest(top, line, PLATES[id][i], { tip: TIP, ...how }); // on what stands on its own side: no ship is quite its own mirror image
      for (const c of clamps) { clamp(k, f, line, c, T * z, top, z); torn(k, f, line, c, T * z, z); }
      studs(k, f, feet, top, how.gap);
      k.load(BOLTED + 2 * i + (s < 0 ? 1 : 0), 0, () => great(k, f, line, { keen, patch: patchOf(line, keen), skew: 0.13 * s * (i % 2 ? 1 : -0.8), odd: i === 1 && s < 0 }, z));
    };
    for (const s of [1, -1]) {
      const put = () => (s > 0 ? side(1) : k.mirrored(() => side(-1)));
      yield ride ? () => k.ride(wingOf(k, id, made), s < 0, put) : put;
    }
  }
}
