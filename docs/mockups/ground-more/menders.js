// The repair rig, drawn twice more, from no road on Earth: a tender that floats in the shape of a horseshoe and closes
// round a hurt gun, four arms at it at once; and a squat round crawler, two arms folded at its sides, whose shell
// opens like a hand to let out a third. Each carries five charges, a cell for every mend it has left, and they go out one by one.
// Two of the world's units to one of a drawing's; -z is ahead, y up from the ground (see defences.js).
import { block, loft, ngon, pipe, plate, solid, stack, stand } from '../ground-look/parts.js';
import { at, beam } from './grow.js';
import { cut, pad, sec, slit, trackPod } from './carriers.js';
import { LINK, clamp, ease, hoop, links, mod, oct, slab } from './defences.js';

const TAU = Math.PI * 2;

// ---------- an arm: a drum to turn on, an upper and a fore arm, a tool; a thick drum at every joint ----------

const foot = (k) => { stack(k, [[-0.1, ngon(10, 0.62)], [0.3, ngon(10, 0.56)]], { paint: 'metal', ends: [null, 'dark'] }); for (const s of [1, -1]) slab(k, [[-0.42, 0.2], [0.42, 0.2], [0.34, 0.95], [-0.34, 0.95]], s * 0.3, s * 0.5, { paint: 'accent', ends: ['accent', 'accent'] }); };
const upper = (L) => (k) => { pipe(k, [-0.56, 0, 0], [0.56, 0, 0], 0.33, { n: 9, paint: 'metal', ends: [true, true], cap: 'dark' }); beam(k, [[0, 0, 0], [0, 0.12, -L * 0.45], [0, 0, -L]], [[0.52, 0.62], [0.5, 0.56], [0.4, 0.42]], { side: [1, 0, 0], paint: 'body' }); beam(k, [[0, 0.32, -L * 0.2], [0, 0.4, -L * 0.45], [0, 0.26, -L * 0.8]], [[0.34, 0.2]], { side: [1, 0, 0], paint: 'patch' }); };
const fore = (L) => (k) => { pipe(k, [-0.42, 0, 0], [0.42, 0, 0], 0.36, { n: 9, paint: 'metal', ends: [true, true], cap: 'accent' }); beam(k, [[0, 0, 0], [0, -0.06, -L * 0.5], [0, 0, -L + 0.5]], [[0.36, 0.46], [0.34, 0.4], [0.26, 0.3]], { side: [1, 0, 0], paint: 'body' });
  // The tool: a collar, three short fingers about a torch.
  loft(k, [[-L + 0.1, oct(0, 0, 0.2, 7)], [-L + 0.6, oct(0, 0, 0.32, 7)]], { paint: 'dark', ends: ['dark', 'dark'] });
  for (const a of [0.5, 2.6, 4.7]) beam(k, [[Math.sin(a) * 0.28, Math.cos(a) * 0.28, -L + 0.4], [Math.sin(a) * 0.36, Math.cos(a) * 0.36, -L + 0.02], [Math.sin(a) * 0.14, Math.cos(a) * 0.14, -L - 0.3]], [[0.16], [0.14], [0.07]], { paint: 'metal' });
  loft(k, [[-L - 0.1, oct(0, 0, 0.1, 6)], [-L + 0.14, oct(0, 0, 0.13, 6)]], { paint: 'fire', ends: ['fire', null] }); };
const arm = (n, on, at0, stood, L) => ({ [`arm${n}`]: { draw: foot, on, at: at0, stood }, [`up${n}`]: { draw: upper(L), on: `arm${n}`, at: [0, 0.72, 0] }, [`fore${n}`]: { draw: fore(L), on: `up${n}`, at: [0, 0, -L], own: true } });
/** Arm `n` of a machine's `parts` between folded (`r` 0: its yaw, upper and fore angles) and its tool at `to`, a point from its foot as that stands. */
function reach(p, n, r, L, folded, [x, y, z]) {
  const h = y - 0.72, d = Math.hypot(x, z), D = Math.min(1.98 * L, Math.hypot(d, h)), bend = Math.acos(clamp(D / (2 * L))), up = Math.atan2(h, d), go = [Math.atan2(-x, -z), up + bend, -2 * bend], q = [ease(r * 1.5), ease(r * 1.25), ease(r * 1.4 - 0.4)];
  const a = folded.map((v, i) => v + (go[i] - v) * q[i]);
  p[`arm${n}`].rotation.y = a[0]; p[`up${n}`].rotation.x = a[1]; p[`fore${n}`].rotation.x = a[2];
}
/** A charge's cell, standing in its socket. */
const cell = (k) => { loft(k, [[-0.55, cut(0.72, 0.62, 0.18, 0, 0.46)], [0.55, cut(0.72, 0.62, 0.18, 0, 0.46)]], { paint: 'vein', ends: ['vein', 'vein'] }); };
const socket = (k) => { block(k, [1.0, 0.18, 1.5], [0, 0, 0], { paint: 'dark' }); for (const z of [-0.66, 0.66]) block(k, [1.0, 0.92, 0.2], [0, 0, z], { paint: 'metal', top: [0.7, 1] }); };
/** `left` charges' lights: a whole one bright, one in use going down, a spent one black. */
const cells = (left) => Object.fromEntries([0, 1, 2, 3, 4].map((i) => [`cell${i}`, { fire: 0, glow: 0.015 + 1.15 * clamp(left - i) }]));

