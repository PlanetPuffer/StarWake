// Cairn's satellite, direction B, "the Harbour": it lies flat and grows outward, a fort with its arms open. I a wedge with a dish ahead and swept sails; II a
// three-cornered fort, a gun on each corner; III two great arms round an open harbour; IV the great gun down the middle between them, the whole of it aims.
import { TAU, arc, beam, berth, block, body, dish, dress, emitter, greatGun, ngon, pipe, plate, polar, rack, sail, solid, stack, stand, turret } from './parts.js';

const lay = (pts, y) => pts.map(([x, z]) => [x, y, z]);
/** A slab of outline `pts` ([x, z], round to the right), `rows` of [y, share]; its flanks armoured. */
function deck(k, pts, rows, { nu = 3, salt = 0, accent = null, ends = ['dark', 'body'] } = {}) {
  const s = solid(k, rows.map(([y, q]) => lay(pts.map(([x, z]) => [x * q, z * q]), y)), { ends, paint: 'body' });
  for (let b = 0; b < rows.length - 1; b++) for (let i = 0; i < pts.length; i++) dress(k, s.face(b, i), nu, 1, { rise: 0.08, salt: salt + b * 11 + i, accent: accent && (() => accent(b, i)) });
  return s;
}
const hullOf = (w, l, nose) => [[nose, -l], [w, -l * 0.35], [w, l * 0.55], [w * 0.6, l], [-w * 0.6, l], [-w, l * 0.55], [-w, -l * 0.35], [-nose, -l]];
const windows = (k, x, y, z0, z1, n) => { for (const s of [1, -1]) for (let i = 0; i < n; i++) block(k, [0.12, 0.2, (z1 - z0) / n * 0.6], [s * x, y, z0 + ((i + 0.5) / n) * (z1 - z0)], { paint: 'lamp' }); };
const swept = (k, y, x, z, long, wide, yaw, up, n = 3) => { for (const s of [1, -1]) stand(k, [0, 0, 0], [0, 0, s > 0 ? 0 : Math.PI], () => sail(k, [x, s * y, z], [0, -yaw, s * up], long, wide, n)); };

