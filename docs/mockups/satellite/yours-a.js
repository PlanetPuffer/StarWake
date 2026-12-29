// Cairn's satellite, direction A, "the Lantern": it grows upright round one lit core, as Cairn's own tower stands. I a dish and two sails; II four gun arms in a cross;
// III a ring round it; IV a crown of bastions on the ring and the great gun slung under it on a yoke.
import { TAU, arc, beam, berth, block, body, dish, emitter, greatGun, ngon, pipe, plate, polar, rack, sail, solid, stack, stand, turret, dress } from './parts.js';

/** The core: its lamp room, waist and keel. `s` how stout. */
function core(k, s, { top = 2.4, keel = -3.6 } = {}) {
  body(k, [[keel, 0.55 * s], [keel + 0.9, 0.95 * s], [-1.7, 1.25 * s], [-1.1, 1.9 * s], [0.55, 2.0 * s], [0.95, 1.95 * s], [1.45, 1.9 * s], [2.0, 1.35 * s], [top, 1.1 * s]], { band: 5, accent: (b, i) => b === 3 && i % 2 === 0, salt: s });
  for (let i = 0; i < 4; i++) { const a = ((i + 0.5) / 4) * TAU; beam(k, [polar(a, 1.2 * s, keel + 1.1), polar(a, 1.9 * s, -1.6), polar(a, 2.12 * s, 0.3)], [[0.42, 0.4], [0.55, 0.5], [0.4, 0.3]], { paint: 'patch', side: [Math.cos(a), 0, Math.sin(a)] }); }
}
const mast = (k, y0, y1, r) => body(k, [[y0, r], [y0 + (y1 - y0) * 0.45, r * 0.82], [y0 + (y1 - y0) * 0.55, r], [y1, r * 0.8]], { n: 6, nu: 1 });
const sails = (k, y, x, long, wide, up, n) => { for (const s of [1, -1]) stand(k, [0, 0, 0], [0, s > 0 ? 0 : Math.PI, 0], () => sail(k, [x, y, 0], [-0.5 * s, 0, up], long, wide, n)); };

export function one(k) {
  core(k, 1);
  mast(k, 2.2, 3.5, 0.6);
  dish(k, [0, 4.1, 0], [-0.62, 0.35, 0], 2.6);
  for (const s of [1, -1]) pipe(k, [s * 1.6, 0, 0], [s * 2.9, 0, 0], 0.42, { paint: 'dark', n: 8 });
  sails(k, 0, 2.7, 6.2, 3.5, 0, 3);
  berth(k, [0, -2.1, -0.6], [0, 0, 0], 2.2, 1.2);
}

/** The four arms, each to a gun house `r` out. */
function arms(k, r, y, s, { guns = true } = {}) {
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) / 4) * TAU, side = [Math.cos(a), 0, Math.sin(a)];
    beam(k, [polar(a, 1.5, y), polar(a, r, y)], [[1.25, 1.5], [0.95, 0.85]], { paint: 'body', side });
    beam(k, [polar(a, 1.6, y - 1.5), polar(a, r * 0.85, y - 0.3)], [[0.4, 0.4], [0.36, 0.36]], { paint: 'dark', side });
    for (const t of [0.45, 0.7]) stand(k, polar(a, r * t, y), [0, -a, 0], () => block(k, [1.5 - t * 0.4, 1.35 - t * 0.5, 0.5], [0, -(1.35 - t * 0.5) / 2, 0], { paint: 'accent' }));
    if (!guns) continue;
    stand(k, polar(a, r + 0.5, y), [0, -a, 0], () => body(k, [[-1.0 * s, 0.8 * s], [-0.5 * s, 1.35 * s], [0.45 * s, 1.35 * s], [0.75 * s, 1.1 * s]], { n: 8, nu: 1, salt: i }));
    turret(k, polar(a, r + 0.5, y + 0.72 * s), [0, -a, 0], s, { up: 0.35 });
  }
}
export function two(k) {
  core(k, 1.25, { top: 2.6, keel: -4.2 });
  mast(k, 2.4, 4.6, 0.8);
  dish(k, [0, 5.1, 0], [-0.62, 0.35, 0], 2.7);
  arms(k, 4.9, -0.2, 1);
  sails(k, 3.6, 0.7, 6.6, 3.2, 0.42, 3);
  for (const [z, yaw] of [[-1, 0], [1, Math.PI]]) berth(k, [0, -2.7, z * 0.8], [0, yaw, 0], 2.6, 1.1);
  for (const a of [0, Math.PI]) emitter(k, polar(a, 2.35, 0), [-Math.PI / 2, -a, 0], 0.8);
}

