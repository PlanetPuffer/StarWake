// B, the Kraken: an armoured spear of a hull that swims point first, six jointed arms folded behind it like a shut umbrella.
// Forward -z, up +y, a unit is ten of the world's; its arms open over its stern, where its beak is.
import { EMBER, beam, curve, from, grille, knuckle, lay, lerp, web } from './shapes.js';

const STATION = Math.PI / 8; // a round hull's stations are this far round
const ROUND_ = [[-18, 0.12], [-15.5, 0.75], [-11, 1.75], [-5, 2.6], [1, 2.95], [4.6, 2.7], [6.2, 2.2]];
const deg = Math.PI / 180;

function hull(k) {
  const h = k.hull(ROUND_.map(([z, r]) => [z, r * 1.06, r, r * 0.94]), { section: 'round', smooth: true, steps: 3, paint: (z) => (z > -6 ? 'flesh' : 'dark') });
  const on = (z, a, off) => h.at(z, (a * deg) / STATION, off), petal = (z0, z1, a, w0, w1, o) => lay(k, on, [[z0, a - w0], [z1, a - w1], [z1, a + w1], [z0, a + w0]], { nu: 6, nv: 4, rise: 0.24, ...o });
  // Six long petals over the fore hull, in the arms' own lines, and six between them aft, lapping their ends.
  for (const a of [30, 90, 150, -30, -90, -150]) petal(-15.6, -1.4, a, 24, 25.5, { paint: 'body' });
  for (const a of [0, 60, 120, 179.9, -60, -120]) {
    const wide = Math.abs(a) > 170 ? 0 : 1;
    if (wide) petal(-3.4, 5.2, a, 12, 25, { rise: 0.4, nu: 4 });
    else for (const s of [1, -1]) lay(k, on, [[-3.4, 168 * s], [5.2, 155 * s], [5.2, 179.9 * s], [-3.4, 179.9 * s]], { rise: 0.4, nu: 4 });
  }
  // The point of the spear.
  k.hull([[-21, 0.03, 0.03, 0.03], [-18, 0.42, 0.42, 0.42], [-15.2, 0.98, 0.94, 0.9]], { section: 'facet', paint: 'accent' });
  for (const [a, s] of [[0, 1], [180, -1]]) k.fin([[0, 0], [0.9, 3.4], [0.8, 4.6], [0, 5]], 0.2, [0, 0.75 * s, -17.4], a * deg, { paint: 'accent' });
  // Grilles down its flanks; the keel over it, with its watch slit; a rack of small tubes under it.
  for (const a of [30, 90, 150]) for (const s of [1, -1]) for (const z of [-9.5, -5.2]) grille(k, on, z, a * s, 1.7, 0.3, 13);
  for (const a of [60, 120]) for (const s of [1, -1]) grille(k, on, 2.6, a * s, 1.6, 0.46, 13);
  k.hull([[-9.5, 0.1, 0.05, 0.4, 0, 2.05], [-6.6, 0.55, 0.55, 0.6, 0, 2.6], [-1.5, 0.72, 0.85, 0.8, 0, 3.05], [2.6, 0.6, 0.7, 0.7, 0, 3.15], [5.6, 0.25, 0.25, 0.5, 0, 2.7]], { section: 'belt', smooth: true, steps: 2, paint: 'accent' });
  k.box([1.0, 0.2, 0.9], [0, 3.02, -6.1], { paint: 'glass', nose: [0.7, 1] });
  for (const z of [-3.6, -2.2, -0.8, 0.6]) k.box([1.55, 0.3, 0.42], [0, 3.55, z], { paint: 'dark' });
  // The collar its arms are hung from, with a small bell between each two.
  k.drum([0, 0], [[4.9, 2.75, 2.65, 'dark'], [5.2, 3.15, 3.05, 'patch'], [6.5, 3.15, 3.05, 'dark'], [6.7, 2.2, 2.2, 'soot'], [6.5, 0.01, 0.01, 'soot']], { seg: 24 });
  for (let i = 0; i < 6; i++) { const a = i * 60 * deg; k.bell([Math.sin(a) * 2.45, Math.cos(a) * 2.38, 7.2], 0.42, 0.42, { both: false, seg: 12, still: true }); }
  // Its throat: the great bell it drives itself with, and fires.
  k.bell([0, 0, 8.4], 1.5, 1.5, { both: false, seg: 24, still: true, petals: 'patch' });
  // The beak round it, three blades that part.
  for (const a of [0, 120, 240]) {
    const c = Math.cos(a * deg), s = Math.sin(a * deg), put = ([x, y, z]) => [x * c + y * s, y * c - x * s, z];
    k.move(put([0, 1.75, 6.8]), (st) => ({ turn: [-0.62 * st.act * c, 0.62 * st.act * s * -1 * -1, 0].map((v, i) => (i === 1 ? 0.62 * st.act * s : v)) }), () => {
      beam(k, curve([[0, 1.75, 6.6], [0, 2.0, 8.2], [0, 1.5, 9.8], [0, 0.35, 11.2]], 2).map(put), [[1.5, 0.4], [1.9, 0.5], [1.2, 0.4], [0.08, 0.1]], { n: 6, side: put([1, 0, 0]), paint: 'accent' });
    });
  }
}