// ---------- the tender: a horseshoe afloat ----------

const R = 5.25, GAPE = 0.62, SPAN = TAU - 2 * GAPE, along = (t) => GAPE + SPAN * t; // `t` 0 to 1 from one horn round to the other
const SHOE = [[4.6, 1.3], [4.85, 0.85], [5.6, 0.85], [6.05, 1.35], [5.6, 2.0], [4.85, 2.0]];
function shoe(k) {
  const N = 12, big = (t) => 0.62 + 0.42 * Math.sin(Math.PI * clamp(t * 1.0)) ** 0.7;
  const rings = Array.from({ length: N + 1 }, (_, i) => { const t = i / N, q = i === 0 || i === N ? 0.42 : big(t); return SHOE.map(([r, y]) => at(along(t), R + (r - R) * q, 1.4 + (y - 1.4) * q)); });
  const h = solid(k, rings, { ends: ['dark', 'dark'], paint: (i, j) => (j === 0 || j === 5 ? 'dark' : 'body') });
  for (let i = 1; i < N - 1; i++) { plate(k, h.face(i, 3), [0.08, 0.92], [0.1, 0.9], { paint: i % 3 === 1 ? 'accent' : 'patch', rise: 0.07 }); }
  for (const i of [0, N - 1]) plate(k, h.face(i, 3), [0.1, 0.9], [0.1, 0.9], { paint: 'accent', rise: 0.05 });
  // Its head, at the back: where it thinks and sees from.
  stand(k, [0, 0, 0], [0, Math.PI, 0], () => {
    const b = loft(k, [[-7.3, sec(1.7, 1.0, 1.4, 1.75)], [-6.3, sec(3.0, 0.75, 1.4, 2.3)], [-4.6, sec(3.4, 0.75, 1.4, 2.5)], [-4.0, sec(2.8, 0.95, 1.5, 2.25)]], { ends: ['dark', 'dark'] });
    slit(k, b.face(0, 3), [0.1, 0.9], [0.36, 0.76]);
    plate(k, b.face(2, 3), [0.16, 0.84], [0.1, 0.8], { paint: 'dark', rise: 0.05 });
  });
  stand(k, [0, 0, 0], [0, 0, 0], () => { block(k, [1.3, 0.34, 0.2], [0, 1.5, 3.96], { paint: 'dark' }); block(k, [0.9, 0.12, 0.1], [0, 1.6, 3.86], { paint: 'lamp' }); }); // the eye that watches its work
  for (const a of PADS) { stand(k, [0, 0, 0], [0, -a, 0], () => { block(k, [1.3, 0.5, 1.6], [0, 1.2, -6.4], { paint: 'body', top: [0.8, 1] }); }); }
  for (let i = 0; i < 5; i++) stand(k, CELLS[i][0], [0, CELLS[i][1], 0], () => socket(k));
}
const PADS = [0.98, 2.2, TAU - 2.2, TAU - 0.98], CELLS = [0, 1, 2, 3, 4].map((i) => { const a = Math.PI + (i - 2) * 0.26; return [at(a, 5.5, i % 4 ? 2.42 : 2.02), -a]; });
const shoePads = (k) => { for (const a of PADS) { const [x, , z] = at(a, 7.3, 0); pad(k, [x, 0.95, z], 1.15); } };
const T_ARMS = [0.95, 1.95, TAU - 1.95, TAU - 0.95], T_LONG = 2.35;
export const tender = {
  name: 'Repair tender', wide: 14, mends: true, gun: [0, 0],
  pieces: {
    hull: { draw: shoe }, pads: { draw: shoePads, on: 'hull', own: true },
    ...Object.assign({}, ...T_ARMS.map((a, i) => arm(i, 'hull', at(a, R, 2.0), [0, -a + Math.PI, 0], T_LONG))),
    ...Object.fromEntries(CELLS.map(([c, yaw], i) => [`cell${i}`, { draw: cell, on: 'hull', at: c, stood: [0, yaw, 0], own: true }])),
  },
  arms: 4, long: T_LONG,
  /** `reach` 0 its arms folded along its back to 1 at work; `weld` its torches; `left` the charges it has, 5 to 0; `spent` 0 to 1 dead on the ground. */
  pose({ reach: r = 0, weld = 0, left = 5, bob = 0, tilt = 0, time = 0, spent = 0 }, p) {
    const low = ease(r), own = cells(left);
    p.hull.position.y = (1.35 + 0.85 * low + 0.1 * bob) * (1 - spent) - 0.75 * spent; p.hull.rotation.x = tilt * (1 - spent) + 0.04 * spent; p.hull.rotation.z = 0.07 * spent;
    for (let i = 0; i < 4; i++) {
      // Each works over its own quarter of the gun, slowly.
      const s = i < 2 ? 1 : -1, w = 0.7 * Math.sin(time * 1.3 + i * 1.7), v = 0.45 * Math.sin(time * 1.9 + i * 2.3), fold = [s * 0.35, 0.95, -2.35];
      if (spent) { p[`arm${i}`].rotation.y = s * (0.3 + 0.2 * (i % 2)); p[`up${i}`].rotation.x = 0.35; p[`fore${i}`].rotation.x = -1.2; } else reach(p, i, r, T_LONG, fold, [w, -1.1 + v, -2.3 - 0.1 * Math.cos(w)]);
      own[`fore${i}`] = { fire: 0.02 + 3 * weld, glow: 0 };
    }
    own.pads = { fire: 0, glow: 0, lamp: (0.55 + 0.8 * (1 - 0.4 * low)) * (1 - 0.97 * spent) };
    return { fire: 0.1, lamp: 0.9 * (1 - spent), glow: 0.7 * (1 - spent), own, dead: 0.45 * spent };
  },
};