/** The keep: a hull with a stepped house on its back. */
function keep(k, s, { house = true } = {}) {
  deck(k, hullOf(1.75 * s, 3.4 * s, 0.9 * s), [[-1.15 * s, 0.72], [-0.5 * s, 1], [0.45 * s, 1], [0.95 * s, 0.84]], { salt: s, accent: (b, i) => b === 1 && (i === 7 || i === 3) });
  if (!house) return;
  deck(k, hullOf(1.15 * s, 1.6 * s, 0.7 * s).map(([x, z]) => [x, z + 0.6 * s]), [[0.9 * s, 1.05], [1.55 * s, 0.98], [1.7 * s, 0.8]], { nu: 2, salt: 5 });
  windows(k, 1.16 * s, 1.15 * s, -0.1 * s, 1.4 * s, 4);
}
export function one(k) {
  keep(k, 1);
  body(k, [[1.5, 0.85], [2.3, 0.65]], { n: 6, nu: 1 });
  dish(k, [0, 2.9, 0.7], [-0.75, 0, 0], 2.4);
  swept(k, 0, 1.6, 0.6, 5.8, 3.0, -0.38, 0.12);
  berth(k, [0, -0.2, 3.1], [0, Math.PI, 0], 1.0, 1.2);
}
/** A corner of the fort `r` out at `a`: an arm of armour to a round gun house. */
function corner(k, a, r, s, y = 0) {
  const side = [Math.cos(a), 0, Math.sin(a)];
  beam(k, [polar(a, 1.2, y), polar(a, r * 0.6, y), polar(a, r, y)], [[3.6, 1.9], [2.4, 1.7], [1.6, 1.4]], { paint: 'body', side });
  beam(k, [polar(a, 1.4, y + 0.95), polar(a, r * 0.8, y + 0.8)], [[1.7, 0.4], [0.9, 0.3]], { paint: 'accent', side });
  stand(k, polar(a, r, y), [0, -a, 0], () => {
    body(k, [[-1.25 * s, 0.9 * s], [-0.7 * s, 1.55 * s], [0.6 * s, 1.6 * s], [0.95 * s, 1.3 * s]], { n: 10, nu: 1, salt: a });
    turret(k, [0, 0.9 * s, 0], [0, 0, 0], 1.15 * s, { up: 0.3 });
  });
}
const CORNERS = [Math.PI * 0.28, -Math.PI * 0.28, Math.PI];
export function two(k) {
  keep(k, 1.3);
  for (const a of CORNERS) corner(k, a, a === Math.PI ? 5.9 : 6.2, 1.05);
  dish(k, [0, 3.2, 0.2], [-0.75, 0, 0], 2.5);
  body(k, [[1.9, 0.9], [2.8, 0.7]], { n: 6, nu: 1 });
  swept(k, 0.2, 2.0, 1.8, 6.4, 3.0, -0.3, 0.2);
  for (const s of [1, -1]) berth(k, [s * 1.2, -1.2, 3.0], [0, Math.PI + s * -0.5, 0], 1.6, 1.1);
  for (const s of [1, -1]) emitter(k, [0, s > 0 ? 2.0 : -1.4, s > 0 ? 2.6 : -1.6], [s > 0 ? 0 : Math.PI, 0, 0], 0.75);
}
/** The two arms round the harbour: from astern forward to their tips, `r` round, open ahead by `gap` each side. */
function arms(k, r, gap, { w = 2.3, h = 2.5, n = 13 } = {}) {
  for (const s of [1, -1]) stand(k, [0, 0, 0], [0, 0, 0], () => {
    const at = (i) => s * (gap + ((Math.PI - gap) * i) / n), swell = (i) => 0.62 + 0.38 * Math.min(1, i / 5), rings = Array.from({ length: n + 1 }, (_, i) => {
      const q = swell(i), W = w * q, H = h * q, a = at(i);
      return [[-W / 2, -H * 0.28], [-W * 0.2, -H / 2], [W * 0.25, -H / 2], [W / 2, -H * 0.18], [W / 2, H * 0.18], [W * 0.25, H / 2], [-W * 0.2, H / 2], [-W / 2, H * 0.28]].map(([o, y]) => polar(a, r + o, y));
    });
    const b = solid(k, rings, { paint: (_, j) => (j === 7 ? 'dark' : 'body'), ends: ['accent', 'dark'] });
    for (let i = 0; i < n; i++) {
      plate(k, b.face(i, 3), [0.05, 0.95], [0.05, 0.95], { rise: 0.16, paint: i % 4 < 2 ? 'accent' : 'patch' });
      for (const j of [1, 2, 4, 5]) plate(k, b.face(i, j), [0.07, 0.93], [0.07, 0.93], { rise: 0.09, paint: (i * 3 + j) % 5 ? 'body' : 'patch' });
      for (const u of [0.15, 0.6]) plate(k, b.face(i, 7), [u, u + 0.24], [0.35, 0.65], { rise: 0.03, paint: 'lamp' });
    }
    });
}
const RACKS = [1.25, 1.62, 2.35];
export function three(k) {
  keep(k, 1.45);
  arms(k, 8.6, 0.62);
  for (const s of [1, -1]) beam(k, [[s * 1.8, 0, 1.2], [s * 7.6, 0, 1.8]], [[2.4, 1.5], [1.7, 1.2]], { paint: 'body', side: [0, 0, 1] });
  beam(k, [[0, 0, 3], [0, 0, 7.7]], [[2.6, 1.7], [2.0, 1.4]], { paint: 'body', side: [1, 0, 0] });
  dish(k, [0, 3.6, 0.6], [-0.75, 0, 0], 2.9);
  body(k, [[2.1, 1.0], [3.2, 0.75]], { n: 6, nu: 1 });
  for (const a of [0.72, 1.95, Math.PI]) for (const s of a === Math.PI ? [1] : [1, -1]) turret(k, polar(a * s, 8.6, a < 1 ? 0.95 : 1.25), [0, -a * s, 0], 1.15, { up: 0.3 });
  for (const s of [1, -1]) for (const a of RACKS) rack(k, polar(a * s, 8.6, 1.2), [0, -a * s, 0], 0.95, 3);
  for (const s of [1, -1]) for (const a of [1.12, 2.2]) stand(k, polar(a * s, 7.6, 0), [0, Math.PI - a * s, 0], () => berth(k, [0, 0, 0], [0, 0, 0], 0.9, 1.0));
  swept(k, 0.2, 9.5, 2.0, 6.2, 3.4, -0.3, 0.16);
  for (const s of [1, -1]) emitter(k, [0, s > 0 ? 2.3 : -1.55, s > 0 ? 3.2 : -1.8], [s > 0 ? 0 : Math.PI, 0, 0], 0.9);
}
export function four(k) {
  keep(k, 1.75);
  arms(k, 10.4, 0.5, { w: 3.0, h: 3.4, n: 15 });
  for (const s of [1, -1]) { beam(k, [[s * 2.2, 0, 1.6], [s * 9.2, 0, 2.4]], [[3.2, 2.1], [2.3, 1.7]], { paint: 'body', side: [0, 0, 1] }); beam(k, [[s * 1.7, 0.2, -3.6], [s * 6.4, 0.1, -7.4]], [[1.7, 1.2], [1.3, 1.0]], { paint: 'patch', side: [0.6, 0, s * 0.8] }); }
  beam(k, [[0, 0, 3], [0, 0, 9.4]], [[3.4, 2.3], [2.8, 1.9]], { paint: 'body', side: [1, 0, 0] });
  greatGun(k, [0, -0.1, -4.4], [0, 0, 0], 15, 1.35);
  for (const s of [1, -1]) stand(k, polar(s * 2.15, 10.6, 0), [0, -s * 2.15, 0], () => {
    body(k, [[-3.0, 1.2], [-2.0, 2.0], [1.8, 2.1], [2.3, 1.6], [3.9, 1.5], [4.35, 1.75]], { n: 8, nu: 1, salt: 3, band: 3, accent: (b) => b === 1 });
    turret(k, [0, 4.4, 0], [0, 0, 0], 1.35, { up: 0.35 });
  });
  dish(k, [0, 4.6, 1.6], [-0.75, 0, 0], 3.3);
  body(k, [[2.6, 1.3], [4.1, 0.9]], { n: 6, nu: 1 });
  for (const a of [0.68, 1.55, Math.PI]) for (const s of a === Math.PI ? [1] : [1, -1]) turret(k, polar(a * s, 10.4, a < 1 ? 1.25 : 1.65), [0, -a * s, 0], 1.3, { up: 0.3 });
  for (const s of [1, -1]) for (const a of [1.0, 1.24, 1.8, 2.6]) rack(k, polar(a * s, 10.4, a < 1.2 ? 1.5 : 1.65), [0, -a * s, 0], 1.05, 3);
  for (const s of [1, -1]) for (const a of [1.25, 2.55]) stand(k, polar(a * s, 9.0, 0), [0, Math.PI - a * s, 0], () => berth(k, [0, 0, 0], [0, 0, 0], 1.0, 1.1));
  swept(k, 0.2, 11.6, 2.2, 7.0, 4.0, -0.3, 0.16);
}