// ---------- its arms: each drawn from its hinge back along +z, +y the side that is out when they are shut ----------
const LONGS = [[10.6, 7.8], [8.4, 9.6]]; // every other arm is jointed further out, so no two elbows lie side by side
export const longOf = (i) => LONGS[i % 2];
/**
 * One length of an arm: sinew and girder under, one long blade of armour over it from past its hinge to over the next, a
 * ram down each side. `reach` how far the blade runs [before, past].
 */
const length = (long, [w0, h0], [w1, h1], reach) => (k) => {
  const h = k.hull([[-0.2, w0 * 0.7, h0 * 0.7, h0 * 0.8], [1.0, w0, h0, h0 * 0.9], [long * 0.55, lerp(w0, w1, 0.4), lerp(h0, h1, 0.4), lerp(h0, h1, 0.5) * 0.8], [long - 0.5, w1, h1, h1 * 0.8], [long + 0.1, w1 * 0.75, h1 * 0.7, h1 * 0.6]], { section: 'fold', paint: (_, s) => (Math.abs(s) > 4 ? 'flesh' : 'dark') });
  // The blade: a roof of armour, drawn to a point past the elbow, a bone ridge down it.
  const [a, b] = [-reach[0], long + reach[1]], roof = [[a, 0.35, 0.5], [a + 1.2, 0.95, 1], [long * 0.35, 1.22, 1.12], [long * 0.75, 1.08, 1.05], [long + reach[1] * 0.35, 0.78, 0.95], [b, 0.08, 0.8]];
  const at = (z) => { let n = 0; while (n < roof.length - 2 && z > roof[n + 1][0]) n++; const [p, q] = [roof[n], roof[n + 1]], t = (z - p[0]) / (q[0] - p[0]), u = z / long; return [lerp(p[1], q[1], t) * lerp(w0, w1, Math.max(0, Math.min(1, u))), lerp(p[2], q[2], t) * lerp(h0, h1, Math.max(0, Math.min(1, u)))]; };
  const zs = [...new Set([...roof.map((x) => x[0]), long * 0.55])].sort((x, y) => x - y);
  for (const m of [1, -1]) lay(k, (z, v, off) => { const [w, t] = at(z), y = t * (1.12 - 0.42 * v ** 1.6 - 0.75 * Math.max(0, v - 0.7)); return [m * (w * v + off * v * 0.7), y + off * (1 - 0.45 * v), z]; }, [[a, 0], [b, 0], [b, 1], [a, 1]], { rise: 0.24, sink: 0.12, nu: zs.length + 2, nv: 3, cut: 0.02 });
  beam(k, zs.map((z) => [0, at(z)[1] * 1.12 + 0.24, z]), [[0.16, 0.2], [0.36, 0.42], [0.34, 0.4], [0.06, 0.12]], { n: 4, side: [1, 0, 0], paint: 'accent' });
  for (const z of [long * 0.3, long * 0.62]) for (const m of [1, -1]) k.box([0.3, 0.16, 1.3], [at(z)[0] * 0.55 * m, at(z)[1] * 0.98 + 0.2, z], { paint: 'dark', both: false });
  for (const m of [1, -1]) {
    k.rod([w0 * 0.62 * m, -h0 * 0.85, 0.8], [w1 * 0.66 * m, -h1 * 1.05, long * 0.6], 0.24, { seg: 8, paint: 'metal' });
    k.rod([w1 * 0.66 * m, -h1 * 1.05, long * 0.6], [w1 * 0.66 * m, -h1 * 1.0, long - 0.1], 0.13, { seg: 8, paint: 'patch' });
  }
  k.box([w1 * 1.9, 0.4, 0.9], [0, -h1 * 1.0, long * 0.6], { paint: 'dark' });
  knuckle(k, [-w1 * 1.02, 0, long], [w1 * 1.02, 0, long], h1 * 0.86, { cap: 'patch' });
};
const upper = (i) => (k) => { knuckle(k, [-1.15, 0, 0], [1.15, 0, 0], 0.85, { cap: 'patch' }); length(longOf(i)[0], [1.42, 1.0], [1.14, 0.84], [1.1, 1.5])(k); };
const fore = (i) => length(longOf(i)[1], [1.08, 0.82], [0.74, 0.6], [-0.4, 0.9]);
const HANDS = {
  // A long gun, its breech in the wrist.
  gun(k) {
    k.box([1.15, 1.0, 2.6], [0, 0, 1.0], { paint: 'body', tail: [0.8, 0.8] });
    k.box([1.35, 0.4, 1.4], [0, 0.42, 0.9], { paint: 'patch' });
    k.rod([0, 0, 2.2], [0, 0, 6.8], 0.36, { r1: 0.3, seg: 12, paint: 'metal' });
    for (const z of [2.9, 3.6, 4.3]) k.rod([0, 0, z], [0, 0, z + 0.32], 0.47, { seg: 12, paint: 'dark' });
    k.rod([0, 0, 6.3], [0, 0, 7.5], 0.5, { seg: 12, paint: 'dark' });
    k.rod([0, 0, 7.48], [0, 0, 7.54], 0.32, { seg: 12, paint: 'heat' });
  },
  // Three talons that take hold.
  claw(k) {
    k.hull([[-0.2, 0.55, 0.5, 0.5], [0.8, 0.85, 0.8, 0.8], [1.7, 0.7, 0.65, 0.65]], { section: 'fold', paint: 'patch', ends: ['dark', 'soot'] });
    for (const a of [0, 120, 240]) {
      const c = Math.cos(a * deg), s = Math.sin(a * deg), put = ([x, y, z]) => [x * c + y * s, y * c - x * s, z];
      k.move(put([0, 0.55, 1.4]), (st) => ({ turn: [-0.85 * (st.grip ?? 0) * c, 0.85 * (st.grip ?? 0) * s, 0] }), () => {
        beam(k, curve([[0, 0.55, 1.2], [0, 1.15, 2.6], [0, 1.0, 4.4], [0, 0.12, 5.8]], 2).map(put), [[0.6, 0.55], [0.55, 0.5], [0.4, 0.36], [0.06, 0.08]], { n: 6, paint: 'accent' });
      });
    }
  },
  // The reel the flying claw is run out from (the claw itself is a piece of its own).
  reel(k) {
    k.hull([[-0.2, 0.55, 0.5, 0.5], [0.6, 0.8, 0.72, 0.72], [2.0, 0.66, 0.6, 0.6]], { section: 'fold', paint: 'body', ends: ['dark', 'soot'] });
    k.rod([-1.0, -0.05, 0.9], [1.0, -0.05, 0.9], 0.75, { seg: 14, paint: 'metal' });
    for (const x of [-1, 1]) k.rod([x * 0.95, -0.05, 0.9], [x * 1.15, -0.05, 0.9], 0.92, { seg: 14, paint: 'patch' });
  },
};
function hook(k) {
  k.rod([0, 0, 1.4], [0, 0, 3.2], 0.36, { seg: 10, paint: 'metal' });
  k.hull([[2.6, 0.3, 0.3, 0.3], [3.3, 0.6, 0.55, 0.55], [4.4, 0.42, 0.4, 0.4], [5.0, 0.1, 0.1, 0.1]], { section: 'facet', paint: 'accent' });
  for (const a of [45, 135, 225, 315]) {
    const c = Math.cos(a * deg), s = Math.sin(a * deg), put = ([x, y, z]) => [x * c + y * s, y * c - x * s, z];
    k.move(put([0, 0.45, 3.4]), (st) => ({ turn: [-1.0 * (st.barb ?? 0) * c, 1.0 * (st.barb ?? 0) * s, 0] }), () => beam(k, curve([[0, 0.4, 3.3], [0, 0.75, 4.2], [0, 0.55, 5.4], [0, -0.1, 6.0]], 2).map(put), [[0.34, 0.34], [0.3, 0.3], [0.05, 0.06]], { n: 6, paint: 'accent' }));
  }
}
function stump(k) {
  knuckle(k, [-1.05, 0, 0], [1.05, 0, 0], 0.72, { cap: 'patch' });
  k.hull([[0, 0.7, 0.55, 0.6], [1.0, 1.05, 0.7, 0.7], [2.3, 0.8, 0.6, 0.55]], { section: 'fold', paint: 'dark', ends: ['dark', 'heat'] });
  for (const [x, y, l] of [[0.5, 0.4, 1.0], [-0.55, 0.25, 0.6], [0.1, -0.45, 1.3], [-0.3, 0.55, 0.9]]) k.rod([x, y, 1.6], [x * 1.25, y * 1.3, 2.3 + l], 0.13, { r1: 0.04, seg: 6, paint: 'soot' });
}
function finDraw(k) {
  const w = k.wing([[0.9, 0, -14.2, -5.0, 0.8], [3.6, 0.05, -12.0, -4.2, 0.6], [7.0, 0.05, -8.2, -3.6, 0.36], [9.4, 0, -4.4, -2.6, 0.12]], { both: false, paint: (_, c) => (c > 0.72 ? 'flesh' : 'dark') });
  for (const u of [1, -1]) {
    const on = (x, c, off) => w(x, c, u, off);
    lay(k, on, [[1.4, 0.03], [9.0, 0.06], [8.8, 0.3], [1.6, 0.3]], { nu: 5, nv: 2, rise: 0.13, sink: 0.03 });
    lay(k, on, [[1.7, 0.36], [6.6, 0.36], [6.2, 0.68], [1.9, 0.66]], { nu: 4, nv: 2, rise: 0.1, sink: 0.03, paint: 'patch' });
  }
  let was = null;
  for (let i = 0; i <= 6; i++) {
    const x = 1.4 + i * 1.25, root = w(x, 0.62, 1, 0.04), end = [x + 0.5, 0, w(x, 1)[2] + 1.0];
    beam(k, [root, [x + 0.2, 0.04, w(x, 1)[2]], end], [[0.26, 0.24], [0.2, 0.2], [0.05, 0.06]], { paint: 'accent' });
    const row = [w(x, 0.9), [x + 0.2, 0, w(x, 1)[2]], end];
    if (was) web(k, [was, was.map((p, j) => p.map((v, a) => (v + row[j][a]) / 2 - (a === 2 && j === 2 ? 0.55 : 0))), row]);
    was = row;
  }
}

