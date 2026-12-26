// What the new dropships are put together from (claws.js, jaws.js, rafts.js), on the vehicles' own bench (cargo/fittings.js).
// Forward is -z, the ground 0, each drawn as it stands landed. Its dials: `tilt` (its engines, 0 back, 1 down), `legs` (0 up,
// 1 out), `open` (its hold), each following `act` where not given, so the one dial today's dropship has drives it all; `time`
// turns its fans; `turrets[0]` and `turrets[1]` its guns.
import { bench, ease } from './cargo/fittings.js';
import { beam, slab, solid } from '../../../src/gen/shipkit/groundparts.js';

export { beam, bench, ease, slab, solid };
export const mix = (a, b, t) => a + (b - a) * t;
export const dials = (s) => ({ tilt: s.tilt ?? ease(s.act, 0, 0.35), legs: s.legs ?? ease(s.act, 0.2, 0.55), open: s.open ?? ease(s.act, 0.5, 0.95) });

/** A great gun turret on a deck at `at`, the ship's `n`th, its house 6 `u` wide and its barrels some 9 `u` long. */
export function bigTurret(b, [x, y, z], n, u = 1) {
  const { c, move, pair, barrel, detail } = b, both = x > 0, mine = (draw) => (both ? pair(draw) : draw(1)), dome = { both };
  b.drum([x, 0], [[-1.6 * u, 3.5 * u, 3.5 * u, 'dark'], [0, 3.2 * u, 3.2 * u, 'accent'], [0.45 * u, 3.0 * u, 3.0 * u, 'dark'], [0.45 * u, 0.001, 0.001, 'dark']], { seg: c ? 18 : 8, both, stand: [y, z] });
  move([x, y, z], (s) => ({ turn: [0, s.turrets[n].yaw, 0] }), () => {
    if (c) {
      b.hull([[z - 3.4 * u, 1.3 * u, 0.4 * u, 0.4 * u, x, y + 1.2 * u], [z - 1.8 * u, 2.7 * u, 1.2 * u, 0.8 * u, x, y + 1.25 * u], [z + 1.6 * u, 2.9 * u, 1.6 * u, 0.8 * u, x, y + 1.25 * u], [z + 4.2 * u, 1.1 * u, 0.5 * u, 0.4 * u, x, y + 1.5 * u]], { section: 'fold', smooth: true, steps: 3, ...dome });
      b.box([2.2 * u, 0.36 * u, 1.6 * u], [x, y + 2.75 * u, z + 1.2 * u], { paint: 'accent', both });
    } else {
      b.box([6 * u, 2.5 * u, 6.4 * u], [x, y + 1.7 * u, z + 0.4 * u], { nose: [0.86, 0.5], tail: [0.9, 0.9], cut: 0.5 * u, both, drop: [-0.35 * u, 0] });
      b.box([6.5 * u, 1.3 * u, 2.6 * u], [x, y + 1.6 * u, z + 1.2 * u], { paint: 'accent', cut: 0.2 * u, both });
      b.box([2.2 * u, 0.9 * u, 2.4 * u], [x, y + 3.2 * u, z + 1.4 * u], { paint: 'patch', both });
    }
    b.bl([2.0 * u, 0.3 * u, 0.2 * u], [x, y + (c ? 2.35 : 2.2) * u, z - (c ? 1.5 : 2.72) * u], { paint: 'lamp', both });
    move([x, y + 1.4 * u, z - 1.6 * u], (s) => ({ turn: [s.turrets[n].pitch, 0, 0], slide: [0, 0, 1.6 * u * s.turrets[n].kick] }), (id) => { b.parts[id].gun = { n, at: [x, y + 1.4 * u, z - 10.6 * u], u }; mine((s) => {
      for (const q of [-1.45, 1.45]) {
        const X = s * x + q * u, Y = y + 1.4 * u, m = z - 10.4 * u, e = z - 1.8 * u;
        if (c) { barrel([X, Y], m, e, [[0, 0.5 * u, 'accent'], [0.1, 0.62 * u, 'accent'], [0.2, 0.42 * u, 'metal'], [0.45, 0.42 * u, 'dark'], [0.46, 0.66 * u, 'vein'], [0.56, 0.66 * u, 'dark'], [0.57, 0.46 * u, 'dark'], [1, 0.8 * u, 'dark']], 0.3 * u, { both: false, glow: 'vein' }); }
        else { barrel([X, Y], m, e, [[0, 0.85 * u, 'accent'], [0.14, 0.85 * u, 'dark'], [0.15, 0.55 * u, 'heat'], [0.24, 0.55 * u, 'metal'], [0.5, 0.6 * u, 'body'], [0.51, 0.95 * u, 'body'], [1, 1.0 * u, 'dark']], 0.42 * u, { both: false, ring: 'square', glow: 'vein' }); }
      }
      b.bl([4.4 * u, 0.9 * u, 1.2 * u], [s * x, y + 1.4 * u, z - 2.2 * u], { paint: 'dark', both: false });
    }); });
    detail(() => b.rod([x + 1.2 * u, y + 1.6 * u, z + 2.2 * u], [x + 1.6 * u, y + 6 * u, z + 3.4 * u], 0.09, { paint: 'metal', seg: 4, both }));
  });
}