// ---------- the crawler that opens like a hand ----------

const C_LONG = 3.3, C_ARMS = [[-4.2, 1.5, -0.75], [0, 1.9, -1.85], [4.2, 1.5, -0.75]], C_PODS = [[-3.35, -2.6], [3.35, -2.6], [-3.35, 2.6], [3.35, 2.6]], C_TRACK = C_PODS.map(([x, z]) => [x, z - 1.6, z + 1.6, 1.0, 1.0]);
const RIM = 3.15, FINGERS = [0, 1, 2, 3, 4, 5].map((i) => (i / 6) * TAU), C_CELLS = [0, 1, 2, 3, 4].map((i) => { const a = Math.PI + (i - 2) * 0.36; return [at(a, 3.95, 1.72), -a]; });
function palm(k) {
  for (const [x, z] of C_PODS) trackPod(k, x, z, Math.sign(x), { h: 1.55, w: 1.5 });
  const o = (r) => ngon(12, r), b = stack(k, [[0.5, o(3.7)], [1.0, o(4.5)], [1.5, o(4.4)], [1.95, o(RIM + 0.1)]], { ends: ['dark', 'body'], paint: (i) => (i ? 'body' : 'dark') });
  // Spare plates lie round it like scales; its cable is wound about its waist.
  for (let j = 0; j < 12; j++) { if (j % 6 !== 5 && j % 6 !== 0) plate(k, b.face(1, j), [0.06, 0.94], [0.1, 0.94], { paint: j % 3 === 1 ? 'accent' : 'patch', rise: 0.1 }); if (j < 3 || j > 8) plate(k, b.face(2, j), [0.08, 0.92], [0.1, 0.8], { paint: 'patch', rise: 0.07 }); }
  for (const y of [0.74, 0.94]) stack(k, [[y - 0.09, o(4.42)], [y, o(4.62)], [y + 0.09, o(4.42)]], { paint: 'metal', ends: [null, null] });
  hoop(k, 12, RIM + 0.12, RIM - 0.3, 1.9, 2.12);
  // Three eyes ahead, under the rim.
  for (const a of [-0.2, 0, 0.2]) stand(k, [0, 0, 0], [0, -a, 0], () => { block(k, [0.5, 0.3, 0.2], [0, 1.5, -4.0], { paint: 'dark', top: [0.8, 1] }); block(k, [0.2, 0.1, 0.1], [0, 1.58, -4.12], { paint: 'lamp' }); });
  for (const a of FINGERS) stand(k, [0, 0, 0], [0, -a, 0], () => pipe(k, [-0.75, 2.14, -RIM], [0.75, 2.14, -RIM], 0.24, { n: 8, paint: 'metal', ends: [true, true], cap: 'accent' })); // the knuckles
  for (const [r, q] of [[2.5, 'dark'], [1.2, 'accent']]) hoop(k, 12, r, r - 0.3, 1.95, 2.03, q);
  for (const s of [1, -1]) { block(k, [1.7, 0.75, 1.9], [s * 4.15, 0.75, -0.75], { paint: 'body', top: [0.8, 0.8], cut: 0.12 }); block(k, [0.5, 0.5, 1.1], [s * 4.35, 1.15, 1.75], { paint: 'dark', top: [0.8, 0.9] }); } // what the two outer arms stand on
  for (const [c, yaw] of C_CELLS) stand(k, c, [0, yaw, 0], () => socket(k));
}
/** One finger of six: from its knuckle at the rim in and up to the crown (+z is inward), a joint half way. */
function finger(k) {
  const wide = (r) => r * 0.55, ring = (r, y, t) => [[-wide(r), y, RIM - r], [wide(r), y, RIM - r], [wide(r) * 0.9, y - t, RIM - r], [-wide(r) * 0.9, y - t, RIM - r]];
  const g = solid(k, [ring(3.05, 0.2, 0.3), ring(1.95, 0.98, 0.34), ring(0.42, 1.3, 0.24)], { ends: ['dark', 'metal'] });
  plate(k, g.face(0, 0), [0.08, 0.92], [0.1, 0.9], { paint: 'patch', rise: 0.07 }); plate(k, g.face(1, 0), [0.1, 0.9], [0.1, 0.62], { paint: 'body', rise: 0.07 }); plate(k, g.face(1, 0), [0.1, 0.9], [0.68, 0.96], { paint: 'accent', rise: 0.07 });
  block(k, [0.9, 0.34, 0.5], [0, -0.14, 0.12], { paint: 'metal' });
}
export const hand = {
  name: 'Repair crawler', wide: 12, mends: true, gun: [0, -8.9],
  pieces: {
    hull: { draw: palm }, under: { draw: links(C_TRACK, false) },
    ...Object.fromEntries(FINGERS.map((a, i) => [`finger${i}`, { draw: finger, on: 'hull', at: at(a, RIM, 2.14), stood: [0, -a, 0] }])),
    ...Object.assign({}, ...C_ARMS.map((q, i) => arm(i, 'hull', q, [0, 0, 0], C_LONG))),
    ...Object.fromEntries(C_CELLS.map(([c, yaw], i) => [`cell${i}`, { draw: cell, on: 'hull', at: c, stood: [0, yaw, 0], own: true }])),
  },
  arms: 3, long: C_LONG,
  /** As the tender's; `drive` how far it has gone. Its fingers open first, the one ahead right down, the rest cupped. */
  pose({ drive = 0, reach: r = 0, weld = 0, left = 5, time = 0, spent = 0 }, p) {
    const open = ease((r - 0.12) * 2.2), out = clamp((r - 0.25) / 0.75), own = cells(left);
    p.under.position.z = mod(drive, LINK);
    FINGERS.forEach((a, i) => { p[`finger${i}`].rotation.x = -([2.75, 1.95, 1.5, 1.35, 1.5, 1.95][i] + spent * [0.2, 0.5, 0.75, 0.9, 0.6, 0.3][i]) * open; });
    // Two arms ride outside its shell, folded like a mantis's, so it is plain what it is for before it opens; the third is inside.
    for (let i = 0; i < 3; i++) {
      const w = 0.4 * Math.sin(time * 1.3 + i * 1.7), v = 0.4 * Math.sin(time * 1.9 + i * 2.3), [x, y, z] = C_ARMS[i], side = i - 1, to = [side * 2.9 + w - x, (side ? 2.1 : 3.4) + v - y, (side ? -6.7 : -6.5) - z];
      if (spent) { p[`arm${i}`].rotation.y = -side * 0.7; p[`up${i}`].rotation.x = 0.5; p[`fore${i}`].rotation.x = -1.3; } else reach(p, i, side ? clamp(r * 1.7) : out, C_LONG, side ? [-side * 0.06, Math.PI - 0.72, -2.72] : [0, Math.PI - 0.12, -2.98], to);
      own[`fore${i}`] = { fire: 0.02 + 3 * weld, glow: 0 };
    }
    return { fire: 0.1, lamp: 0.9 * (1 - spent), glow: 0.7 * (1 - spent), own, dead: 0.45 * spent };
  },
};