/** Its arms' places round it, in degrees from the top, and what each carries. */
export const ARMS = [[30, 'claw'], [90, 'gun'], [150, 'reel'], [210, 'reel'], [270, 'gun'], [330, 'claw']];
export const TIP = { gun: [0, 0, 9.9], claw: [0, 0, 5.7], reel: [0, 0, 2.1] };
const pieces = {
  hull: { draw: hull, wounds: [[1.4, 2.0, -6], [-1.8, 1.6, 0], [2.2, 0.4, 2.5]] },
  finR: { draw: from([0.9, 0, 0], finDraw), at: [0.9, 0, 0], on: 'hull' },
  finL: { draw: from([0.9, 0, 0], finDraw), at: [-0.9, 0, 0], on: 'hull', flip: true },
};
ARMS.forEach(([a, kind], i) => {
  const at = [Math.sin(a * deg) * 2.75, Math.cos(a * deg) * 2.65, 6.0], stood = [0, 0, -a * deg];
  Object.assign(pieces, {
    [`upper${i}`]: { draw: upper(i), at, stood, on: 'hull', wounds: [[0.3, 0.8, 3]] },
    [`fore${i}`]: { draw: fore(i), at: [0, 0, longOf(i)[0]], on: `upper${i}`, wounds: [[0.2, 0.6, 4]] },
    [`hand${i}`]: { draw: (k) => k.place([0, 0, 0], 1.3, () => HANDS[kind](k)), at: [0, 0, longOf(i)[1]], on: `fore${i}`, wounds: [[0, 0.5, 1]] },
    [`stump${i}`]: { draw: stump, at, stood, on: 'hull', wounds: [[0, 0.6, 1.4]] },
    ...(kind === 'reel' && { [`hook${i}`]: { draw: (k) => k.place([0, 0, 0], 1.3, () => hook(k)), at: [0, 0, 0], on: `hand${i}` } }),
  });
});