/** The ring, `r` round to its middle: armour outside, lit rooms inside, gaps for the berths. */
function ring(k, r, y, { w = 1.7, h = 2.1, n = 32 } = {}) {
  const profile = [[r - w / 2, -h * 0.3], [r - w * 0.2, -h / 2], [r + w * 0.25, -h / 2], [r + w / 2, -h * 0.2], [r + w / 2, h * 0.2], [r + w * 0.25, h / 2], [r - w * 0.2, h / 2], [r - w / 2, h * 0.3]];
  const s = arc(k, [0, y, 0], 0, TAU, n, profile, { paint: (b, j) => (j === 7 ? 'dark' : 'body'), ends: [null, null] });
  for (let i = 0; i < n; i++) {
    plate(k, s.face(i, 3), [0.06, 0.94], [0.04, 0.96], { rise: 0.14, paint: i % 4 < 2 ? 'accent' : 'patch' });
    for (const j of [2, 4, 5, 1]) plate(k, s.face(i, j), [0.08, 0.92], [0.06, 0.94], { rise: 0.08, paint: (i + j) % 5 ? 'body' : 'patch' });
    if (i % 2) for (const u of [0.15, 0.6]) plate(k, s.face(i, 7), [0.3, 0.6], [u, u + 0.24], { rise: 0.03, paint: 'lamp' });
  }
}
/** The four berths a ring holds, let into its rim. */
const rimBerths = (k, r, y, at = 0) => { for (let i = 0; i < 4; i++) { const a = ((i + at) / 4) * TAU; berth(k, polar(a, r + 0.4, y), [0, -a, 0], 1.6, 1.15); } };
export function three(k) {
  core(k, 1.45, { top: 3.0, keel: -4.8 });
  mast(k, 2.8, 6.0, 0.95);
  dish(k, [0, 6.6, 0], [-0.62, 0.35, 0], 3.1);
  arms(k, 8.2, -0.2, 1, { guns: false });
  ring(k, 9, -0.2);
  for (let i = 0; i < 4; i++) { const a = ((i + 0.5) / 4) * TAU; turret(k, polar(a, 9, 0.85), [0, -a, 0], 1.15, { up: 0.35 }); }
  for (let i = 0; i < 4; i++) for (const d of [-0.36, 0.36]) { const a = (i / 4) * TAU + d; rack(k, polar(a, 9, 0.8), [0, -a, 0], 0.95, 3); }
  rimBerths(k, 9, -0.2);
  sails(k, 4.6, 0.8, 7.6, 3.4, 0.4, 3);
  for (const a of [0, Math.PI]) emitter(k, polar(a, 2.75, 0), [-Math.PI / 2, -a, 0], 1);
}

/** A bastion on the ring at angle `a`: a stepped keep with a gun on its head. */
function bastion(k, a, r, y) {
  stand(k, polar(a, r, y), [0, -a, 0], () => {
    body(k, [[-2.6, 0.9], [-1.7, 1.75], [1.4, 1.85], [1.75, 1.45], [3.05, 1.35], [3.45, 1.15]], { n: 8, band: 3, nu: 1, salt: a * 7, accent: (b) => b === 1 });
    turret(k, [0, 3.35, 0], [0, 0, 0], 1.25, { up: 0.35 });
    turret(k, [0, -2.55, 0], [Math.PI, 0, 0], 0.8, { up: 0.2, yaw: Math.PI });
  });
}
export function four(k, { aim = 0.75, turn = 0.55 } = {}) {
  core(k, 1.8, { top: 3.4, keel: -4.4 });
  body(k, [[3.2, 1.9], [3.8, 2.35], [5.2, 2.35], [5.7, 1.7], [7.6, 1.2]], { band: 2, salt: 3 });
  dish(k, [0, 8.4, 0], [-0.62, 0.35, 0], 3.4);
  arms(k, 9.6, -0.2, 1.2, { guns: false });
  ring(k, 10.6, -0.2, { w: 2.1, h: 2.7 });
  for (let i = 0; i < 4; i++) bastion(k, ((i + 0.5) / 4) * TAU, 10.6, 0);
  for (let i = 0; i < 4; i++) for (const d of [-0.33, 0.33]) { const a = (i / 4) * TAU + d; rack(k, polar(a, 10.6, 1.1), [0, -a, 0], 1.05, 3); }
  rimBerths(k, 10.8, -0.2);
  sails(k, 5.6, 1.6, 8.6, 3.8, 0.3, 3);
  for (const a of [0, Math.PI]) emitter(k, polar(a, 3.4, 0), [-Math.PI / 2, -a, 0], 1.2);
  // The great gun in its yoke, slung under the core: it swings from straight down to level, all round.
  stand(k, [0, -4.3, 0], [0, turn, 0], () => {
    stack(k, [[0.5, ngon(12, 2.0)], [-0.2, ngon(12, 2.3)], [-0.9, ngon(12, 2.1)]], { paint: 'dark', ends: ['dark', 'dark'] });
    for (const s of [1, -1]) {
      beam(k, [[s * 1.5, -0.5, 0], [s * 2.6, -1.4, 0], [s * 2.6, -4.2, 0]], [[1.0, 1.8], [0.9, 1.9], [0.7, 1.3]], { paint: 'body', side: [1, 0, 0] });
      stand(k, [s * 2.0, -3.7, 0], [0, 0, 0], () => pipe(k, [-0.5 * s, 0, 0], [1.25 * s, 0, 0], 0.75, { n: 10, paint: 'accent', ends: [true, true] }));
    }
    greatGun(k, [0, -3.7, 0], [-aim, 0, 0], 15, 1.05);
  });
}
