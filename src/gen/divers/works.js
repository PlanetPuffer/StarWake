// What stands on the diving warship and works: its tower and masts, its two gun houses, its four small guns, the vents under
// their lids and the doors its missiles leave by. Each that opens, turns, lights or can be shot off is a fitting
// (../warships/fittings.js) by its name; the places are the plan's (../diverplan.js), in units of UNIT.
import { ONE, TAU, beam, block, faces, into, loft, ngon, oct, pipe, plate, run, solid, stack, stand } from '../shipkit/groundparts.js';
import { hypot2 } from '../../sim/hypot.js';
import { DIVER } from '../diverplan.js';
import { SIDES, joint, units, wreckedRing } from '../walkers/shared.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ---------- the tower ----------

/** The tower's outline: a blade from `z0` to `z1`, `w` half wide, its nose `nose` long and its tail `tail`. */
const blade = (z0, z1, w, nose = 0.9, tail = 0.8) => [[-w * 0.22, z0], [w * 0.22, z0], [w * 0.8, z0 + nose * 0.6], [w, z0 + nose], [w, z1 - tail], [w * 0.4, z1], [-w * 0.4, z1], [-w, z1 - tail], [-w, z0 + nose], [-w * 0.8, z0 + nose * 0.6]];

/** The tower: three tiers raked back like a dorsal fin, each stepped in from the one under it, a lit slit between, planes on its flanks. */
export function tower(k, rig, look) {
  const tier = (rows, o) => stack(k, rows.map(([y, z0, z1, w, nose, tail]) => [y, blade(z0, z1, w, nose, tail)]), o);
  // Its foot, let into the deck.
  const foot = tier([[0.95, -3.85, 0.72, 0.95, 1.3, 1.1], [1.5, -3.4, 0.45, 0.74, 1.2, 0.9]], { paint: 'patch', ends: [null, 'dark'] });
  for (const j of [2, 3, 7, 8]) plate(k, foot.face(0, j), [0.06, 0.94], [0.16, 0.9], { paint: 'body', rise: 0.05 });
  const low = tier([[1.45, -3.15, 0.1, 0.62, 1.1], [2.72, -2.6, 0.36, 0.54, 1.0]], { paint: 'body', ends: [null, 'dark'] });
  for (const j of [3, 7]) for (const [u, v, p] of [[[0.03, 0.36], [0.06, 0.52], 'body'], [[0.03, 0.36], [0.57, 0.94], 'patch'], [[0.4, 0.97], [0.5, 0.94], 'body']]) plate(k, low.face(0, j), j === 3 ? u : [1 - u[1], 1 - u[0]], v, { paint: p, rise: 0.05 });
  for (const j of [1, 2, 8, 9]) plate(k, low.face(0, j), [0.05, 0.95], [0.08, 0.92], { paint: j % 7 === 1 ? 'accent' : 'body', rise: 0.05 });
  tier([[2.72, -2.42, 0.22, 0.42], [2.92, -2.36, 0.24, 0.42]], { paint: 'soot', ends: [null, null] });
  slit(k, 2.77, 2.87, -2.41, 0.22, 0.425, 2);
  const mid = tier([[2.9, -2.6, 0.42, 0.5], [3.45, -2.3, 0.52, 0.45]], { paint: 'accent', ends: ['dark', 'dark'] });
  for (const j of [3, 7]) plate(k, mid.face(0, j), j === 3 ? [0.4, 0.95] : [0.05, 0.6], [0.16, 0.84], { paint: 'body', rise: 0.04 });
  tier([[3.45, -2.12, 0.3, 0.35], [3.62, -2.06, 0.32, 0.35]], { paint: 'soot', ends: [null, null] });
  slit(k, 3.49, 3.59, -2.1, 0.3, 0.355, 3);
  const top = tier([[3.6, -2.42, 0.58, 0.44, 0.7], [3.78, -2.3, 0.7, 0.45, 0.7, 1.0], [4.1, -1.75, 0.5, 0.3, 0.6, 0.9]], { paint: (b) => (b ? 'patch' : 'body'), ends: ['dark', 'patch'] }); // its brow, over the bridge
  for (const j of [2, 3, 7, 8]) plate(k, top.face(1, j), [0.08, 0.92], [0.14, 0.86], { paint: 'accent', rise: 0.03 });
  // Its planes, swept back, a lamp at each tip.
  k.wing([[0.46, 2.36, -2.2, -0.9, 0.17], [0.82, 2.3, -1.7, -0.75, 0.13], [1.18, 2.22, -1.15, -0.62, 0.06]], { paint: (i, back) => (back > 0.75 ? 'dark' : i ? 'accent' : 'body') });
  for (const s of SIDES) {
    block(k, [0.05, 0.05, 0.26], [s * 1.18, 2.2, -0.9], { paint: 'lamp' });
    for (let i = 0; i < 4; i++) block(k, [0.07, 0.5, 0.07], [s * 0.6, 1.56, -0.95 + i * 0.19], { paint: 'soot', top: [0.6, 1], shift: [-s * 0.03, 0.1] }); // louvres
    k.detail(() => {
      run(k, [[s * 0.4, 1.5, 0.2], [s * 0.36, 2.7, 0.36], [s * 0.3, 3.5, 0.5]], 0.04, { paint: 'metal' });
      for (let i = 0; i < 9; i++) block(k, [0.05, 0.025, 0.2], [s * (0.655 - i * 0.008), 1.62 + i * 0.12, -1.72 + i * 0.03], { paint: 'metal' }); // rungs
      block(k, [0.2, 0.16, 0.24], [s * 0.2, 4.06, 0.1], { paint: 'dark', top: [0.8, 0.8] });
    });
  }
  masts(k);
  look.tower?.(k);
}
/** The lit slit round the front and flanks of a tier, `n` panes a flank. */
function slit(k, y0, y1, z0, z1, w, n) {
  const line = blade(z0, z1, w).map(([x, z]) => [x * 1.03, (z - (z0 + z1) / 2) * 1.02 + (z0 + z1) / 2]), quads = [];
  const pane = (a, b, t0, t1) => { const p = (t) => a.map((v, i) => v + (b[i] - v) * t), [[ax, az], [bx, bz]] = [p(t0), p(t1)]; quads.push([[bx, y0, bz], [ax, y0, az], [ax, y1, az], [bx, y1, bz]]); };
  for (const j of [0, 1, 2, 8, 9]) pane(line[j], line[(j + 1) % 10], 0.08, 0.92);
  for (const j of [3, 7]) for (let i = 0; i < n; i++) { const a = (i + 0.15) / (n * 1.5); pane(...(j === 3 ? [line[3], line[4]] : [line[8], line[7]]), a, a + 0.5 / n); }
  const m = [0, (z0 + z1) / 2];
  faces(k, quads.map((q) => { const [a, b, , d] = q, nx = (b[2] - a[2]) * (d[1] - a[1]), nz = -(b[0] - a[0]) * (d[1] - a[1]), out = nx * (a[0] - m[0]) + nz * (a[2] - m[1]); return out < 0 ? q : [q[1], q[0], q[3], q[2]]; }), 'vein');
}

