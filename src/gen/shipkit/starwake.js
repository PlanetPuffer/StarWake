// The Starwake (docs/superpowers/specs/2026-12-23-starwake-story-design.md, Part 5), drawn into the ship kit as ships.js
// draws the rest: a machine with a skin grown over it. Its fifteen lapped plates are hull plates hinged at their front edge:
// they lift in turn as it breathes (motion.js `breath`), and the wing's twelve stand open over its wounds (`tornR`,
// `tornL`: how many on that wing) and shut as the hull mends. What is grown is painted `skin`, and `fibre` where light runs in it.

const ease = (t) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;
const deg = Math.PI / 180;

/** A part's pose turned by `angle(state)` about `axis`: one object kept and read at once (motion.js `set`), so a frame of its plates makes no garbage. */
function hinged(axis, angle) {
  const pose = { turn: [0, 0, 0] };
  return (s) => {
    const a = angle(s);
    for (let i = 0; i < 3; i++) pose.turn[i] = axis[i] * a;
    return pose;
  };
}

const SIDE = 6;               // plates on a wing
const SPINE = 3;              // and down its back
/** The order a wing's plates open in as it is hurt, from the middle to both ends: mended, they shut the other way. */
const OPENS = [4, 2, 0, 1, 3, 5];
const LIFT = 24 * deg, STAND = 8 * deg, GAPE = 27 * deg; // how far a plate lifts as the breath passes it, stands while the boost lasts, and stands open over a wound
const TURNS = 9;              // steps of the breath's way: the spine's three, then the wings' six
const PASS = 0.34;            // the share of a breath one plate's lift takes

/**
 * How far plate `step` (0 by the cockpit, 8 at the wing's end) has lifted at `breath`: 0 to 1 the wave runs out and leaves
 * each standing a little open, 1 to 2 they settle in the same order.
 */
function breathed(breath, step) {
  const from = (step / (TURNS - 1)) * (1 - PASS), t = (breath <= 1 ? breath : breath - 1) - from;
  if (breath > 1) return STAND * (1 - ease(t / PASS));
  return STAND * ease(t / (PASS * 0.6)) + (LIFT - STAND) * Math.sin(Math.PI * Math.min(1, Math.max(0, t / PASS)));
}

/** How far open plate `i` of a wing is (0 by the engine) with `torn` of them open. */
const gaping = (torn, i) => GAPE * ease(torn - OPENS[i]);

/** No plate open. */
export const wholeWings = () => ({ right: 0, left: 0 });
/**
 * How many plates stand open on each wing (`torn`, changed in place) with `share` of the hull left: the hull's twelfths.
 * A new wound opens them on the `side` last hit (1 right, -1 left, 0 not known: the one with fewer), and then on the other
 * once that wing's all stand open; as it mends the wing with more of them shuts one first.
 */
export function openPlates(torn, share, side = 0) {
  const want = Math.min(2 * SIDE, Math.max(0, Math.floor((1 - share) * 2 * SIDE + 1e-6)));
  while (torn.right + torn.left < want) {
    const right = side ? side > 0 : torn.right <= torn.left;
    if (right ? torn.right < SIDE : torn.left >= SIDE) torn.right++; else torn.left++;
  }
  while (torn.right + torn.left > want) if (torn.right >= torn.left) torn.right--; else torn.left--;
  return torn;
}

/** A half section with a chine down each flank, rounder over its back than the kit's own. */
const FOLD = [[0, 1], [0.3, 0.97], [0.62, 0.72], [0.93, 0.16], [1, 0], [0.9, -0.2], [0.55, -0.86], [0.26, -1], [0, -1]];
/** A flap's upper leaf, and its lower: half a wing's section each. */
const LEAF = [[0, 0], [0, 1], [1, 0.24], [1, 0], [0, 0]], UNDER = LEAF.map(([c, t]) => [c, -t]);

