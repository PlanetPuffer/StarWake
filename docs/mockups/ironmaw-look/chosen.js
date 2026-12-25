// The Ironmaw the owner chose: a broad, low breaker's dock whose bow splits left and right (`s.act`, 0 shut to 1 open),
// and whose two saws are the blades it throws. Each rides the end of a swing arm (`s.arm`, [right, left], 0 in its dock
// to 1 swung out to throw): the arm carries it clear of its hood, its three jaws let go of the hub, and the arm is left
// plainly empty until the disc comes home. A unit is 10 of the world's, forward -z.
import { BOTH, bridge, cell, disc, drive, engine, frame, gear, hullOf, innards, lamp, loft, louvres, panel, plating, railgun, shear, skin, socket, TAU, throat, vent } from './parts.js';

export const SAW = { radius: 3.2, swing: 0.5, toe: 0.47 };
/** A saw's hub in its dock, and the pin its arm swings about (`s` 1 the right's, -1 the left's). */
export const hub = (s) => [s * 6.95, -0.1, 0.6];
/** Docked, a saw toes its face forward, so it shows from ahead as well as from the side. */
const toed = (s) => {
  const c = Math.cos(SAW.toe), n = s * Math.sin(SAW.toe), [hx, , hz] = hub(s);
  return ([x, y, z]) => [hx + (x - hx) * c + (z - hz) * n, y, hz - (x - hx) * n + (z - hz) * c];
};
export const pivot = (s) => [s * 6.0, -0.1, 5.0];

/** The blade: the toothed disc, and on each face the flange the arm's jaws close on. */
export const sawBlade = (k, c) => disc(k, c, [1, 0, 0], SAW.radius, { thick: 0.34, plate: 'dark', ring: 'metal' });

/** One saw's arm, in its dock: a beam from its pin to a spindle head, three jaws `grip`ping the hub (1) or open (0). */
export function sawArm(k, s, grip = 1) {
  const [px, py, pz] = pivot(s), [hx, hy, hz] = hub(s), head = hx - s * 0.62, turn = toed(s), [tx, , tz] = turn([head, hy, hz]);
  k.rod([px, py - 1.35, pz], [px, py + 1.35, pz], 0.34, { seg: 10, paint: 'metal' });
  k.rod([px, py - 0.75, pz], [px, py + 0.75, pz], 0.62, { seg: 12, paint: 'dark' });
  const A = loft(k, [[tz, box(tx, hy, 0.44, 0.8)], [hz + 1.4, box((tx + px - s * 0.12) / 2, hy, 0.4, 0.62)], [pz, box(px - s * 0.12, py, 0.42, 0.66)]], { paint: () => 'body' });
  for (const j of [2, 6]) panel(k, A, j, [hz + 1.4, pz - 0.7], [0.18, 0.82], { rise: 0.08, paint: 'accent' });
  k.turned(turn, () => {
  k.rod([head - s * 0.3, hy, hz], [head + s * 0.3, hy, hz], 1.0, { seg: 16, paint: 'dark' });
  k.rod([head + s * 0.28, hy, hz], [head + s * 0.36, hy, hz], 0.84, { seg: 16, paint: 'metal' });
  // The spindle the disc's bore sits on, and the three jaws round it.
  k.rod([head + s * 0.3, hy, hz], [hx, hy, hz], 0.3, { r1: 0.16, seg: 10, paint: 'metal' });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + Math.PI / 2, out = 0.8 + (1 - grip) * 0.95, at = (r, x) => [x, hy + Math.sin(a) * r, hz + Math.cos(a) * r];
    k.rod(at(0.6, head + s * 0.3), at(out, head + s * 0.66), 0.17, { seg: 6, paint: 'metal' });
    k.rod(at(out, head + s * 0.66), at(out - 0.4, head + s * 1.0), 0.17, { r1: 0.1, seg: 6, paint: 'accent' });
  }
  for (const y of [-0.55, 0.55]) lamp(k, [0.06, 0.14, 0.14], [head + s * 0.38, hy + y, hz]);
  });
}
const box = (x, y, w, h) => [[x - w / 2, y - h], [x + w / 2, y - h], [x + w / 2, y - h * 0.4], [x + w / 2, y + h * 0.4], [x + w / 2, y + h], [x - w / 2, y + h], [x - w / 2, y + h * 0.4], [x - w / 2, y - h * 0.4]];