const SWEEP = { turn: [0, 0, 0] };
/** Its three masts, which alone show when it is down: a sensor that turns, the glass it sees by, and what it breathes through. */
function masts(k) {
  const [eye, glass, pipeOf] = DIVER.masts.map(units);
  // A blade of a mast from `z0` at its foot, raked back to stand under its head at z.
  const post = (x, z, z0, y0, y1, w, d, paint = 'dark') => solid(k, [[y0, 1, z0], [y1, 0.62, z]].map(([y, s, at]) => [[x, y, at - d * s], [x + w * s, y, at - d * 0.2 * s], [x + w * 0.6 * s, y, at + d * s], [x - w * 0.6 * s, y, at + d * s], [x - w * s, y, at - d * 0.2 * s]]), { paint, ends: [null, 'metal'] });
  post(eye[0], eye[2] - 0.12, eye[2] - 0.32, 3.95, 5.05, 0.13, 0.36, 'patch');
  post(eye[0], eye[2], eye[2] - 0.16, 4.9, 6.22, 0.07, 0.19);
  for (const [y, w, z] of [[5.35, 0.4, -0.1], [5.7, 0.28, -0.06]]) solid(k, [[[-w, y, eye[2] + z + 0.1], [0, y, eye[2] + z - 0.06], [w, y, eye[2] + z + 0.1], [0, y, eye[2] + z + 0.12]], [[-w, y + 0.05, eye[2] + z + 0.1], [0, y + 0.05, eye[2] + z - 0.06], [w, y + 0.05, eye[2] + z + 0.1], [0, y + 0.05, eye[2] + z + 0.12]]], { paint: 'metal', ends: ['metal', 'metal'] });
  joint(k, [eye[0], 6.2, eye[2]], (s) => { SWEEP.turn[1] = s.sweep; return SWEEP; }, () => {
    stack(k, [[6.18, ngon(8, 0.12)], [6.28, ngon(8, 0.16)]].map(([y, l]) => [y, l.map(([a, b]) => [a + eye[0], b + eye[2]])]), { paint: 'metal', ends: ['dark', 'dark'] });
    solid(k, [[[-0.52, 6.28, eye[2] - 0.1], [0.52, 6.28, eye[2] - 0.1], [0.46, 6.56, eye[2] - 0.02], [-0.46, 6.56, eye[2] - 0.02]], [[-0.34, 6.3, eye[2] + 0.14], [0.34, 6.3, eye[2] + 0.14], [0.3, 6.5, eye[2] + 0.14], [-0.3, 6.5, eye[2] + 0.14]]], { paint: 'patch', ends: ['accent', 'dark'] });
    block(k, [0.7, 0.05, 0.03], [0, 6.4, eye[2] - 0.09], { paint: 'vein' });
  });
  block(k, [0.05, 0.12, 0.05], [eye[0], 6.52, eye[2]], { paint: 'dark' });
  post(glass[0], glass[2], glass[2] - 0.22, 3.95, 5.6, 0.085, 0.2);
  pipe(k, [glass[0], 5.55, glass[2]], [glass[0], 5.8, glass[2]], 0.09, { n: 8, paint: 'metal' });
  block(k, [0.24, 0.24, 0.34], [glass[0], 5.76, glass[2]], { paint: 'dark', top: [0.8, 0.8] });
  block(k, [0.15, 0.1, 0.05], [glass[0], 5.83, glass[2] - 0.17], { paint: 'lamp' });
  post(pipeOf[0], pipeOf[2], pipeOf[2] + 0.02, 3.6, 5.35, 0.12, 0.25, 'patch');
  solid(k, [[[pipeOf[0] - 0.13, 5.3, pipeOf[2] - 0.2], [pipeOf[0] + 0.13, 5.3, pipeOf[2] - 0.2], [pipeOf[0] + 0.1, 5.62, pipeOf[2] - 0.12], [pipeOf[0] - 0.1, 5.62, pipeOf[2] - 0.12]], [[pipeOf[0] - 0.14, 5.3, pipeOf[2] + 0.34], [pipeOf[0] + 0.14, 5.3, pipeOf[2] + 0.34], [pipeOf[0] + 0.1, 5.7, pipeOf[2] + 0.3], [pipeOf[0] - 0.1, 5.7, pipeOf[2] + 0.3]]], { paint: 'accent', ends: ['dark', 'soot'] });
}