/** A ducted fan, the Compact's way of lifting: a ring of radius `r` and depth `d` about `at` on the hinge at x `hx`, its blades turning, a fire in its hub; `back`: how far it stays tilted down when it flies. */
export function fan(b, [x, y, z], r, d, hx, { name = 'aft', back = 0 } = {}) {
  const { move, pair } = b, t = r * 0.14;
  move([hx, y, z], (s) => ({ turn: [(Math.PI / 2) * mix(back, 1, dials(s).tilt) - 0.1 * s.pitch, 0, 0] }), () => {
    b.drum([x, y], [[z - d * 0.5, r - t * 0.6, r - t * 0.6, 'accent'], [z - d * 0.42, r, r, 'body'], [z + d * 0.1, r, r, 'patch'], [z + d * 0.24, r * 0.985, r * 0.985, 'body'], [z + d * 0.5, r * 0.88, r * 0.88, 'dark'], [z + d * 0.5, r * 0.8, r * 0.8, 'vein'], [z + d * 0.3, r - t * 1.3, r - t * 1.3, 'dark'], [z - d * 0.4, r - t * 1.1, r - t * 1.1, 'accent'], [z - d * 0.5, r - t * 0.6, r - t * 0.6, 'accent']], { seg: 26 });
    b.hull([[z - d * 0.62, 0.05, 0.05, 0.05, x, y], [z - d * 0.42, r * 0.2, r * 0.2, r * 0.2, x, y], [z + d * 0.3, r * 0.3, r * 0.3, r * 0.3, x, y]], { section: 'round', smooth: true, steps: 3, both: true, paint: (q) => (q < z - d * 0.45 ? 'accent' : 'body'), cuts: [z - d * 0.45] });
    b.bell([x, y, z + d * 0.72], r * 0.3, r * 0.3, { seg: 14, still: true, both: true });
    for (const a of [0.4, 0.4 + Math.PI / 2]) pair((s) => { const [u, v] = [Math.cos(a) * (r - t), Math.sin(a) * (r - t)]; for (const e of [-1, 1]) beam(b, [[s * (x + e * u * 0.2), y + e * v * 0.2, z + d * 0.22], [s * (x + e * u), y + e * v, z + d * 0.22]], [[d * 0.3, r * 0.05], [d * 0.24, r * 0.05]], { paint: 'dark', side: [0, 0, 1] }); });
    b.box([Math.abs(x - hx) - r * 0.94 + 2, d * 0.4, d * 0.6], [(hx + x - r * 0.94) / 2, y, z], { paint: 'dark' });
    b.detail(() => move([x, y, z - d * 0.12], (s) => ({ turn: [0, 0, (s.time ?? 0) * 9] }), () => pair((s) => {
      for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3, q = r - t * 1.5; beam(b, [[s * (x + Math.cos(a) * r * 0.2), y + Math.sin(a) * r * 0.2, z - d * 0.14], [s * (x + Math.cos(a) * q), y + Math.sin(a) * q, z - d * 0.14]], [[r * 0.2, 0.18], [r * 0.3, 0.1]], { paint: i % 3 ? 'metal' : 'accent', side: [-Math.sin(a) * s, Math.cos(a), 0.55] }); }
    }), {}));
  }, { far: true, name });
}

