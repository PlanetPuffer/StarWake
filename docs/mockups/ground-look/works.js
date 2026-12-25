// What stands and drives round the guns, redrawn: the convoy's truck and rail car (in the units of today's own plans),
// and a site's structures (in the world's units, inside the spheres they are hit by: src/gen/sites.js structureSpheres),
// each along x as render/sites.js lays it.
import { TAU, block, door, faces, hatch, lamp, loft, ngon, pipe, plate, rect, round, run, rungs, solid, stack, stand } from './parts.js';

// ---------- the convoy ----------

/** A wheel at (x, y, z), its hub out to side `s`. */
function wheel(k, s, x, y, z, r, w, n = 10) {
  const at = (q, X) => ngon(n, q).map(([a, b]) => [X, y + a, z + b]);
  solid(k, [at(r * 0.94, s * (x - w)), at(r, s * (x - w * 0.8)), at(r, s * (x - w * 0.15)), at(r * 0.8, s * x)], { paint: 'dark', ends: [null, 'dark'] });
  solid(k, [at(r * 0.52, s * (x - 0.02)), at(r * 0.34, s * (x + w * 0.22))], { paint: 'metal', ends: [null, 'patch'] });
}
function truckBody(k, tanker) {
  // The cab: a wedge of armour with a slit for a windscreen, its bumper, lamps and mirrors.
  const cab = loft(k, [[-4.25, rect(2.5, 0.9, 0.2).map(([x, y]) => [x, y + 1.3])], [-3.7, rect(2.9, 1.5, 0.3).map(([x, y]) => [x, y + 1.65])], [-2.95, rect(2.86, 2.3, 0.36).map(([x, y]) => [x, y + 2.05])], [-1.8, rect(2.86, 2.3, 0.36).map(([x, y]) => [x, y + 2.05])]], { ends: ['dark', 'dark'] });
  const top = cab.face(1, 4); // the slope over the bonnet up to the roof
  faces(k, [[[-1.02, 2.5, -3.62], [1.02, 2.5, -3.62], [0.94, 2.92, -3.26], [-0.94, 2.92, -3.26]].map(([x, y, z]) => [x, y, z])], 'glass');
  loft(k, [[-3.72, rect(2.3, 0.1).map(([x, y]) => [x, y + 2.42])], [-3.3, rect(2.3, 0.1).map(([x, y]) => [x, y + 2.42])]], { paint: 'dark', ends: ['dark', null] });
  loft(k, [[-3.5, rect(2.3, 0.12).map(([x, y]) => [x, y + 3.0])], [-2.9, rect(2.3, 0.12).map(([x, y]) => [x, y + 3.18])]], { paint: 'dark', ends: ['dark', null] }); // the visor over it
  plate(k, top, [0.1, 0.9], [0.05, 0.4], { paint: 'dark', rise: 0.03 });
  for (const j of [2, 6]) { plate(k, cab.face(2, j), [0.3, 0.92], [0.12, 0.88], { paint: 'accent', rise: 0.05 }); plate(k, cab.face(0, j), [0.1, 0.9], [0.1, 0.9], { paint: 'patch', rise: 0.04 }); }
  hatch(k, [0.6, 3.18, -2.3], 0.34);
  block(k, [2.9, 0.42, 0.36], [0, 0.66, -4.32], { paint: 'dark', top: [0.96, 0.6] });
  for (const s of [1, -1]) {
    lamp(k, [0.34, 0.2, 0.08], [s * 0.92, 1.36, -4.27]);
    lamp(k, [0.06, 0.26, 0.6], [s * 1.44, 2.35, -2.45], 'glass');
    lamp(k, [0.22, 0.14, 0.06], [s * 1.2, 1.0, 4.18], 'accent');
    block(k, [0.1, 0.4, 0.2], [s * 1.62, 2.1, -3.35], { paint: 'dark' });
  }
  // The chassis: two rails, axles, wheels under their guards, and between them the boxes and the fuel.
  for (const s of [1, -1]) {
    block(k, [0.3, 0.4, 7.6], [s * 0.6, 0.8, 0.35], { paint: 'dark' });
    for (const z of [-2.85, 1.35, 3.05]) wheel(k, s, 1.5, 0.78, z, 0.78, 0.55);
    block(k, [0.7, 0.62, 1.5], [s * 1.08, 0.6, -0.75], { paint: 'patch', cut: 0.1, top: [0.9, 0.96] });
    solid(k, [[1.48, 0.35], [1.72, 0.75], [1.72, 3.65], [1.48, 4.1]].map(([y, z]) => [[s * 0.9, y, z], [s * 1.54, y, z], [s * 1.54, y + 0.09, z], [s * 0.9, y + 0.09, z]]), { paint: 'dark', ends: ['dark', 'dark'] });
  }
  block(k, [2.1, 0.16, 5.9], [0, 1.22, 1.2], { paint: 'dark' });
  if (tanker) {
    // A pressure tank, eight-sided, in three saddles, a walk and its hatches along the top, valves behind.
    const o = (r, c = 0) => ngon(8, r).map(([x, y]) => [x * 1.02, y + 2.52 + c]);
    const t = loft(k, [[-1.35, o(0.78)], [-0.9, o(1.3)], [3.55, o(1.3)], [4.0, o(0.78)]], { ends: ['dark', 'dark'] });
    for (const z of [-0.72, 1.3, 3.2]) loft(k, [[z, o(1.38)], [z + 0.24, o(1.38)]], { paint: 'dark', ends: ['dark', 'dark'] });
    block(k, [0.8, 0.12, 4.3], [0, 3.72, 1.35], { paint: 'metal' });
    for (const z of [0.3, 2.5]) hatch(k, [0, 3.82, z], 0.3);
    run(k, [[1.0, 1.55, 3.9], [1.0, 2.0, 4.1], [0.3, 2.3, 4.05]], 0.1, { paint: 'metal' });
  } else {
    // An armoured box: its sides leaning in, ribbed, a door and a step behind, lashed crates showing over a cut-down wall.
    const b = loft(k, [[-1.4, [[-1.5, 1.38], [1.5, 1.38], [1.56, 1.9], [1.36, 2.82], [-1.36, 2.82], [-1.56, 1.9]]], [4.05, [[-1.5, 1.38], [1.5, 1.38], [1.56, 1.9], [1.36, 2.82], [-1.36, 2.82], [-1.56, 1.9]]]], { ends: ['dark', 'body'] });
    for (const j of [2, 4]) for (const [v0, v1, p] of [[0.03, 0.31, 'body'], [0.35, 0.63, 'accent'], [0.67, 0.97, 'body']]) plate(k, b.face(0, j), [0.12, 0.88], [v0, v1], { paint: p, rise: 0.06 });
    for (const [v0, v1] of [[0.03, 0.31], [0.35, 0.63], [0.67, 0.97]]) plate(k, b.face(0, 3), [0.08, 0.92], [v0, v1], { paint: v0 > 0.3 && v0 < 0.6 ? 'patch' : 'dark', rise: 0.05 });
    door(k, [0, 1.46, 4.06], 1.1, Math.PI);
  }
}
/** A rail car of `L` along: bogies, couplers and the frame both kinds share. */
function railFrame(k) {
  for (const z of [-3.3, 3.3]) {
    for (const s of [1, -1]) {
      solid(k, [[-1.25, 0.66, 0.2], [-0.5, 0.5, 0.42], [0.5, 0.5, 0.42], [1.25, 0.66, 0.2]].map(([d, y, h]) => [[s * 1.16, y, z + d], [s * 1.36, y, z + d], [s * 1.36, y + h, z + d], [s * 1.16, y + h, z + d]]), { paint: 'metal', ends: ['dark', 'dark'] });
      for (const d of [-0.78, 0.78]) wheel(k, s, 1.18, 0.62, z + d, 0.62, 0.34, 9);
    }
    block(k, [2.0, 0.4, 1.0], [0, 0.62, z], { paint: 'dark' });
  }
  block(k, [2.5, 0.34, 9.9], [0, 1.02, 0], { paint: 'dark' });
  for (const s of [1, -1]) { const f = solid(k, [[0.62, 1.7], [1.36, 2.15]].map(([y, l]) => [[s * 1.3, y, -l], [s * 1.46, y, -l], [s * 1.46, y, l], [s * 1.3, y, l]]), { paint: 'body', ends: ['dark', 'dark'] }); plate(k, f.face(0, 1), [0.08, 0.92], [0.12, 0.88], { paint: 'patch', rise: 0.04 }); } // armour over its brakes and tanks
  for (const s of [1, -1]) { block(k, [0.5, 0.36, 0.7], [0, 0.86, s * 5.2], { paint: 'metal' }); for (const x of [-0.95, 0.95]) pipe(k, [x, 1.15, s * 4.9], [x, 1.15, s * 5.3], 0.14, { n: 6, paint: 'metal', ends: [false, true] }); block(k, [0.6, 0.4, 1.4], [s * 0.95, 0.66, 0], { paint: 'patch' }); }
}
function railBody(k, tank) {
  railFrame(k);
  if (tank) {
    const o = (r) => ngon(8, r).map(([x, y]) => [x, y + 2.52]);
    const t = loft(k, [[-4.85, o(0.8)], [-4.3, o(1.42)], [4.3, o(1.42)], [4.85, o(0.8)]], { ends: ['dark', 'dark'] });
    for (const z of [-3.9, 3.66]) loft(k, [[z, o(1.5)], [z + 0.24, o(1.5)]], { paint: 'dark', ends: ['dark', 'dark'] });
    for (const s of [1, -1]) { const a = loft(k, [[-2.9, [[s * 1.3, 1.16], [s * 1.62, 1.16], [s * 1.62, 2.5], [s * 1.3, 2.9]]], [2.9, [[s * 1.3, 1.16], [s * 1.62, 1.16], [s * 1.62, 2.5], [s * 1.3, 2.9]]]], { paint: 'dark', ends: ['dark', 'dark'] }); for (let i = 0; i < 3; i++) plate(k, a.face(0, 1), [0.1, 0.9], [0.02 + i / 3, 0.31 + i / 3], { paint: i === 1 ? 'accent' : 'body', rise: 0.05 }); } // skirts bolted along its belly
    for (const j of [1, 5]) plate(k, t.face(1, j), [0.14, 0.86], [0.36, 0.62], { paint: 'accent', rise: 0.05 });
    block(k, [1.0, 0.16, 8.2], [0, 3.9, 0], { paint: 'metal' });
    for (const z of [-2.4, 2.4]) hatch(k, [0, 4.04, z], 0.36);
    lamp(k, [0.3, 0.14, 0.06], [0, 1.66, -4.95]);
    return;
  }
  // An armoured car: a belt, sides leaning in to a flat roof, shutters over its firing slits, a raised deck house.
  const o = [[-1.42, 1.3], [1.42, 1.3], [1.52, 2.1], [1.22, 3.62], [-1.22, 3.62], [-1.52, 2.1]], nose = [[-1.2, 1.36], [1.2, 1.36], [1.26, 2.1], [0.98, 3.3], [-0.98, 3.3], [-1.26, 2.1]];
  const b = loft(k, [[-5.0, nose], [-4.4, o], [4.4, o], [5.0, nose]], { ends: ['dark', 'dark'] });
  for (const j of [2, 4]) for (let i = 0; i < 4; i++) plate(k, b.face(1, j), [0.08, 0.92], [0.012 + i * 0.25, 0.238 + i * 0.25], { paint: i === 1 ? 'accent' : i === 3 ? 'patch' : 'body', rise: 0.07 });
  for (const j of [1, 5]) plate(k, b.face(1, j), [0.1, 0.9], [0.01, 0.99], { paint: 'dark', rise: 0.06 });
  for (const s of [1, -1]) for (const z of [-3.2, 1.2, 3.4]) stand(k, [s * 1.42, 2.72, z], [0, 0, s * 0.19], () => { block(k, [0.12, 0.34, 0.86], [0, 0, 0], { paint: 'dark' }); block(k, [0.14, 0.1, 0.62], [s * 0.01, 0.1, 0], { paint: z === 1.2 ? 'lamp' : 'soot' }); });
  stack(k, [[3.6, rect(1.5, 6.6, 0.24)], [3.94, rect(1.24, 6.2, 0.24)]], { paint: 'body', ends: [null, 'dark'] });
  for (const z of [-2.2, 0, 2.2]) block(k, [1.0, 0.1, 1.3], [0, 3.94, z], { paint: z ? 'patch' : 'metal' });
  door(k, [0, 1.5, -5.0], 1.5, 0, { lit: true });
  rungs(k, [0.85, 1.4, 4.98], 7, 0.32, 0.4, Math.PI);
}