// ---------- the guns ----------

const TURN = { turn: [0, 0, 0] }, LAY = { turn: [0, 0, 0], slide: [0, 0, 0] };
/** How gun `g` of the plan stands round, and how it is lifted and run back `far`, by its dials. */
const round = (g) => ({ fittings }) => { TURN.turn[1] = g.rest + clamp(wrap(fittings[g.name].yaw - g.rest), -g.arc, g.arc); return TURN; };
const laid = (g, far) => ({ fittings }) => { const f = fittings[g.name]; LAY.turn[0] = clamp(f.pitch, -g.dip, g.lift); LAY.slide[2] = far * f.kick; return LAY; };

/** Gun house `g`: a ring in a coaming, and on it two cheeks and a spine like a skull's, its long guns lying in the slots between, a lamp over each. */
export function house(k, rig, g, look) {
  into(k, units(g.at), ONE, () => {
    stack(k, [[-0.42, ngon(12, 1.24)], [-0.16, ngon(12, 1.18)], [-0.08, ngon(12, 1.02)]], { paint: (b) => (b ? 'dark' : 'patch'), ends: [null, 'metal'] });
    rig.act(g.name, {}, () => joint(k, [0, 0, 0], round(g), () => {
      stack(k, [[-0.1, ngon(12, 0.96)], [0.06, ngon(12, 1.0)]], { paint: 'metal', ends: [null, 'dark'] });
      const q = (w0, w1, y0, y1, z) => [[-w0, y0, z], [w0, y0, z], [w1, y1, z], [-w1, y1, z]];
      const back = solid(k, [q(0.86, 0.6, 0.05, 0.72, -0.18), q(1.0, 0.7, 0.05, 0.94, 0.25), q(0.92, 0.62, 0.08, 0.9, 0.8), q(0.56, 0.42, 0.2, 0.7, 1.28)], { paint: (b) => (b === 2 ? 'patch' : 'body'), ends: ['soot', 'dark'] });
      plate(k, back.face(0, 2), [0.1, 0.9], [0.1, 0.94], { paint: 'accent', rise: 0.05 });
      plate(k, back.face(1, 2), [0.07, 0.93], [0.06, 0.94], { paint: 'body', rise: 0.07 });
      plate(k, back.face(2, 2), [0.12, 0.88], [0.1, 0.86], { paint: 'accent', rise: 0.05 });
      for (const j of [1, 3]) { plate(k, back.face(1, j), [0.08, 0.92], [0.12, 0.88], { paint: 'body', rise: 0.07 }); plate(k, back.face(2, j), [0.1, 0.9], [0.16, 0.84], { paint: 'patch', rise: 0.05 }); }
      for (const s of SIDES) { // its cheeks, out past the guns
        const c = (z, x0, x1, y0, y1, lean) => [[s * x0, y0, z], [s * x1, y0, z], [s * (x1 - lean), y1, z], [s * x0, y1 + 0.02, z]];
        const h = solid(k, [c(-1.42, 0.6, 0.72, 0.05, 0.2, 0.04), c(-0.95, 0.56, 0.98, 0.03, 0.5, 0.16), c(-0.1, 0.56, 1.02, 0.05, 0.8, 0.26)], { paint: 'body', ends: ['dark', null] });
        plate(k, h.face(1, 1), [0.1, 0.92], [0.1, 0.9], { paint: 'body', rise: 0.06 });
        plate(k, h.face(0, 1), [0.14, 0.94], [0.12, 0.88], { paint: 'accent', rise: 0.05 });
        plate(k, h.face(1, 2), [0.1, 0.9], [0.08, 0.92], { paint: 'patch', rise: 0.05 });
        block(k, [0.1, 0.09, 0.42], [s * 0.72, 0.62, -0.42], { paint: 'lamp', top: [0.7, 0.9] }); // the lamps that say it is about to fire
        block(k, [0.16, 0.24, 0.4], [s * 0.98, 0.34, 0.72], { paint: 'dark', top: [0.7, 0.8] });
      }
      solid(k, [q(0.05, 0.03, 0.05, 0.2, -1.5), q(0.11, 0.07, 0.03, 0.56, -0.9), q(0.12, 0.08, 0.05, 0.84, -0.1)], { paint: 'accent', ends: ['dark', null] }); // the spine
      stand(k, [0.44, 0.96, 0.5], [0, 0, 0], () => { block(k, [0.34, 0.2, 0.3], [0, 0, 0], { paint: 'dark', top: [0.8, 0.8] }); block(k, [0.2, 0.06, 0.03], [0, 0.07, -0.15], { paint: 'vein' }); });
      k.detail(() => { pipe(k, [-0.4, 0.92, 0.6], [-0.46, 1.62, 0.86], 0.02, { n: 3, paint: 'metal' }); for (const x of [-0.3, 0, 0.3]) block(k, [0.16, 0.05, 0.16], [x, 0.72, 1.08], { paint: 'dark' }); });
      joint(k, [0, 0, 0], laid(g, 0.62), () => {
        for (const s of SIDES) into(k, [s * 0.32, 0.36, 0], ONE, () => {
          loft(k, [[-1.05, oct(0, 0, 0.13, 8)], [-0.9, oct(0, 0, 0.21, 8)], [-0.2, oct(0, 0, 0.23, 8)], [0.1, oct(0, 0, 0.17, 8)]], { paint: 'dark', ends: ['dark', 'dark'] });
          pipe(k, [0, 0, -1.0], [0, 0, -2.0], 0.135, { r1: 0.12, n: 9, paint: 'metal' });
          loft(k, [[-1.95, oct(0, 0, 0.155, 8)], [-1.35, oct(0, 0, 0.165, 8)]], { paint: 'patch', ends: ['dark', 'dark'] });
          pipe(k, [0, 0, -1.9], [0, 0, -2.85], 0.1, { r1: 0.092, n: 9, paint: 'metal' });
          loft(k, [[-3.1, oct(0, 0, 0.13, 8)], [-2.72, oct(0, 0, 0.17, 8)], [-2.62, oct(0, 0, 0.11, 8)]], { paint: 'accent', ends: ['lamp', 'dark'] });
          for (const t of [-1.86, -1.7, -1.54]) block(k, [0.12, 0.05, 0.09], [0, 0.13, t], { paint: 'lamp' });
        });
      });
      look.house?.(k);
    }));
    rig.act(g.name, { when: 'gone' }, () => {
      wreckedRing(k, 1.05);
      for (const [s, a] of [[1, 0.5], [-1, 0.16]]) stand(k, [s * 0.3, 0.2, -0.2], [a - 0.42, s * -0.5, 0], () => { pipe(k, [0, 0, 0.2], [0, 0, -0.9], 0.2, { n: 8, paint: 'soot' }); pipe(k, [0, 0, -0.8], [0, 0, -1.7 - 0.5 * s], 0.13, { n: 7, paint: 'dark', cap: 'soot' }); }); // its guns, dropped
    });
  });
}

