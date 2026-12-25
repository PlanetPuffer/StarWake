// A planet site's structures, drawn into the kit in the world's units, inside the spheres they are hit by
// (gen/sites.js structureSpheres), each its length along x and its foot at the ground: the fuel drums, the silo, the signal
// mast, the blast wall and the bunker (docs/superpowers/specs/2026-12-25-ground-defences-design.md), and a nest's spore
// pod and bone spire (bloomground.js).
import { NESTLINGS } from './bloomground.js';
import { TAU, block, door, faces, hatch, lamp, loft, ngon, pipe, plate, rect, round, run, rungs, solid, stack, stand } from './groundparts.js';

/** Fuel: three squat armoured drums in one cradle, under a common deck with a hatch over each. */
function tank(k) {
  stack(k, [[0, ngon(9, 4.8)], [0.5, ngon(9, 4.7)], [0.7, ngon(9, 4.5)]], { paint: 'flesh', ends: [null, 'flesh'] });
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
  stack(k, [[0, ngon(8, 10.9)], [1.2, ngon(8, 10.7)], [1.8, ngon(8, 10.3)]], { paint: 'flesh', ends: [null, 'flesh'] });
  const t = stack(k, [[1.6, ngon(8, 10.7)], [7, ngon(8, 10.6)], [16.5, ngon(8, 10.7)], [21.5, ngon(8, 10.6)], [24.6, ngon(8, 8.6)]], { paint: (b) => ['body', 'body', 'patch', 'body'][b], ends: [null, 'dark'] });
  for (let j = 0; j < 8; j++) { if (j % 2 === 0) { plate(k, t.face(1, j), [0.2, 0.8], [0.04, 0.46], { paint: 'body', rise: 0.25 }); plate(k, t.face(1, j), [0.2, 0.8], [0.54, 0.96], { paint: 'patch', rise: 0.25 }); } else plate(k, t.face(2, j), [0.18, 0.82], [0.1, 0.9], { paint: 'accent', rise: 0.2 }); }
  round(k, 8, () => solid(k, [[0.6, 11.3, 0.75, 1.4], [8, 11.1, 0.6, 1.0], [21.8, 10.8, 0.5, 0.8], [24.4, 9.2, 0.35, 0.5]].map(([y, r, w, d]) => [[-w, y, -r], [w, y, -r], [w, y, -r + d], [-w, y, -r + d]]), { paint: 'dark', ends: [null, 'dark'] }), 0.5);
  // The gallery, the head house with a lit slit, and the lift tower that serves both, its bridge across the shoulder.
  stack(k, [[13.6, ngon(8, 10.5)], [14.1, ngon(8, 11)], [15.1, ngon(8, 11)]], { paint: (b) => (b ? 'metal' : 'dark'), ends: [null, 'dark'] });
  stack(k, [[24.4, ngon(8, 8.6)], [27, ngon(8, 6.8)], [28, ngon(8, 3.5)]], { paint: (b) => (b ? 'patch' : 'body'), ends: [null, 'dark'] }); // its shoulders, up to the head house
  const h = stack(k, [[24.4, rect(7.4, 6.4, 1.2)], [27.8, rect(6.8, 5.8, 1.1)], [29.3, rect(5.0, 4.0, 0.9)]], { paint: (b) => (b ? 'patch' : 'body'), ends: [null, 'dark'] });
  for (const j of [0, 4]) plate(k, h.face(0, j), [0.1, 0.9], [0.3, 0.75], { paint: 'dark', rise: 0.1 });
  lamp(k, [2.6, 0.5, 0.3], [0, 25.6, -3.3]);
  stand(k, [0, 0, 0], [0, -Math.PI / 2, 0], () => {
    const l = stack(k, [[0, rect(4.2, 3.4, 0.5, 0, -8.9)], [25.2, rect(3.8, 3.0, 0.45, 0, -8.6)], [26.6, rect(3.0, 2.2, 0.4, 0, -8.2)]], { paint: (b) => (b ? 'dark' : 'body'), ends: [null, 'dark'] });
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
  stack(k, [[0, ngon(6, 1.9)], [0.7, ngon(6, 1.8)], [0.9, ngon(6, 1.6)]], { paint: 'flesh', ends: [null, 'flesh'] });
  const leg = (i, y) => { const a = (i / 3) * TAU + 0.5, r = 1.35 - (1.15 * y) / 41; return [Math.sin(a) * r, y, -Math.cos(a) * r]; };
  for (let i = 0; i < 3; i++) pipe(k, leg(i, 0.6), leg(i, 41), 0.3, { r1: 0.2, n: 4, paint: 'metal', ends: [false, false] });
  const ties = [];
  for (let b = 0; b < 9; b++) for (let i = 0; i < 3; i++) { const p = leg(i, 1 + b * 4.4), q = leg((i + 1) % 3, 1 + (b + 1) * 4.4); ties.push([[p[0], p[1] - 0.18, p[2]], [q[0], q[1] - 0.18, q[2]], [q[0], q[1] + 0.18, q[2]], [p[0], p[1] + 0.18, p[2]]]); }
  faces(k, ties, 'metal');
  for (const y of [14, 27]) stack(k, [[y, ngon(6, 1.55)], [y + 0.35, ngon(6, 1.55)]], { paint: 'dark', ends: ['dark', 'dark'] });
  // Yards and panels, and a small dish to each side.
  for (const [y, w, yaw] of [[37.5, 2.3, 0], [33, 1.8, 0.9]]) stand(k, [0, y, 0], [0, yaw, 0], () => { block(k, [w * 2, 0.3, 0.3], [0, 0, 0], { paint: 'dark' }); for (const x of [-w, w]) block(k, [0.36, 2.4, 0.5], [x, -1.0, 0], { paint: 'patch' }); });
  for (const [y, yaw] of [[29.5, 0.4], [24, 2.7]]) stand(k, [0, y, 0], [0.1, yaw, 0], () => { loft(k, [[-1.0, ngon(8, 0.4)], [-1.55, ngon(8, 1.5)], [-1.62, ngon(8, 1.5)]], { paint: (b) => (b ? 'accent' : 'patch'), ends: ['dark', 'patch'] }); pipe(k, [0, 0, -1.6], [0, 0, -2.3], 0.13, { n: 4, paint: 'dark' }); });
  pipe(k, [0, 40.5, 0], [0, 44.4, 0], 0.22, { r1: 0.1, n: 5, paint: 'patch', ends: [false, false] });
  stack(k, [[43.9, ngon(6, 0.8)], [45.3, ngon(6, 0.8)]], { paint: 'lamp', ends: ['dark', 'dark'] });
  block(k, [1.7, 2.0, 1.2], [0, 0.8, 1.2], { paint: 'body', top: [0.9, 0.9] });
}
/** A blast wall, thirty along: five leaning slabs of armour between buttresses, a capping of plate, one slab shorter and scarred. */
function wall(k) {
  stack(k, [[0, rect(29.6, 6.2)], [0.8, rect(29.6, 6.0)], [1.2, rect(29.2, 5.6)]], { paint: 'flesh', ends: [null, 'flesh'] });
  for (let i = 0; i < 5; i++) {
    const x = -12 + i * 6, h = [8.9, 9.2, 9.2, 8.3, 8.9][i];
    const s = stack(k, [[1, rect(5.8, 4.4, 0, x, 0)], [h, rect(5.6, 2.6, 0, x, 0)]], { paint: 'body', ends: [null, 'dark'] });
    for (const j of [0, 2]) { plate(k, s.face(0, j), [0.05, 0.95], [0.06, 0.5], { paint: 'body', rise: 0.16 }); plate(k, s.face(0, j), [0.05, 0.95], [0.55, 0.94], { paint: i === 1 ? 'accent' : 'patch', rise: 0.22 }); }
    if (i !== 3) block(k, [5.7, 0.55, 2.7], [x, h - 0.1, 0], { paint: 'patch', top: [0.96, 0.7] });
  }
  for (let i = 0; i < 6; i++) { const x = Math.max(-14.4, Math.min(14.4, -15 + i * 6)); stack(k, [[0.6, rect(1.0, 6.6, 0, x, 0)], [6.6, rect(0.9, 4.6, 0, x, 0)], [9.2, rect(0.7, 2.4, 0, x, 0)]], { paint: 'dark', ends: [null, 'dark'] }); }
  lamp(k, [0.5, 0.35, 0.3], [6, 7.0, 1.75]);
}
/** A bunker: a poured pillbox, its armoured brow over a firing slit, earth banked to its sides, a door behind. */
function bunker(k) {
  stack(k, [[0, rect(18, 9, 2.4)], [2.2, rect(16.4, 8.0, 2.4)], [4.6, rect(13.6, 6.4, 2.2)], [5.3, rect(11.6, 5.0, 2.0)]], { paint: 'flesh', ends: [null, 'flesh'] });
  for (const s of [1, -1]) { // a brow of plate and its slit, front and back
    stand(k, [0, 0, 0], [0, s > 0 ? 0 : Math.PI, 0], () => {
      solid(k, [[2.35, 4.35], [3.15, 4.05]].map(([y, z]) => [[-5.6, y, -z], [5.6, y, -z], [5.6, y, -z + 1], [-5.6, y, -z + 1]]), { paint: 'soot', ends: [null, null] });
      const b = solid(k, [[3.1, 4.7], [3.5, 4.75], [4.7, 3.5]].map(([y, z]) => [[-6.2, y, -z], [6.2, y, -z], [5.8, y, -z + 1.6], [-5.8, y, -z + 1.6]]), { paint: 'body', ends: ['dark', 'dark'] });
      plate(k, b.face(1, 0), [0.04, 0.34], [0.1, 0.9], { paint: 'accent', rise: 0.12 }); plate(k, b.face(1, 0), [0.37, 0.96], [0.1, 0.9], { paint: 'patch', rise: 0.12 });
      if (s > 0) for (const x of [-2.9, 0, 2.9]) block(k, [0.5, 0.8, 0.3], [x, 2.35, -4.4], { paint: 'body' }); // the slit's bars: it shelters, it has no guns
      else lamp(k, [1.6, 0.28, 0.2], [2.6, 2.6, -4.2]);
    });
    solid(k, [[8.9, 0.05, 3.9], [7.6, 1.9, 2.6], [6.6, 2.0, 2.4]].map(([x, y, d]) => [[s * x, 0, -d], [s * x, 0, d], [s * x, y, d * 0.7], [s * x, y, -d * 0.7]]), { paint: 'flesh', ends: ['flesh', null] }); // the bank of earth and rubble
  }
  hatch(k, [3.2, 5.3, 0.4], 0.9);
  stack(k, [[5.2, rect(1.7, 1.3, 0, -3.0, 0.3)], [6.1, rect(1.5, 1.1, 0, -3.0, 0.3)]], { paint: 'dark', ends: [null, 'metal'] });
  pipe(k, [-0.6, 5.2, 1.2], [-0.6, 6.4, 1.2], 0.12, { n: 4, paint: 'metal', ends: [false, true] });
}
export const WORKS = Object.freeze({ tank, silo, mast, wall, bunker, ...NESTLINGS });

/** By kind, how its drawing is stretched `[x, y, z]` to fit the spheres it is hit by (tests/render-pure.test.js holds both ways). */
export const FIT = Object.freeze({ tank: [1.1, 1.005, 1.1], silo: [1, 1.002, 1], mast: [0.93, 1, 0.93], wall: [1.012, 1.08, 0.96], bunker: [1.028, 1.003, 1.149], pod: [1, 1, 1], spire: [1, 1, 1] });