/** A bead of light along `points`, `wide` across at its start and `end` at its end; `flat`: a ribbon, its middle not raised. */
function seam(k, points, wide, { end = wide, both = false, paint = 'lamp', way = [0, 1, 0], flat = false } = {}) {
  const n = points.length - 1;
  const rows = points.map((p, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(n, i + 1)], d = b.map((v, c) => v - a[c]);
    const s = [d[1] * way[2] - d[2] * way[1], d[2] * way[0] - d[0] * way[2], d[0] * way[1] - d[1] * way[0]], l = Math.hypot(...s) || 1, w = mix(wide, end, i / n) / 2;
    const off = (side, up) => p.map((v, c) => v + (s[c] / l) * side * w + way[c] * up * w * 2);
    return flat ? [off(-1, 0), off(1, 0)] : [off(-1, -0.4), off(0, 0.5), off(1, -0.4)];
  });
  k.drape(rows, { paint, both, way });
}

/**
 * Grown skin over a surface: `at(u, v, off)` is the point `u` along it (0 to 1), `v` across, `off` out. It swells in its
 * middle, its edges run down into the plates, fibres of light run along it and part, and `lit` names the edge (v 0 or 1)
 * with a seam of light down it.
 */
function grow(k, at, { nu = 8, nv = 5, swell = 0.1, rise = 0.035, fibres = 5, lit = null, way = [0, 1, 0], both = true, seed = 0 } = {}) {
  const [N, M] = k.fine ? [nu, nv] : [Math.ceil(nu / 2), 2];
  const over = (u, v) => rise + swell * Math.sin(Math.PI * v) * Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * u));
  const rows = Array.from({ length: N + 1 }, (_, i) => { const u = i / N; return [at(u, 0, -0.04), ...Array.from({ length: M + 1 }, (_, j) => at(u, j / M, over(u, j / M))), at(u, 1, -0.04)]; });
  k.drape(rows, { paint: 'skin', both, way });
  if (lit !== null) seam(k, Array.from({ length: N + 1 }, (_, i) => at(i / N, lit, rise)), 0.07, { end: 0.04, both, way });
  k.detail(() => {
    for (let f = 0; f < fibres; f++) {
      const v = (f + 0.75) / (fibres + 0.5), u0 = 0.05 + 0.12 * ((f * 7 + seed) % 5) / 4, u1 = 0.97 - 0.2 * ((f * 3 + seed) % 4) / 3, n = 5;
      const path = Array.from({ length: n + 1 }, (_, i) => { const u = mix(u0, u1, i / n), w = v + 0.035 * Math.sin(i * 1.7 + f * 2.1 + seed); return at(u, w, over(u, w) + 0.01); });
      seam(k, path, 0.034, { end: 0.012, both, paint: 'fibre', way, flat: true });
    }
  });
}

/** A closed plate lying on a surface (`at` as `grow`'s, `u` across it and `v` back along it), `lift` proud at its lip; the light along that lip. */
function tile(k, at, { nu = 1, rise = 0.05, lift = 0.11, paint = 'body', both = false, sunk = 0.015 } = {}) {
  const cols = Array.from({ length: nu + 1 }, (_, i) => i / nu);
  if (!k.fine) k.drape(cols.map((u) => [at(u, 0, sunk), at(u, 0, rise), at(u, 1, lift), at(u, 1, sunk)]), { paint, both, way: [0, 1, 0] }); // far off it never opens
  else k.drape(cols.map((u) => [at(u, 0, sunk), at(u, 0, rise), at(u, 0.5, (rise + lift) / 2), at(u, 1, lift), at(u, 1, sunk + 0.02), at(u, 0, sunk)]), { paint: (_, j) => (j === 4 ? 'dark' : paint), both, ends: [paint, paint] });
  seam(k, cols.map((u) => at(mix(0.05, 0.95, u), 1, lift - 0.01)), 0.075, { both });
}

const ENGINE = { x: 2.55, y: 0.02, z: 5, r: 0.88, flat: 0.86 };
export const GUN = [4.35, 0.34, -1.95]; // its right gun's mouth
const TIP = 7.4;