/** One of its small guns: two barrels between side plates on a pedestal, a drum either side. */
export const smallGun = (k, rig, g) => into(k, units(g.at), ONE, () => rig.act(g.name, {}, () => joint(k, [0, 0, 0], round(g), () => {
  stack(k, [[-0.05, ngon(8, 0.3)], [0.03, ngon(8, 0.26)]], { paint: 'dark', ends: [null, 'metal'] });
  for (const s of SIDES) solid(k, [[[s * 0.2, 0.0, -0.2], [s * 0.2, 0.0, 0.2], [s * 0.18, 0.36, 0.08], [s * 0.18, 0.36, -0.16]], [[s * 0.29, 0.0, -0.16], [s * 0.29, 0.0, 0.16], [s * 0.26, 0.32, 0.06], [s * 0.26, 0.32, -0.12]]], { paint: 'accent', ends: ['dark', 'accent'] });
  joint(k, [0, 0, 0], laid(g, 0.12), () => {
    block(k, [0.3, 0.2, 0.4], [0, 0.07, -0.02], { paint: 'body', top: [0.8, 0.8] });
    for (const s of SIDES) { pipe(k, [s * 0.09, 0.16, -0.1], [s * 0.09, 0.16, -0.84], 0.036, { n: 6, paint: 'metal' }); pipe(k, [s * 0.09, 0.16, -0.76], [s * 0.09, 0.16, -0.9], 0.052, { n: 6, paint: 'dark', cap: 'lamp' }); }
    block(k, [0.1, 0.05, 0.12], [0, 0.27, -0.1], { paint: 'lamp' });
  });
})));