export const CARS = {
  truck: { name: 'Truck', role: 'truck', design: 'hauler', foot: 1.2, pieces: { base: { draw: (k) => truckBody(k, false) } } },
  tanker: { name: 'Tanker', role: 'truck', design: 'tanker', foot: 1.2, pieces: { base: { draw: (k) => truckBody(k, true) } } },
  railcar: { name: 'Rail car', role: 'railcar', design: 'box car', foot: 1, pieces: { base: { draw: (k) => railBody(k, false) } } },
  railtank: { name: 'Rail tank', role: 'railcar', design: 'tank car', foot: 1, pieces: { base: { draw: (k) => railBody(k, true) } } },
};

// ---------- a site's structures, in the world's units ----------

/** Fuel: three squat armoured drums in one cradle, under a common deck with a hatch over each. */
function tank(k) {
  stack(k, [[-2, ngon(9, 4.8)], [0.5, ngon(9, 4.7)], [0.7, ngon(9, 4.5)]], { paint: 'flesh', ends: [null, 'flesh'] });
  round(k, 3, (i) => {
    const o = (r) => ngon(8, r).map(([x, z]) => [x, z - 2.35]);
    stack(k, [[0.6, o(1.6)], [1.1, o(2.05)], [3.1, o(2.05)]], { paint: 'accent', ends: [null, null] });
    stack(k, [[3.1, o(2.05)], [3.9, o(2.05)]], { paint: 'patch', ends: [null, null] });
    stack(k, [[3.9, o(2.05)], [6.0, o(2.05)], [6.7, o(1.6)]], { paint: 'accent', ends: [null, 'dark'] });
    hatch(k, [0, 6.68, -2.7], 0.75);
  }, 0);
  // The cradle that holds them: three posts and two bands.
  round(k, 3, () => { const p = solid(k, [[0.4, 4.5, 0.6], [6.2, 3.9, 0.4]].map(([y, r, w]) => [[-w, y, -r], [w, y, -r], [w * 0.6, y, -r + 1.6], [-w * 0.6, y, -r + 1.6]]), { paint: 'dark', ends: [null, 'metal'] }); plate(k, p.face(0, 0), [0.15, 0.85], [0.1, 0.9], { paint: 'patch', rise: 0.12 }); }, 0.5);
  stack(k, [[5.6, ngon(9, 0.9)], [6.6, ngon(9, 1.9)], [7.0, ngon(9, 1.9)]], { paint: (b) => (b ? 'metal' : 'dark'), ends: [null, 'dark'] });
  block(k, [1.1, 0.9, 1.5], [0, 7.0, 0], { paint: 'patch', top: [0.8, 0.8] }); // the pump on the deck
  stand(k, [0, 0, 0], [0, Math.PI / 3, 0], () => run(k, [[0.0, 7.2, -0.6], [0, 7.2, -4.4], [0, 0.6, -4.95]], 0.24, { paint: 'metal' })); // and the pipe it fills from
}
/** A silo: an eight-sided armoured tower on a skirt, its ribs standing off it, a lift tower up one side, a gallery round its waist and a head house. */
function silo(k) {
  stack(k, [[-3, ngon(8, 10.4)], [1.2, ngon(8, 10.1)], [1.8, ngon(8, 9.2)]], { paint: 'flesh', ends: [null, 'flesh'] });
  const t = stack(k, [[1.6, ngon(8, 8.7)], [7, ngon(8, 8.3)], [16.5, ngon(8, 7.7)], [21.5, ngon(8, 7.4)], [24.6, ngon(8, 5.2)]], { paint: (b) => ['body', 'body', 'patch', 'body'][b], ends: [null, 'dark'] });
  for (let j = 0; j < 8; j++) { if (j % 2 === 0) { plate(k, t.face(1, j), [0.2, 0.8], [0.04, 0.46], { paint: 'body', rise: 0.25 }); plate(k, t.face(1, j), [0.2, 0.8], [0.54, 0.96], { paint: 'patch', rise: 0.25 }); } else plate(k, t.face(2, j), [0.18, 0.82], [0.1, 0.9], { paint: 'accent', rise: 0.2 }); }
  round(k, 8, () => solid(k, [[0.6, 10.0, 0.75, 1.4], [8, 9.35, 0.6, 1.0], [21.8, 8.35, 0.5, 0.8], [24.4, 5.9, 0.35, 0.5]].map(([y, r, w, d]) => [[-w, y, -r], [w, y, -r], [w, y, -r + d], [-w, y, -r + d]]), { paint: 'dark', ends: [null, 'dark'] }), 0.5);
  // The gallery, the head house with a lit slit, and the lift tower that serves both, its bridge across the shoulder.
  stack(k, [[13.6, ngon(8, 9.3)], [14.1, ngon(8, 9.7)], [15.1, ngon(8, 9.7)]], { paint: (b) => (b ? 'metal' : 'dark'), ends: [null, 'dark'] });
  const h = stack(k, [[24.4, rect(7.4, 6.4, 1.2)], [27.2, rect(6.8, 5.8, 1.1)], [28.2, rect(5.0, 4.0, 0.9)]], { paint: (b) => (b ? 'patch' : 'body'), ends: [null, 'dark'] });
  for (const j of [0, 4]) plate(k, h.face(0, j), [0.1, 0.9], [0.3, 0.75], { paint: 'dark', rise: 0.1 });
  lamp(k, [2.6, 0.5, 0.3], [0, 25.6, -3.3]);
  stand(k, [0, 0, 0], [0, -Math.PI / 2, 0], () => {
    const l = stack(k, [[-2, rect(4.2, 3.4, 0.5, 0, -8.9)], [26.2, rect(3.8, 3.0, 0.45, 0, -8.6)], [28.6, rect(3.0, 2.2, 0.4, 0, -8.4)]], { paint: (b) => (b ? 'dark' : 'body'), ends: [null, 'dark'] });
    plate(k, l.face(0, 0), [0.12, 0.88], [0.12, 0.5], { paint: 'dark', rise: 0.12 }); plate(k, l.face(0, 0), [0.12, 0.88], [0.6, 0.94], { paint: 'accent', rise: 0.14 });
    block(k, [2.6, 2.6, 5.6], [0, 23.8, -5.0], { paint: 'dark' });
  });
  // Its loading dock at the foot with a man's door beside it, a stair of rungs, and the pipe that fills it.
  block(k, [5.2, 4.6, 2.2], [0, 1.0, -8.9], { paint: 'body', top: [0.92, 0.7], cut: 0.4 });
  block(k, [3.4, 3.0, 0.3], [0, 1.2, -10.0], { paint: 'soot' });
  stand(k, [0, 0, 0], [0, -Math.PI / 4, 0], () => { door(k, [0, 1.8, -8.15], 2.2, 0, { lit: true }); rungs(k, [2.1, 2.2, -8.35], 19, 1.0, 0.9, 0, 0.055); });
  stand(k, [0, 0, 0], [0, Math.PI * 0.75, 0], () => run(k, [[0, 0.4, -9.6], [0, 2.2, -9.3], [0, 22.0, -8.3], [0, 25.4, -4.0]], 0.62, { paint: 'metal', n: 6 }));
}
/** A signal mast: three legs braced to a point, dishes and yards up it, one lamp at the head. */
function mast(k) {
  stack(k, [[-2, ngon(6, 1.9)], [0.7, ngon(6, 1.8)], [0.9, ngon(6, 1.6)]], { paint: 'flesh', ends: [null, 'flesh'] });
  const leg = (i, y) => { const a = (i / 3) * TAU + 0.5, r = 1.35 - (1.15 * y) / 41; return [Math.sin(a) * r, y, -Math.cos(a) * r]; };
  for (let i = 0; i < 3; i++) pipe(k, leg(i, 0.6), leg(i, 41), 0.2, { r1: 0.12, n: 4, paint: 'metal', ends: [false, false] });
  const ties = [];
  for (let b = 0; b < 9; b++) for (let i = 0; i < 3; i++) { const p = leg(i, 1 + b * 4.4), q = leg((i + 1) % 3, 1 + (b + 1) * 4.4); ties.push([[p[0], p[1] - 0.12, p[2]], [q[0], q[1] - 0.12, q[2]], [q[0], q[1] + 0.12, q[2]], [p[0], p[1] + 0.12, p[2]]]); }
  faces(k, ties, 'metal');
  for (const y of [14, 27]) stack(k, [[y, ngon(6, 1.55)], [y + 0.35, ngon(6, 1.55)]], { paint: 'dark', ends: ['dark', 'dark'] });
  // Yards and panels, and a small dish to each side.
  for (const [y, w, yaw] of [[37.5, 2.3, 0], [33, 1.8, 0.9]]) stand(k, [0, y, 0], [0, yaw, 0], () => { block(k, [w * 2, 0.3, 0.3], [0, 0, 0], { paint: 'dark' }); for (const x of [-w, w]) block(k, [0.36, 2.4, 0.5], [x, -1.0, 0], { paint: 'patch' }); });
  for (const [y, yaw] of [[29.5, 0.4], [24, 2.7]]) stand(k, [0, y, 0], [0.1, yaw, 0], () => { loft(k, [[-1.0, ngon(8, 0.4)], [-1.55, ngon(8, 1.5)], [-1.62, ngon(8, 1.5)]], { paint: (b) => (b ? 'accent' : 'patch'), ends: ['dark', 'patch'] }); pipe(k, [0, 0, -1.6], [0, 0, -2.3], 0.13, { n: 4, paint: 'dark' }); });
  pipe(k, [0, 40.5, 0], [0, 44.4, 0], 0.22, { r1: 0.1, n: 5, paint: 'patch', ends: [false, false] });
  stack(k, [[44.2, ngon(6, 0.4)], [45.2, ngon(6, 0.4)]], { paint: 'lamp', ends: ['dark', 'dark'] });
  block(k, [1.7, 2.0, 1.2], [0, 0.8, 1.2], { paint: 'body', top: [0.9, 0.9] });
}
/** A blast wall, thirty along: five leaning slabs of armour between buttresses, a capping of plate, one slab shorter and scarred. */
function wall(k) {
  stack(k, [[-3, rect(30, 6.4)], [0.8, rect(30, 6.2)], [1.2, rect(29.6, 5.6)]], { paint: 'flesh', ends: [null, 'flesh'] });
  for (let i = 0; i < 5; i++) {
    const x = -12 + i * 6, h = [8.6, 8.9, 8.9, 7.2, 8.6][i];
    const s = stack(k, [[1, rect(5.8, 4.4, 0, x, 0)], [h, rect(5.6, 2.0, 0, x, 0)]], { paint: 'body', ends: [null, 'dark'] });
    for (const j of [0, 2]) { plate(k, s.face(0, j), [0.05, 0.95], [0.06, 0.5], { paint: 'body', rise: 0.16 }); plate(k, s.face(0, j), [0.05, 0.95], [0.55, 0.94], { paint: i === 1 ? 'accent' : 'patch', rise: 0.22 }); }
    if (i !== 3) block(k, [5.7, 0.55, 2.7], [x, h - 0.1, 0], { paint: 'patch', top: [0.96, 0.7] });
  }
  for (let i = 0; i < 6; i++) { const x = Math.max(-14.4, Math.min(14.4, -15 + i * 6)); stack(k, [[0.6, rect(1.0, 6.6, 0, x, 0)], [6.6, rect(0.9, 4.2, 0, x, 0)], [9.2, rect(0.7, 2.4, 0, x, 0)]], { paint: 'dark', ends: [null, 'dark'] }); }
  lamp(k, [0.5, 0.35, 0.3], [6, 7.0, 1.75]);
}
/** A bunker: a poured pillbox, its armoured brow over a firing slit, earth banked to its sides, a door behind. */
function bunker(k) {
  stack(k, [[-3, rect(18, 9, 2.4)], [2.2, rect(16.4, 8.0, 2.4)], [4.6, rect(13.6, 6.4, 2.2)], [5.3, rect(11.6, 5.0, 2.0)]], { paint: 'flesh', ends: [null, 'flesh'] });
  for (const s of [1, -1]) { // a brow of plate and its slit, front and back
    stand(k, [0, 0, 0], [0, s > 0 ? 0 : Math.PI, 0], () => {
      solid(k, [[2.35, 4.35], [3.15, 4.05]].map(([y, z]) => [[-5.6, y, -z], [5.6, y, -z], [5.6, y, -z + 1], [-5.6, y, -z + 1]]), { paint: 'soot', ends: [null, null] });
      const b = solid(k, [[3.1, 4.7], [3.5, 4.75], [4.7, 3.5]].map(([y, z]) => [[-6.2, y, -z], [6.2, y, -z], [5.8, y, -z + 1.6], [-5.8, y, -z + 1.6]]), { paint: 'body', ends: ['dark', 'dark'] });
      plate(k, b.face(1, 0), [0.04, 0.34], [0.1, 0.9], { paint: 'accent', rise: 0.12 }); plate(k, b.face(1, 0), [0.37, 0.96], [0.1, 0.9], { paint: 'patch', rise: 0.12 });
      if (s > 0) for (const x of [-2.9, 0, 2.9]) block(k, [0.5, 0.8, 0.3], [x, 2.35, -4.4], { paint: 'body' }); // the slit's bars: it shelters, it has no guns
      else lamp(k, [1.6, 0.28, 0.2], [2.6, 2.6, -4.2]);
    });
    solid(k, [[8.9, -0.2, 3.9], [7.6, 1.9, 2.6], [6.6, 2.0, 2.4]].map(([x, y, d]) => [[s * x, -1.5, -d], [s * x, -1.5, d], [s * x, y, d * 0.7], [s * x, y, -d * 0.7]]), { paint: 'flesh', ends: ['flesh', null] }); // the bank of earth and rubble
  }
  hatch(k, [3.2, 5.3, 0.4], 0.9);
  stack(k, [[5.2, rect(1.7, 1.3, 0, -3.0, 0.3)], [6.1, rect(1.5, 1.1, 0, -3.0, 0.3)]], { paint: 'dark', ends: [null, 'metal'] });
  pipe(k, [-0.6, 5.2, 1.2], [-0.6, 7.2, 1.2], 0.12, { n: 4, paint: 'metal', ends: [false, true] });
}
export const WORKS = { tank: { name: 'Fuel', draw: tank }, silo: { name: 'Silo', draw: silo }, mast: { name: 'Mast', draw: mast }, wall: { name: 'Blast wall', draw: wall }, bunker: { name: 'Bunker', draw: bunker } };
