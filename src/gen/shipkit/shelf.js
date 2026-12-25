// The parts shelf: mechanisms more than one design can use, drawn into the kit (kit.js), each taken from the model that
// drew it best (docs/drawing.md "The parts shelf", which also lists those that live elsewhere). Mechanisms, not
// weapons: what a boss fights with is its own. tests/shelf.test.js runs the drawing check on each through its travel,
// and tests/tools/samedrawing.mjs says whether a change here moved anything on a model that uses it.
import { block, solid } from './groundparts.js';

/** A solid across x from `x0` to `x1`, its side view `line` of [z, y]. */
export const slab = (k, line, x0, x1, o = {}) => solid(k, [x0, x1].map((x) => line.map(([z, y]) => [x, y, z])), { ends: ['body', 'body'], ...o });

/**
 * A hydraulic ram from the pin `from` to what it drives: a cylinder `shell` long and `r` thick, its collar, and the
 * bright rod out to the far pin, drawn at `drawn` and standing at `to(s)` in the ship's state s. (From the Switchblade.)
 */
export function ram(k, from, drawn, to, { r = 0.075, shell = 0.56, both = false } = {}) {
  const toward = (p) => { const d = p.map((v, i) => v - from[i]), long = Math.hypot(...d); return { long, dir: d.map((v) => v / long) }; };
  const rest = toward(drawn), on = (d) => from.map((v, i) => v + rest.dir[i] * d);
  /** The turn that carries the ram as drawn onto its heading in state `s`, as a rotation vector. */
  const swing = (s) => {
    const [a, b] = [rest.dir, toward(to(s)).dir];
    const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sin = Math.hypot(...n);
    const angle = Math.atan2(sin, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]);
    return n.map((v) => (sin ? (v / sin) * angle : 0));
  };
  k.move(from, (s) => ({ turn: swing(s) }), () => {
    k.rod(on(-0.08), on(shell), r, { paint: 'dark', both, seg: 10 });
    k.rod(on(shell - 0.06), on(shell + 0.02), r * 1.2, { paint: 'accent', both, seg: 10 });
    k.move(from, (s) => { const d = toward(to(s)).long - rest.long; return { slide: rest.dir.map((v) => v * d) }; }, () => k.rod(on(shell - 0.26), drawn, (r * 8) / 15, { paint: 'metal', both, seg: 8 }));
  });
}

/**
 * A short fat track unit at `x`, from `a` to `b` along z, `w` wide and `h` high, the ground at 0: its dark belt, the
 * plate down its outer side and an axle's end by each roller. (From the convoy's trucks.)
 */
export function trackPod(k, x, a, b, { w = 1.2, h = 0.95 } = {}) {
  slab(k, [[a + 0.62, 0.04], [b - 0.62, 0.04], [b, 0.5], [b - 0.2, h], [a + 0.2, h], [a, 0.5]], x - w / 2, x + w / 2, { paint: 'dark', ends: ['dark', 'dark'] });
  const o = x + Math.sign(x) * (w / 2 + 0.02);
  slab(k, [[a + 0.8, 0.18], [b - 0.8, 0.18], [b - 0.4, 0.5], [a + 0.4, 0.5]], o, o + Math.sign(x) * 0.06, { paint: 'metal', ends: ['metal', 'metal'] });
  for (const [z, y] of [[a + 0.3, 0.24], [b - 0.3, 0.24]]) block(k, [w + 0.06, 0.12, 0.26], [x, y, z], { paint: 'metal' });
}

/**
 * A folding arm: one joint riding on the last, each `{ at, pose, knuckle: [size, at], draw() }`: hinged at `at`, turned
 * as `pose(s)` says, a dark knuckle block on the hinge and what `draw` puts beyond it. (From the Grafter's tender's crane.)
 */
export function foldingArm(k, [joint, ...rest]) {
  if (!joint) return;
  k.move(joint.at, joint.pose, () => {
    k.box(...joint.knuckle, { paint: 'dark', both: false });
    joint.draw();
    foldingArm(k, rest);
  });
}

/**
 * A telescoping landing leg at (x, z): its strut from `top` down to a broad pad on the ground at `foot`, drawn out as
 * it stands when the state's `act` is 1 and drawn up by `travel` at 0. (From the dropship.)
 */
export function landingLeg(k, x, z, { top, foot, travel = 1.7, r = 0.26, pad = [1.1, 0.34, 2.0], both = true }) {
  k.move([x, top - 1, z], (s) => ({ slide: [0, travel * (1 - s.act), 0] }), () => {
    k.rod([x, top, z], [x, foot + 0.3, z], r, { paint: 'metal', both, seg: 6 });
    k.box(pad, [x, foot + pad[1] / 2, z], { paint: 'dark', both });
  });
}

/**
 * A squared lift engine about `at`, its bell aft: `size` its casing, set `back` of the middle, a band of the side's
 * colour round it `bandAt` ahead and `bandLong` long, a sooted intake plate if `intake`. (From the dropship.)
 */
export function squareLiftPod(k, [x, y, z], { size: [w, h, l], back, cut, bandAt, bandLong, bandCut, bell: [bw, bh, aft], intake = false, both = x > 0 }) {
  k.box([w, h, l], [x, y, z - back], { cut, nose: [0.85, 0.8], both });
  k.box([w + 0.15, h + 0.15, bandLong], [x, y, z - bandAt], { paint: 'accent', cut: bandCut, both });
  if (intake) k.box([2.4, 2.5, 0.1], [x, y, z - 3.12], { paint: 'soot', both });
  k.bell([x, y, z + aft], bw, bh, { ring: 'square', long: 1.0, both });
}

/**
 * A round lift engine about `at`, its bell aft: `rows` of [z off the middle, how far round] for its casing, then what
 * `dress(casing)` puts on it. (From the dropship.)
 */
export function roundLiftPod(k, [x, y, z], { rows, paint, bell: [r, aft, seg], both = x > 0, dress }) {
  const casing = k.hull(rows.map(([dz, q]) => [z + dz, q, q, q, x, y]), { section: 'round', paint, both, ends: ['soot', 'dark'] });
  dress(casing);
  k.bell([x, y, z + aft], r, r, { seg, long: 1.0, both });
}

/**
 * A bank of capacitors: three rows of three cans on a dark bed, a bus bar over each row, standing out from the face at
 * `x` toward `up` (1 or -1) along x, the first can's middle at (y, z), `d` apart. (From the Storm Fort.)
 */
export function capacitorBank(k, { x, y, z, up = 1, d = 0.62 }) {
  const at = (h, i, j) => [up * (x + h), y + i * d, z + j * d];
  k.box([0.3, 3 * d + 0.1, 3 * d + 0.1], at(0, 1, 1), { paint: 'dark', both: false, cut: 0 });
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) k.rod(at(0, i, j), at(0.82, i, j), 0.24, { seg: 7, paint: 'metal' });
    k.rod(at(0.9, i, -0.3), at(0.9, i, 2.3), 0.08, { seg: 4, paint: 'accent' });
  }
}