/**
 * The Starwake, the heavy: a broad swept fighter, two great engines set through its wing, two tails. The primary lies in
 * the inner housing of each wing, the secondaries on the outer housings, on the wingtip pods, on the tail and on the engines.
 */
export function starwake(k) {
  // The body: a clear nose, a chine down each flank.
  const body = k.hull([[-7, 0.05, 0.05, 0.05, 0, -0.1], [-6, 0.34, 0.26, 0.22, 0, -0.06], [-4, 0.72, 0.6, 0.44, 0, 0], [-1.4, 1, 0.86, 0.56, 0, 0], [1.4, 1.14, 0.78, 0.6, 0, 0], [3.8, 1.02, 0.62, 0.5, 0, 0], [5.3, 0.84, 0.46, 0.4, 0, 0]], { section: FOLD, smooth: true, steps: 3, paint: (z, s) => (s > 6 ? 'dark' : 'body') });
  k.plate(body, [-5.7, -5.35], [-6, 6], { rise: 0.015, paint: 'patch' });
  k.hull([[5.25, 0.8, 0.43, 0.38], [5.9, 0.6, 0.2, 0.18], [6.3, 0.46, 0.06, 0.06]], { section: FOLD, paint: 'patch', ends: ['patch', 'dark'] });
  // Its canopy, hinged at its back, and the lit seat under it (close up: it opens only as you board it).
  if (k.fine) k.plate(body, [-4.25, -1.5], [-1, 1], { rise: 0.03, paint: 'lamp' });
  k.move([0, 0.72, -1.05], hinged([1, 0, 0], (s) => 58 * deg * s.act), () => {
    const glass = k.hull([[-4.7, 0.08, 0.04, 0.2, 0, 0.42], [-3.8, 0.36, 0.42, 0.2, 0, 0.5], [-2.6, 0.42, 0.52, 0.2, 0, 0.62], [-1, 0.24, 0.3, 0.2, 0, 0.74]], { section: 'round', smooth: true, paint: 'glass', steps: 3 }), g = glass.n / 2;
    for (const z of [-3.9, -2.75, -1.55]) k.plate(glass, [z, z + 0.09], [-g, g], { rise: 0.02, paint: 'dark' });
    k.plate(glass, [-4.55, -1.05], [-0.2, 0.2], { rise: 0.02, paint: 'dark' });
  });

  // The wing, broken where its edge steps, and the joint of light along its back.
  const keys = [[0.6, -0.06, -4.2, 4.6, 0.5], [1.7, -0.08, -1.9, 4.6, 0.6], [4.3, -0.1, 0, 4.6, 0.54], [4.6, -0.1, 0.1, 4.6, 0.5], [TIP - 0.1, -0.1, 3, 5, 0.26]];
  const wing = k.wing(keys, { paint: (i, c, up) => (c < 0.16 ? 'patch' : up ? 'body' : 'dark') });
  /** The upper face of the wing at (x, z), `off` over it. */
  const top = (x, z, off = 0) => { const lead = wing(x, 0)[2], back = wing(x, 1)[2]; return wing(x, Math.min(1, Math.max(0, (z - lead) / (back - lead))), 1, off); };

  // What grew: over the wing's roots, down the body's flanks, and out over the wing between its housings.
  grow(k, (u, v, off) => { const x = mix(1.72, 0.95, v); return wing(x, mix(mix(0.16, 0.2, v), mix(0.62, 0.84, v), u), 1, off); }, { nu: 6, nv: 4, fibres: 4, lit: 0, seed: 1 });
  grow(k, (u, v, off) => body.at(mix(-2.5, 4.5, u), mix(mix(2.35, 1.75, ease(u * 1.6)), mix(2.5, 2.95, Math.sin(Math.PI * Math.min(1, u * 1.1))), v), off), { nu: 9, nv: 3, swell: 0.07, fibres: 3, lit: 0, seed: 2 });
  grow(k, (u, v, off) => { const x = mix(3.5, 6.75, u); return wing(x, mix(mix(0.12, 0.3, ease(u)), mix(0.72, 0.34, ease(u * 1.1)), v), 1, off); }, { nu: 9, nv: 4, swell: 0.07, fibres: 5, lit: 1, seed: 3 });

  // Its back: three plates lapped to the tail, light under each.
  for (let i = 0; i < SPINE; i++) {
    const z = -1.1 + 1.52 * i;
    k.detail(() => k.drape([-1.5, -0.5, 0.5, 1.5].map((s) => [body.at(z + 0.3, s, 0.02), body.at(z + 1.6, s, 0.02)]), { paint: 'soot', way: [0, 1, 0] }));
    k.detail(() => { for (const s of [-1.1, -0.4, 0.4, 1.1]) seam(k, [0.75, 1.2, 1.66].map((d) => body.at(z + d, s * (0.7 + 0.2 * d), 0.03)), 0.13, { flat: true }); });
    k.move([0, body.at(z, 0)[1], z], hinged([-1, 0, 0], (s) => breathed(s.breath, i)), () => tile(k, (u, v, off) => body.at(z + 1.66 * v, mix(-1.7, 1.7, u), off), { nu: 4, rise: 0.05, lift: 0.17, paint: i === 1 ? 'patch' : 'body' }));
  }

  // The engines, through the wing, their mouths ahead of its edge.
  const { x: ex, y: ey, z: ez, r, flat } = ENGINE, ring = (z, w) => [z, r * w, r * w * flat, r * w * flat, ex, ey], front = ez - 6.2;
  const can = k.hull([ring(front, 0.86), ring(front + 0.75, 0.98), ring(front + 3.1, 1.06), ring(ez, 0.9)], { section: 'round', smooth: true, steps: 2, both: true, ends: [null, 'dark'] });
  const lip = (z, w, paint) => [z, r * w, r * w * flat, paint];
  k.drum([ex, ey], [[front + 0.5, 0.001, 0.001, 'soot'], lip(front + 0.55, 0.66, 'soot'), lip(front - 0.02, 0.74, 'patch'), lip(front - 0.09, 0.8, 'patch'), lip(front - 0.02, 0.88, 'patch'), lip(front + 0.14, 0.9, 'patch')], { seg: 16 });
  k.drum([ex, ey], [[front + 0.1, 0.001, 0.001, 'metal'], [front + 0.5, 0.2, 0.2, 'metal']], { seg: 8 }); // its spinner
  k.plate(can, [4.3, 4.72], [-8, 8], { rise: 0.03, paint: 'patch', both: true });
  // Its skin runs from the inner flank up on to its back, clear of what stands there, and parts round the tail fin.
  grow(k, (u, v, off) => can.at(mix(-0.7, 4.25, u), mix(mix(-3.1, -4.1, Math.sin(Math.PI * u)), mix(-2.7, -0.75, ease((u - 0.42) * 2.6)), v), off), { nu: 9, nv: 4, fibres: 4, lit: 1, way: [-0.7, 0.7, 0], seed: 4 });
  // The nozzle: fourteen plates hinged round the housing's end, and the fire set back in it.
  const PLATES = k.fine ? 14 : 7, LONG = 0.78, OPEN = 0.77; // how much wider its mouth stands boosting: each plate 26 degrees out, from 9 in
  k.bell([ex, ey, ez + 0.4], r * 0.84, r * 0.84 * flat, { still: true, throat: true, depth: 0.56, seg: 16 }); // the fire, set back in it: the plates open round it
  k.drum([ex, ey], [lip(ez - 0.02, 0.82, 'dark'), lip(ez + 0.4, 0.72, 'dark')], { seg: 16 });
  const nozzle = { turn: [0, 0, 0], flare: 0 };
  k.move([ex, ey, ez + 0.06], (s) => {
    nozzle.turn[0] = -0.1 * s.pitch;
    nozzle.turn[1] = 0.1 * s.yaw;
    nozzle.flare = (OPEN * s.boost - 0.1 * s.brake) / LONG;
    return nozzle;
  }, () => {
    for (let i = 0; i < PLATES; i++) {
      const a = (i / PLATES) * 2 * Math.PI, half = (Math.PI / PLATES) * 0.94, odd = i % 2, up = odd ? 0 : 0.02;
      const at = (t, w, z) => [ex + Math.sin(t) * w * r, ey + Math.cos(t) * w * r * flat, z];
      const row = (z, w, h) => [at(a - h, w + up, z), at(a + h, w + up, z), at(a + h, w - 0.06, z), at(a - h, w - 0.06, z), at(a - h, w + up, z)];
      k.drape([row(ez, 0.94, half), row(ez + LONG, 0.8, half * 0.9)], { paint: odd ? 'dark' : 'patch', both: true, ends: [null, 'dark'] });
    }
  });

  // The tails: each whole fin turns on its housing. They lean out far enough that from behind the primary stands clear inside them and the outer housing's rack outside.
  const root = [ex + 0.46, 0.42, 2.7], cant = 0.62, fin = [root[0], root[1], root[2] + 1.35];
  k.move(fin, hinged([Math.sin(cant), Math.cos(cant), 0], (s) => 17 * deg * s.yaw), () => {
    k.fin([[0, 0], [2.25, 1.8], [2.25, 2.9], [0, 2.3]], 0.17, root, cant);
    k.fin([[1.74, 1.38], [2.27, 1.8], [2.27, 2.92], [1.74, 2.78]], 0.2, root, cant, { paint: 'patch' });
    k.detail(() => seam(k, [[0.42, 2.44], [1.0, 2.6], [1.7, 2.79]].map(([h, d]) => [root[0] + h * Math.sin(cant), root[1] + h * Math.cos(cant), root[2] + d]), 0.05, { both: true, way: [0, 0, 1] }));
  });

  // The flaps, along the wing's back edge from the engine to the tip: two leaves each, that turn as one or split to brake.
  const near = [3.84, -0.1, 4.64], far = [6.95, -0.1, 4.95], span = Math.hypot(far[0] - near[0], far[2] - near[2]), axis = [(far[0] - near[0]) / span, 0, (far[2] - near[2]) / span];
  k.rod([near[0], -0.1, near[2] + 0.06], [far[0], -0.1, far[2] + 0.06], 0.055, { paint: 'lamp', both: true, seg: 5 }); // lit inside, seen as they split
  for (const [way, section] of [[-1, LEAF], [1, UNDER]]) k.move(near, hinged(axis, (s) => 24 * deg * Math.max(-1, Math.min(1, -s.pitch - s.roll)) * (1 - s.brake) + way * 54 * deg * s.brake), () => k.wing([[near[0], -0.1, near[2], near[2] + 1.1, 0.2], [far[0], -0.1, far[2], far[2] + 0.85, 0.15]], { section, paint: 'patch' }));

  // The wing's plates, lapped in a row ahead of the flaps: under each its frame, scorched, the light still running in it.
  const rowAt = (x) => 3.42 + 0.09 * (x - 3.55), WIDE = 0.565;
  for (let i = 0; i < SIDE; i++) {
    const x0 = 3.58 + i * WIDE, at = (u, v, off) => { const x = x0 + u * (WIDE - 0.02), z = rowAt(x); return top(x, z + v * 1.02, off); };
    k.detail(() => k.drape([0, 1].map((u) => [at(u, 0.1, 0.012), at(u, 0.97, 0.012)]), { paint: 'soot', both: true, way: [0, 1, 0] }));
    k.detail(() => { for (const u of [0.18, 0.5, 0.82]) seam(k, [0.4, 0.68, 0.95].map((v, n) => at(u + 0.06 * Math.sin(n * 2 + i + u * 9), v, 0.02)), 0.085, { both: true, paint: 'fibre', flat: true }); });
    const a = at(0, 0, 0.03), b = at(1, 0, 0.03), l = Math.hypot(...b.map((v, c) => v - a[c])), hinge = b.map((v, c) => (a[c] - v) / l);
    k.move(a, hinged(hinge, (s) => Math.max(breathed(s.breath, SPINE + i), gaping(s.tornR, i))), () => tile(k, at, { both: true, lift: i % 2 ? 0.1 : 0.125 }));
  }

  // The inner housing, that swells out of the wing's edge to take the primary, and the vent on its back.
  const [gx] = GUN, inner = k.hull([[-0.5, 0.3, 0.12, 0.2, gx, 0], [0.1, 0.56, 0.3, 0.36, gx, 0], [1, 0.5, 0.42, 0.36, gx, 0], [2.1, 0.36, 0.38, 0.32, gx, -0.02], [3.3, 0.07, 0.1, 0.1, gx, 0]], { section: 'round', smooth: k.fine, steps: 2, both: true });
  const open = 1.55, shut = 2.45;
  k.plate(inner, [open + 0.08, shut - 0.06], [-1.5, 1.5], { rise: 0.012, paint: 'lamp', both: true });
  k.move(inner.at(open, 0), hinged([-1, 0, 0], (s) => 52 * deg * s.kick), () => tile(k, (u, v, off) => inner.at(open + (shut - open) * v, mix(-1.9, 1.9, u), off), { nu: 2, both: true, rise: 0.04, lift: 0.08, paint: 'patch' }));

  // The outer housing, a plain cradle for the first secondary, and the pod at the wing's end for the second, the wake's slot behind it.
  const ox = 5.78, oz = 2.0;
  k.hull([[0.5, 0.1, 0.08, 0.1, ox, -0.05], [1.05, 0.5, 0.26, 0.28, ox, -0.05], [2.6, 0.52, 0.28, 0.28, ox, -0.05], [3.3, 0.14, 0.12, 0.12, ox, -0.04]], { section: 'round', smooth: k.fine, steps: 2, both: true });
  const pod = k.hull([[1.5, 0.06, 0.06, 0.06, TIP, -0.1], [2.6, 0.32, 0.26, 0.26, TIP, -0.1], [4.7, 0.34, 0.28, 0.28, TIP, -0.1], [6, 0.2, 0.17, 0.17, TIP, -0.1]], { section: 'block', both: true, ends: ['body', 'dark'] });
  k.plate(pod, [4.55, 5.0], [-5, 5], { rise: 0.02, paint: 'patch', both: true });
  k.box([0.3, 0.2, 0.06], [TIP, -0.1, 6.0], { paint: 'lamp', cut: 0 });

  return {
    band: { z: -2.5, len: 2.2 },
    bar: (n) => k.plate(body, [-1.05 + n * 0.17, -0.96 + n * 0.17], [-2.5, -1.95], { rise: 0.1, paint: 'bar' }),
    flame: 1.8, guns: [{ at: GUN, u: 1.12 }],
    secondary: [ // eight weapons in all, each small on so big a ship: their rounds are drawn plainer (`sides`)
      { at: [ox, 0.17, oz], u: 0.8, pair: true, sides: 0.6 },
      { at: [TIP, 0.14, 3.55], u: 0.62, pair: true, flare: 0.04, sides: 0.6 },
      { at: [0, 0.44, 4.72], u: 0.8, sides: 0.6 },
      { at: [ex, ey + r * flat * 1.02, 0.85], u: 0.78, pair: true, sides: 0.6 },
    ],
    clear: [{ at: [ex, 0.8, 3.6], u: 1.4 }, { at: [5.2, 0, 4.2], u: 1.8 }, { at: [0, 0.7, 1.4], u: 1.6 }, { at: [0, 0.8, -2.8], u: 1.8 }], // its fins, its plates and its glass: no flesh grows there
    hardpoints: {
      unit: 2.2, shield: { tip: [6.7, 0.02, 3.0], edge: [[3.4, 0.12, -0.3], [3.4, 0.12, 0.6]], flank: { at: [TIP + 0.34, -0.1, 3.7], h: 0.5, d: 1.5, yaw: 0 }, collar: { at: [0, 0, 5.05], hw: 0.86, hh: 0.48 } },
      module: [-1.6, 0.4, 2.4].map((z) => ({ at: [0, -0.52, z], dir: -1 })),
    },
  };
}