// ---------- the vents ----------

const LID = { from: 1.02, to: 4.18, at: [0.44, 1.72], hinge: [0.9, 1.3], out: 0.86, up: 1.3, lean: 0.34 }; // each lid: its reach along the ship, its middle, where its arms stand, and how far they carry it
const eased = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
const SHELL = { slide: [0, 0, 0], turn: [0, 0, 0] }, ARM = { turn: [0, 0, 0], size: [1, 1, 1] };

/** Its vents, the heart of it: a furnace bed down a trough in the casing, ribbed with baffles, and over it two long lids that arms lift off and out. */
export function vents(k, rig, look) {
  const [y, z] = [1.2, (LID.from + LID.to) / 2], long = LID.to - LID.from;
  for (const s of SIDES) { // the trough's walls, louvred outside: they glow as it heats
    const w = solid(k, [[[s * 0.72, 0.95, LID.from - 0.1], [s * 1.16, 0.95, LID.from + 0.1], [s * 0.92, 1.44, LID.from + 0.12], [s * 0.76, 1.44, LID.from]], [[s * 0.72, 0.95, LID.to + 0.1], [s * 1.16, 0.95, LID.to - 0.1], [s * 0.92, 1.44, LID.to - 0.12], [s * 0.76, 1.44, LID.to]]], { paint: 'patch', ends: ['dark', 'dark'] });
    void w;
    rig.act('core', { when: 'whole' }, () => { for (let i = 0; i < 9; i++) beam(k, [[s * 1.12, 1.06, LID.from + 0.35 + i * 0.31], [s * 0.985, 1.36, LID.from + 0.35 + i * 0.31]], [[0.15, 0.05]], { paint: 'lamp', side: [0, 0, 1] }); });
  }
  for (const [e, at] of [[-1, LID.from - 0.02], [1, LID.to + 0.02]]) solid(k, [[[-0.95, 0.95, at + e * 0.34], [0.95, 0.95, at + e * 0.34], [0.95, 0.95, at - e * 0.1], [-0.95, 0.95, at - e * 0.1]], [[-0.7, 1.46, at + e * 0.12], [0.7, 1.46, at + e * 0.12], [0.7, 1.46, at - e * 0.06], [-0.7, 1.46, at - e * 0.06]]], { paint: 'body', ends: [null, 'dark'] });
  block(k, [1.5, 0.06, long], [0, y - 0.06, z], { paint: 'soot' });
  rig.act('core', {}, () => {
    block(k, [1.06, 0.1, long - 0.24], [0, y, z], { paint: 'fire', top: [0.8, 0.98] });
    for (let i = 0; i < 9; i++) { // baffles, bent like ribs, a bar of light under each
      const at = LID.from + 0.24 + i * 0.335;
      for (const s of SIDES) beam(k, [[s * 0.74, 1.3, at], [s * 0.42, 1.52, at + 0.02], [0, 1.44, at + 0.06]], [[0.13, 0.1], [0.12, 0.12]], { paint: 'metal', side: [0, 0, 1] });
      for (const s of SIDES) beam(k, [[s * 0.7, 1.28, at + 0.17], [s * 0.4, 1.42, at + 0.18], [0, 1.36, at + 0.2]], [[0.11, 0.06]], { paint: 'lamp', side: [0, 0, 1] });
    }
    beam(k, [[0, 1.47, LID.from + 0.1], [0, 1.47, LID.to - 0.1]], [[0.16, 0.14]], { paint: 'dark', side: [1, 0, 0] });
  });
  rig.act('core', { when: 'gone' }, () => {
    for (let i = 0; i < 9; i++) for (const s of SIDES) { const at = LID.from + 0.24 + i * 0.335, b = Math.sin(i * 3.1 + s); beam(k, [[s * 0.74, 1.26, at], [s * (0.6 + 0.2 * b), 1.5 + 0.18 * b, at + 0.1 * b], [s * (0.5 + 0.36 * b), 1.72 + 0.3 * b, at + 0.25 * b]], [[0.12, 0.09], [0.09, 0.05]], { paint: i % 2 ? 'dark' : 'soot', side: [0, 0, 1] }); }
  });
  for (const s of SIDES) lid(k, rig, s, look);
}
/** The lid on side `s`: a shell of armour, ribbed within, on three arms. */
function lid(k, rig, s, look) {
  const [x, y] = LID.at, [hx, hy] = LID.hinge, z = (LID.from + LID.to) / 2;
  const open = ({ fittings }) => eased(fittings.lids.open);
  const at = (f) => { const t = open(f); SHELL.slide[0] = s * LID.out * t; SHELL.slide[1] = LID.up * Math.sin(t * Math.PI / 2); SHELL.turn[2] = -s * LID.lean * t; return SHELL; };
  const arm = (f) => { const t = open(f), dx = x + LID.out * t - hx, dy = y + LID.up * Math.sin(t * Math.PI / 2) - hy; ARM.turn[2] = s * Math.atan2(dy, dx); ARM.size[0] = hypot2(dx, dy); return ARM; };
  rig.act('lids', {}, () => {
    joint(k, [s * x, y, z], at, () => {
      const ring = (g, t) => { const c = [[0.02, 2.0 - t], [0.5, 1.94 - t], [0.93, 1.5], [0.93, 1.4], [0.46, 1.8 - t], [0.02, 1.84 - t]].map(([a, b]) => [s * a, b, g]); return c; };
      const [a, b] = [LID.from, LID.to];
      const roof = (z0, z1, t0, t1, paint) => { solid(k, [[ring(z0, t0)[0], ring(z0, t0)[1], ring(z0, t0)[4], ring(z0, t0)[5]], [ring(z1, t1)[0], ring(z1, t1)[1], ring(z1, t1)[4], ring(z1, t1)[5]]], { paint, ends: ['dark', 'dark'] }); return solid(k, [[ring(z0, t0)[1], ring(z0, t0)[2], ring(z0, t0)[3], ring(z0, t0)[4]], [ring(z1, t1)[1], ring(z1, t1)[2], ring(z1, t1)[3], ring(z1, t1)[4]]], { paint, ends: ['dark', 'dark'] }); };
      roof(a, a + 0.36, 0.2, 0, 'body'); roof(a + 0.36, b - 0.36, 0, 0, 'body'); roof(b - 0.36, b, 0, 0.2, 'body');
      const n = 5, step = (b - a - 0.72) / n;
      for (let i = 0; i < n; i++) { // its armour, course on course
        const z0 = a + 0.36 + i * step + 0.04, z1 = z0 + step - 0.08, up = (q, d) => q.map(([p, r]) => [s * p, r + d]);
        const [o, m, e] = [[0.05, 2.0], [0.5, 1.94], [0.9, 1.53]], slab = (p, q, paint, r) => solid(k, [z0, z1].map((g) => [...up([p, q], 0), ...up([[q[0] - 0.03, q[1]], [p[0] + 0.03, p[1]]], r)].map(([u, v]) => [u, v, g])), { paint, ends: [paint, paint] });
        slab(o, m, i % 2 ? 'accent' : 'patch', 0.05);
        const [ax, ay] = m, [bx, by] = e; // the slope: set out square to it
        solid(k, [z0, z1].map((g) => [[ax, ay], [bx, by], [bx + 0.03, by + 0.07], [ax + 0.05, ay + 0.05]].map(([u, v]) => [s * u, v, g])), { paint: i % 2 ? 'body' : look.lids, ends: ['body', 'body'] });
        beam(k, [[s * 0.06, 1.83, z0 + 0.05], [s * 0.46, 1.79, z0 + 0.05], [s * 0.88, 1.41, z0 + 0.05]], [[0.06, 0.08]], { paint: 'metal', side: [0, 0, 1] }); // its ribs, within
      }
      rig.act('core', {}, () => { for (let i = 0; i < 4; i++) block(k, [0.3, 0.02, 0.1], [s * 0.26, 1.765, a + 0.72 + i * 0.6], { paint: 'lamp' }); });
      for (const g of [a + 0.5, z, b - 0.5]) block(k, [0.16, 0.14, 0.2], [s * x, y - 0.08, g], { paint: 'dark' }); // what its arms hold it by
    });
    for (const g of [LID.from + 0.5, z, LID.to - 0.5]) block(k, [0.16, 0.2, 0.26], [s * (hx + 0.02), hy - 0.12, g], { paint: 'dark' });
    joint(k, [s * hx, hy, z], arm, () => {
      for (const g of [LID.from + 0.5, z, LID.to - 0.5]) beam(k, [[s * hx, hy, g], [s * (hx + 1), hy, g]], [[0.13, 0.13]], { paint: 'dark', side: [0, 0, 1] }); // drawn one long, straight out
    });
  });
}