/** An arm's [shoulder, elbow, wrist, twist] shut, half out as it brakes, and wide. */
export const SHUT = [0.085, 0.03, 0.0, 0], WIDE = [-1.12, -0.12, 0.55, 0], HOLD = [-1.0, 1.05, 0.75, 0];
export const mixArm = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
/** `arms` where each arm stands ([shoulder, elbow, wrist, twist]; shut if not said), or `open` all of them from shut (0) to wide (1); `ripple` its fins; `act` its beak; `grip` its claws; `out` how far each flying claw is run (units), its arm's number the key; `lost` arms gone. */
function pose({ arms = null, open = 0, ripple = 0, beat = 0, out = {}, lost = [] }, p) {
  ARMS.forEach(([, kind], i) => {
    const [s, e, w, t] = arms?.[i] ?? mixArm(SHUT, WIDE, open), gone = lost.includes(i);
    p[`upper${i}`].rotation.set(s, t, 0, 'YXZ'); p[`fore${i}`].rotation.set(e, 0, 0); p[`hand${i}`].rotation.set(w, 0, 0);
    p[`upper${i}`].visible = !gone; p[`stump${i}`].visible = gone;
    if (kind === 'reel') p[`hook${i}`].position.z = out[i] ?? 0;
  });
  p.finR.rotation.set(0, 0, 0.26 * Math.sin(beat) * ripple + 0.06); p.finL.rotation.set(0, 0, -0.26 * Math.sin(beat) * ripple - 0.06);
}

export const KRAKEN = {
  name: 'B, the Kraken', pieces, pose, unit: 10, origin: true, moving: true, radius: 60, flame: 9, wound: 2.4, base: { ripple: 0.6, beat: 0, burn: 1.6, heat: 0.12, act: 0.15 },
  palette: EMBER,
  paints: { body: 0x93a9a4, accent: 0xc6bca2, patch: 0x6c807d, dark: 0x25292c, metal: 0x747c7c, glass: 0x140d08, soot: 0x08080a, fire: 0xffb050, lamp: 0xffb050, flesh: 0x50233a, vein: 0xffa040, mark: 0xb9b098, heat: 0xffa040 },
};