/** A great square engine block, the Hegemony's way: [w, h, l] about `at` on a hinge at x `hx`, a slatted mouth before, `bells` ([dx, dy, half wide, half high]) behind. */
export function block(b, [x, y, z], [w, h, l], hx, bells, { name = 'aft' } = {}) {
  const { move, vent } = b, f = z - l / 2, e = z + l / 2;
  move([hx, y, z], (s) => ({ turn: [(Math.PI / 2) * dials(s).tilt - 0.1 * s.pitch, 0, 0] }), () => {
    const m = b.hull([[f, w * 0.42, h * 0.4, h * 0.4, x, y], [f + l * 0.12, w / 2, h / 2, h / 2, x, y], [e - l * 0.24, w / 2, h / 2, h / 2, x, y], [e - l * 0.12, w * 0.42, h * 0.42, h * 0.42, x, y]], { section: 'block', both: true, ends: ['dark', 'dark'] });
    for (const [q0, q1, paint, rise] of [[0.14, 0.32, 'body', 0.3], [0.34, 0.42, 'accent', 0.34], [0.44, 0.62, 'body', 0.3], [0.64, 0.74, 'patch', 0.42]]) b.box([w + rise * 2, h + rise * 2, l * (q1 - q0)], [x, y, f + l * (q0 + q1) / 2], { paint, cut: 0.3 });
    vent([w * 0.62, h * 0.6], [x, y, f - 0.1], { slats: 5, deep: 1.2 });
    for (const q of [-1, 1]) b.bl([w * 0.16, h * 0.7, l * 0.3], [x + q * w * 0.52, y, z - l * 0.06], { paint: 'dark' });
    vent([l * 0.16, h * 0.4], [x + w / 2 + 0.42, y, z + l * 0.03], { rot: [0, -Math.PI / 2, 0], slats: 4, deep: 0.3 });
    for (const [dx, dy, bw, bh] of bells) b.bell([x + dx, y + dy, e + Math.min(bw, bh) * 0.25], bw, bh, { ring: 'square', still: true, both: true });
    b.hose([[x - w * 0.3, y + h * 0.56, f + l * 0.2], [x - w * 0.3, y + h * 0.62, z], [x - w * 0.2, y + h * 0.5, e - l * 0.12]], 0.35, { paint: 'metal' });
    return m;
  }, { far: true, name });
}

/** A foot that comes down out of the hull: its pad [w, l] at [x, z], its strut up to `top`, `up` it goes when it flies. */
export function foot(b, [x, z], [w, l], top, up) {
  b.move([x, top, z], (s) => ({ slide: [0, up * (1 - dials(s).legs), 0] }), () => {
    b.box([w, 1.1, l], [x, 0.55, z], { paint: 'dark', cut: 0.3 }); b.box([w * 0.8, 0.8, l * 0.8], [x, 1.4, z], { paint: 'accent', cut: 0.25 });
    b.box([w * 0.46, top - 1, l * 0.4], [x, (top + 1) / 2, z], { paint: b.c ? 'metal' : 'patch' }); b.rod([x, 1.2, z - l * 0.36], [x, top, z - l * 0.16], 0.36, { paint: 'metal', both: true });
  });
}

/**
 * A hollow body: planks between an outer and an inner line, `rows` of [z, outer, inner], each a list of [x, y] from the top of the
 * middle round the right side; drawn on both sides. `paint(i, z)` names plank i's colour; `only` the planks drawn.
 */
export function tube(b, rows, { paint = () => 'body', only = null, both = true } = {}) {
  const n = rows[0][1].length - 1, one = (s) => {
    for (let i = 0; i < n; i++) if (!only || only.includes(i)) for (let r = 0; r < rows.length - 1; r++) {
      const ring = ([z, o, q]) => [[...o[i], z], [...o[i + 1], z], [...q[i + 1], z], [...q[i], z]].map(([x, y, w]) => [s * x, y, w]), p = paint(i, (rows[r][0] + rows[r + 1][0]) / 2);
      solid(b, [ring(rows[r]), ring(rows[r + 1])], { paint: p, ends: [r ? null : 'dark', r === rows.length - 2 ? 'dark' : null] });
    }
  };
  if (both) b.pair(one); else one(1);
}
/** Armour laid over such a body: planks `only` of outer line `line` from z0 to z1, `rise` proud of it. */
export function lap(b, line, only, z0, z1, rise, paint = 'body', mid = [0, 10], line1 = line) {
  const out = (l, k) => l.map(([x, y]) => { const d = Math.hypot(x - mid[0], y - mid[1]) || 1; return [x + (k * (x - mid[0])) / d, y + (k * (y - mid[1])) / d]; }), e = Math.min(0.5, (z1 - z0) * 0.2);
  tube(b, [[z0, out(line, 0.02), out(line, -0.3)], [z0 + e, out(line, rise), out(line, -0.3)], [z1 - e, out(line1, rise), out(line1, -0.3)], [z1, out(line1, 0.02), out(line1, -0.3)]], { paint: () => paint, only });
}