/** Missile door `i`: a coaming, a thick door on an outer hinge, a ring of light round the nose of what stands in it. */
export function door(k, rig, i) {
  const [x, y, z] = units(DIVER.tubes[i]), r = 0.27, s = x < 0 ? -1 : 1, name = `door-${i + 1}`, about = (rows) => rows.map(([h, l]) => [h, l.map(([a, b]) => [a + x, b + z])]);
  stack(k, about([[y - 0.18, ngon(8, r * 1.28)], [y - 0.02, ngon(8, r * 1.2)], [y - 0.02, ngon(8, r)], [y - 0.3, ngon(8, r)]]), { paint: (b) => (b === 2 ? 'soot' : 'dark'), ends: [null, 'soot'], bore: [2], turned: true });
  rig.act(name, { how: 'round', way: [0, 0.14, 0] }, () => stack(k, about([[y - 0.3, ngon(8, r * 0.62)], [y - 0.16, ngon(8, r * 0.56)], [y - 0.08, ngon(8, r * 0.16)]]), { paint: (b) => (b ? 'accent' : 'mark'), ends: [null, 'accent'] }));
  rig.act(name, {}, () => stack(k, about([[y - 0.12, ngon(8, r * 0.98)], [y - 0.09, ngon(8, r * 0.98)], [y - 0.09, ngon(8, r * 0.76)], [y - 0.12, ngon(8, r * 0.76)]]), { paint: 'lamp', ends: [null, null], bore: [2], turned: true }));
  rig.act(name, { how: 'turn', hinge: [x + s * r * 1.12, y + 0.02, z], axis: [0, 0, -s], turn: 1.9 }, () => {
    stack(k, about([[y - 0.01, ngon(8, r * 1.1)], [y + 0.07, ngon(8, r * 1.1)], [y + 0.12, ngon(8, r * 0.8)]]), { paint: (b) => (b ? 'accent' : 'patch'), ends: ['dark', 'patch'] });
    block(k, [0.16, 0.09, 0.3], [x + s * r * 1.1, y - 0.01, z], { paint: 'metal' });
  });
}