/** `saws`, `arms`: false leaves them off, for a film that flies and swings them itself. */
export function version2(k, { saws = true, arms = true } = {}) {
  const SHARE = [0.64, 0.66, 0.66, 0.72], G = 0.07;
  const H = hullOf(k, [[-3.6, 5.0, 1.7, 1.8], [1, 5.0, 1.8, 1.9], [9, 5.0, 1.8, 1.9], [12.8, 4.7, 1.5, 1.6]], SHARE, { paint: () => 'patch', ends: ['soot', 'dark'] });
  skin(k, H, [[-3.5, 2.6], [2.75, 7.8], [7.95, 12.7]], { salt: 5, faces: [0, 1, 3, 4], across: [3, 1, 1, 1, 3], long: 2.3 });
  for (const j of BOTH[2]) panel(k, H, j, [-3.5, 4.4], [0.04, 0.96], { rise: 0.03, paint: 'dark' }); // the saw's niche
  for (const j of BOTH[1]) panel(k, H, j, [6.2, 11.4], [0.62, 0.84], { rise: 0.12, paint: 'accent' });
  throat(k, [0, 0, -3.6], 3.2, 1.15, { ring: 'slot' });

  // The two blades of the bow: each a long wedge of armour with the dock's wall inside it.
  for (const s of [1, -1]) {
    k.move([s * 4.3, 0, -3.6], (st) => ({ turn: [0, -s * 0.2 * st.act, 0], slide: [s * 1.5 * st.act, 0, 0] }), () => {
      const blade = (o, t, b) => [[G, t], [0.62 * o, t], [o, 0.6 * t], [o, -0.62 * b], [0.72 * o, -b], [G, -b]].map(([x, y]) => [s * x, y]);
      const B = loft(k, [[-13, blade(0.5, 0.6, 0.65)], [-10.8, blade(2.5, 1.2, 1.3)], [-7.6, blade(4.1, 1.55, 1.65)], [-3.7, blade(5.0, 1.7, 1.8)]], { paint: (j) => (j === 5 || j === 2 ? 'soot' : 'patch') });
      for (const [j, a] of [[0, 2], [1, 1], [3, 1], [4, 2]]) plating(k, B, j, [-12, -3.8], { across: a, salt: j + 60 + (s > 0 ? 0 : 1), long: 2.6 });
      // Its flank: two strakes of thick plate over a deep dark trench, strutted across.
      for (const [z0, z1] of [[-11.9, -9.3], [-9.15, -6.5], [-6.35, -3.8]]) for (const [u0, u1] of [[0.02, 0.3], [0.72, 0.98]]) panel(k, B, 2, [z0, z1], [u0, u1], { rise: 0.24, paint: 'patch' });
      for (const z of [-10.6, -8.2, -6.6, -5.0]) panel(k, B, 2, [z, z + 0.24], [0.3, 0.72], { rise: 0.15, paint: 'metal' });
      panel(k, B, 1, [-9.4, -4.4], [0.3, 0.7], { rise: 0.14, paint: 'accent' });
      panel(k, B, 0, [-10, -5.2], [0.54, 0.66], { rise: 0.15, paint: 'soot' });
      for (const y of [0.95, -1.05]) shear(k, [s * -0.12, y * 0.6, -12.7], [s * -0.12, y, -3.9], [0.3, 0.3], 2);
      innards(k, (u, z) => { const k2 = Math.min(1, 0.5 + (z + 13) / 11); return [s * G, (u - 0.5) * 2.6 * k2, z]; }, [-s, 0, 0], [-11.4, -3.8], { n: 3 });
    }, { far: true });
  }

  for (const [side, s] of [1, -1].entries()) {
    // The hood the docked saw spins under, and the guard beneath it.
    const hood = (z, top, x1) => [z, [[4.1, 1.45], [x1, 1.45], [x1, 1.45 + (top - 1.45) * 0.6], [x1 - 0.6, top], [4.1, top]].map(([x, y]) => [s * x, y])];
    const h = loft(k, [hood(-2.5, 1.9, 5.7), hood(-1, 2.55, 6.9), hood(2, 2.55, 8.1), hood(3.6, 2.0, 7.7)], { paint: (j) => (j === 0 ? 'soot' : 'patch') });
    for (const [a, b] of [[-0.9, 0.5], [0.65, 1.9]]) { panel(k, h, 1, [a, b], [0.08, 0.92], { rise: 0.09 }); panel(k, h, 2, [a, b], [0.1, 0.9], { rise: 0.09, paint: 'body' }); }
    panel(k, h, 3, [-0.8, 1.8], [0.15, 0.85], { rise: 0.08, paint: 'body' });
    const guard = (z, low, x1) => [z, [[4.1, low], [x1 - 0.5, low], [x1, low * 0.82], [x1, -1.75], [4.1, -1.75]].map(([x, y]) => [s * x, y])];
    loft(k, [guard(1.6, -2.2, 6.6), guard(2.6, -2.8, 7.7), guard(3.8, -2.6, 7.7), guard(4.6, -2.2, 6.4)], { paint: (j) => (j === 4 ? 'soot' : 'body') });

    // The flank aft of the saw: a belt of thick armour with deep bays in it, and in the bays the gears and sockets.
    const belt = (z0, z1, y0, y1, paint, out = 5.78, end = out) => loft(k, [[z0, rect(s, out, y0, y1)], [z1, rect(s, end, y0, y1)]], { paint: () => paint, ends: [paint, paint] });
    for (const [y0, y1] of [[1.08, 1.5], [-1.5, -1.08]]) { belt(5.7, 12.5, y0, y1, 'body'); belt(12.5, 13.5, y0, y1, 'patch', 5.78, 5.05); }
    for (const [z0, z1] of [[5.9, 8.6], [9.4, 10.9]]) k.box([0.08, 0.2, z1 - z0], [s * 5.8, 1.29, (z0 + z1) / 2], { paint: 'accent', both: false, cut: 0 });
    for (const [z0, z1] of [[5.7, 5.98], [8.02, 8.28], [10.32, 10.58], [12.4, 12.6]]) belt(z0, z1, -1.08, 1.08, 'body');
    for (const z of [7.0, 9.3, 11.5]) k.box([0.06, 2.16, 2.04], [s * 5.02, 0, z], { paint: 'soot', both: false, cut: 0 });
    gear(k, [s * 4.98, 0, 7.0], [s, 0, 0], 0.62);
    if (s > 0) { gear(k, [4.98, 0, 9.3], [1, 0, 0], 0.62); socket(k, [4.98, 0, 11.45], [1, 0, 0], 0.66); }
    else { socket(k, [-4.98, 0, 9.3], [-1, 0, 0], 0.66); for (let i = 0; i < 5; i++) k.box([0.5, 0.18, 1.7], [-5.2, -0.72 + i * 0.36, 11.45], { paint: i % 2 ? 'metal' : 'dark', both: false, cut: 0.03 }); }
    drive(k, [s * 5.5, 0, 6.5], [s * 5.55, 0, 5.3], 0.22); // the gear turns the arm's pin and the shaft in it
    for (const y of [1.22, -1.22]) { k.box([1.3, 0.4, 1.1], [s * 5.55, y, 5.0], { paint: 'dark', both: false, cut: 0.1 }); k.rod([s * 5.8, y - 0.26, 5.0], [s * 5.8, y + 0.26, 5.0], 0.26, { seg: 8, paint: 'metal' }); }

    if (arms) k.move(pivot(s), (st) => ({ turn: [0, -s * SAW.swing * (st.arm?.[side] ?? 0), 0] }), () => sawArm(k, s, 1), { far: true });
    if (saws) k.turned(toed(s), () => sawBlade(k, hub(s)));
  }

  // The deck: the shock machine aft in its own well, the gun on its barbette, the cells in coamed rows, the island.
  const well = frame([0, 1.78, 10.4], [0, 1, 0]);
  for (const [a, b, w, l] of [[1.35, 0, 0.4, 3.1], [-1.35, 0, 0.4, 3.1], [0, 1.35, 2.3, 0.4], [0, -1.35, 2.3, 0.4]]) k.box([w, 0.75, l], well.to(a, 0, 0.3).map((v, i) => (i === 2 ? v + b : v)), { paint: 'body', both: false, cut: 0.14 });
  socket(k, [0, 1.78, 10.4], [0, 1, 0], 0.75);
  k.hull([[-3.2, 0.9, 0.35, 0.2, 0, 1.75], [-2.2, 1.7, 0.75, 0.2, 0, 1.75], [0.6, 1.7, 0.75, 0.2, 0, 1.75], [1.4, 1.0, 0.35, 0.2, 0, 1.75]], { section: 'belt', paint: 'body' });
  railgun(k, [0, 2.45, -0.8], { long: 9 });
  for (const z of [2.7, 4.6, 6.5]) for (const x of [1.3, -1.3]) cell(k, [x, 1.82, z]);
  k.fin([[0, -1.9], [1.9, -0.6], [1.9, 1.5], [0, 2.1]], 0.9, [3.0, 1.5, 8.2], 0, { paint: 'patch', both: false });
  bridge(k, [3.0, 3.3, 8.3], { s: 1.0 });
  for (let i = 0; i < 6; i++) k.box([1.7, 0.16, 0.2], [-2.8, 1.82, 7.3 + i * 0.46], { paint: 'dark', both: false, cut: 0.03 });
  for (const s of [1, -1]) for (const x of [1.0, 2.85]) engine(k, [s * x, -0.1, 13.2], 0.8);
  for (const z of [0.5, 4.5]) vent(k, [z < 2 ? 1.6 : -1.6, -1.98, z], { w: 1.8, l: 2.2 });
}
const rect = (s, out, y0, y1) => [[4.9, y0], [out - 0.14, y0], [out, y0 + 0.14], [out, y1 - 0.14], [out - 0.14, y1], [4.9, y1]].map(([x, y]) => [s * x, y]);
