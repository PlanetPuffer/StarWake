// THE STACK: a tall lattice mast, five emitter discs of different sizes along it, armoured collars between them, and at
// its foot a counterweight with tanks and two solar wings.
import { TAU, DEG, upright, lerp, skinned, poly, armoured, truss, solar, tank, antenna, dishlet, collar, gunBlock } from './common.js';

const DISCS = [{ y: -11.6, r: 11.2, n: 8 }, { y: -3.0, r: 14.6, n: 10 }, { y: 5.4, r: 7.2, n: 6, tines: 4.6 }, { y: 12.6, r: 11.0, n: 8 }, { y: 20.0, r: 5.4, n: 6, tines: 3.6 }];
const around = (a, r, y) => [Math.cos(a) * r, y, -Math.sin(a) * r];

/**
 * One emitter disc: a hub, spokes and stays, sectors of armour with slots between, and round the rim its sounding band
 * under two rows of shutters; `open`, the shutters stand out and the band shows.
 */
function disc(k, { y, r, n, tines }, at, open) {
  const gap = 0.045, hub = 2.5;
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) * (TAU / n) + at * 0.31, half = Math.PI / n - gap;
    /** An annular piece of the sector from radius r0 to r1, u0..u1 of its half angle, between heights h0(r) and h1(r). */
    const piece = (r0, r1, [u0, u1], h0, h1, paint) => {
      const steps = 3, row = (j) => { const b = a + half * lerp(u0, u1, j / steps), c = Math.cos(b), s = -Math.sin(b); return [[c * r0, y + h0(r0), s * r0], [c * r1, y + h0(r1), s * r1], [c * r1, y + h1(r1), s * r1], [c * r0, y + h1(r0), s * r0]]; };
      skinned(k, Array.from({ length: steps + 1 }, (_, j) => row(j)), (j) => (Array.isArray(paint) ? paint[j] : paint), ['dark', 'dark']);
    };
    const top = (x) => lerp(0.95, 0.42, (x - hub) / (r - hub)), low = (x) => -top(x);
    piece(hub + 0.7, r - 1.0, [-1, 1], low, top, ['patch', 'patch', 'body', 'patch']);
    for (const s of [1, -1]) {
      const h = (f, d) => (x) => s * (f(x) + d);
      const skin = (r0, r1, u, paint) => piece(r0, r1, u, h(top, -0.08), h(top, 0.17), paint);
      const mid = lerp(hub + 0.9, r - 1.1, 0.52);
      skin(hub + 0.9, mid - 0.08, [-0.92, -0.03], (i + at) % 3 ? 'body' : 'patch');
      skin(hub + 0.9, mid - 0.08, [0.03, 0.92], 'body');
      skin(mid + 0.08, r - 1.15, [-0.92, 0.92], (i + at) % 4 === 1 ? 'patch' : 'body');
      piece(mid + 0.5, mid + 0.9, [-0.5, 0.5], h(top, 0.1), h(top, 0.3), 'dark');
    }
    // The rim: its band, pale ceramic reeds, and the shutters over and under it.
    piece(r - 1.05, r - 0.55, [-1, 1], () => -0.62, () => 0.62, 'dark');
    for (const u of [-0.66, 0, 0.66]) piece(r - 0.6, r - 0.3, [u - 0.24, u + 0.24], () => -0.46, () => 0.46, 'flesh');
    if (open) piece(r - 0.45, r - 0.22, [-0.95, 0.95], () => -0.09, () => 0.09, 'lamp');
    for (const s of [1, -1]) {
      const tilt = open ? 68 * DEG : -80 * DEG, L = 1.15, root = [r - 0.75, s * 0.72];
      // A shutter: a slab hinged on the sector's lip; shut it folds down over the band.
      const dir = open ? [Math.cos(52 * DEG), s * Math.sin(52 * DEG)] : [0.32, -s * 0.95], nrm = [-dir[1] * s, dir[0] * s];
      const p = (t, d) => [root[0] + dir[0] * L * t + nrm[0] * d, root[1] + dir[1] * L * t + nrm[1] * d];
      const rows = [-0.94, -0.33, 0.33, 0.94].map((u) => { const b = a + half * u, c = Math.cos(b), sn = -Math.sin(b); return [p(0, -0.02), p(1, -0.02), p(1, 0.24), p(0, 0.24)].map(([x, h]) => [c * x, y + h, sn * x]); });
      skinned(k, rows, (j) => ['patch', 'accent', 'body', 'patch'][j]);
      const b = a, c = Math.cos(b), sn = -Math.sin(b), T = [sn, 0, -c];
      k.rod([c * root[0] - T[0] * r * half * 0.9, y + root[1], sn * root[0] - T[2] * r * half * 0.9], [c * root[0] + T[0] * r * half * 0.9, y + root[1], sn * root[0] + T[2] * r * half * 0.9], 0.15, { seg: 6, paint: 'metal' });
      k.rod([c * (r - 1.5), y + s * 0.6, sn * (r - 1.5)], [c * root[0], y + root[1], sn * root[0]], 0.2, { seg: 5, paint: 'dark' });
    }
    // The spoke in the slot, and a stay down to it from the mast.
    const e = a + Math.PI / n;
    k.rod(around(e, hub, y), around(e, r - 0.9, y), 0.3, { r1: 0.2, seg: 6, paint: 'metal' });
    k.box([0.9, 1.0, 0.9], around(e, r - 0.95, y), { rot: [0, e, 0], paint: 'dark', both: false });
    if (i % 2 === 0) for (const s of [1, -1]) k.rod(around(e, 1.7, y + s * 2.7), around(e, r - 0.95, y + s * 0.3), 0.075, { seg: 4, paint: 'metal' });
  }
  // The two small ones carry tuning forks out past their rims, a pair of long tines to each.
  if (tines) for (let i = 0; i < n; i++) {
    const a = i * (TAU / n) + at * 0.31 + TAU / n / 2;
    const c = Math.cos(a), s = -Math.sin(a), T = [s, 0, -c], p = (q, t, h = 0) => [c * q + T[0] * t, y + h, s * q + T[2] * t];
    k.rod(p(r - 0.7, 0), p(r + 1.1, 0), 0.34, { seg: 7, paint: 'dark' });
    k.rod(p(r + 1.1, -0.85), p(r + 1.1, 0.85), 0.32, { seg: 7, paint: 'body' });
    for (const t of [-0.75, 0.75]) {
      k.rod(p(r + 1.1, t), p(r + 1.1 + tines, t), 0.27, { r1: 0.17, seg: 7, paint: 'flesh' });
      k.rod(p(r + 0.9 + tines, t), p(r + 1.4 + tines, t), 0.24, { seg: 7, paint: 'accent' });
    }
  }
  upright(k, () => armoured(k, [[y - 1.35, 2.2, 'dark'], [y - 1.0, 3.3, 'body'], [y + 1.0, 3.3, 'dark'], [y + 1.35, 2.2]], { outline: (q) => poly(n, q, at * 0.31), long: 1.0, salt: at }));
}

/** The mast: a pipe in a four-sided lattice. */
function mast(k) {
  upright(k, () => k.drum([0, 0], [[-17.5, 0.75, 0.75, 'patch'], [21.8, 0.75, 0.75, 'dark']], { seg: 10, both: false }));
  truss(k, [0, -17.5, 0], [0, 21.8, 0], 2.5, { r: 0.2, bays: 22 });
}

/** The armoured collars between the discs, each a different work, the lattice showing between. */
function collars(k) {
  const house = (y, r, h, salt) => upright(k, () => armoured(k, [[y - h, r * 0.66, 'dark'], [y - h * 0.65, r, 'patch'], [y - h * 0.12, r * 0.86, 'soot'], [y + h * 0.12, r, 'patch'], [y + h * 0.65, r, 'dark'], [y + h, r * 0.66]], { outline: (q) => poly(8, q), long: 1.0, salt }));
  house(-7.3, 3.4, 1.4, 1);
  for (let i = 0; i < 4; i++) { const a = i * 90 * DEG + 45 * DEG; gunBlock(k, around(a, 3.15, -7.0), around(a, 1, 0), [0, 1, 0], 0.85); }
  house(1.2, 2.5, 0.9, 2);
  for (let i = 0; i < 4; i++) { const a = i * 90 * DEG; tank(k, around(a, 2.9, -0.2), around(a, 2.9, 2.9), 0.75, i % 2 ? 'body' : 'flesh'); }
  house(9.0, 2.9, 1.1, 3);
  for (let i = 0; i < 4; i++) { const a = i * 90 * DEG + 45 * DEG; gunBlock(k, around(a, 2.65, 9.0), around(a, 1, 0), [0, 1, 0], 0.72); }
  house(16.3, 2.3, 0.9, 4);
  for (const a of [20, 160, 260]) dishlet(k, around(a * DEG, 2.2, 16.3), around(a * DEG, 1, 0.3), 1.35);
}

/** The head: a docking collar and aerials. */
function head(k) {
  upright(k, () => armoured(k, [[21.6, 1.6, 'dark'], [22.0, 2.3, 'patch'], [23.6, 1.9, 'dark'], [24.0, 1.2]], { outline: (q) => poly(8, q), long: 0.9 }));
  collar(k, [0, 23.9, 0], [0, 1, 0], 1.5);
  antenna(k, [1.3, 23.5, 0], [1.9, 28.6, 0], { r: 0.12, wide: 0.9 });
  antenna(k, [-1.3, 23.5, 0], [-1.6, 27.0, 0], { r: 0.11, wide: 0.65, bars: 2 });
  for (const [a, r] of [[250, 1.2], [110, 0.9]]) dishlet(k, around(a * DEG, 2.0, 22.8), around(a * DEG, 1, 0.5), r);
}

/** The foot: the counterweight, tanks round it, the wings out from it. */
function foot(k) {
  upright(k, () => armoured(k, [[-24.0, 1.8, 'dark'], [-23.2, 3.6, 'patch'], [-21.2, 5.0, 'soot'], [-20.7, 5.0, 'patch'], [-18.4, 4.6, 'dark'], [-17.4, 3.0, 'dark'], [-16.6, 2.2]], { outline: (q) => poly(8, q), long: 1.5, plate: 0.14, salt: 5 }));
  for (let i = 0; i < 6; i++) {
    const a = i * (TAU / 6) + 30 * DEG;
    tank(k, around(a, 5.2, -22.6), around(a, 5.2, -17.8), 1.2, i % 2 ? 'flesh' : 'body');
    for (const y of [-21.6, -19.0]) k.rod(around(a, 3.8, y), around(a, 4.7, y), 0.26, { seg: 6, paint: 'dark' });
  }
  collar(k, [0, -23.9, 0], [0, -1, 0], 2.0);
  antenna(k, [2.2, -23.4, 0], [3.4, -28.0, 0], { r: 0.11, wide: 0.7, bars: 2 });
  for (const x of [1, -1]) {
    truss(k, [x * 4.4, -20.0, 0], [x * 19.6, -20.0, 0], 0.95, { r: 0.14 });
    for (const y of [-19.4, -25.6]) solar(k, [x > 0 ? 8.6 : -19.6, y, 0], [1, 0, 0], [0, 1, 0], 11.0, 5.0, 5, 2, { salt: x * 5 + y });
    for (const at of [9.4, 18.8]) k.rod([x * at, -25.5, 0], [x * at, -14.5, 0], 0.16, { seg: 6, paint: 'dark' });
    k.rod([x * 2.6, -17.0, 0], [x * 12.0, -19.7, 0], 0.11, { seg: 4, paint: 'metal' });
  }
}

export function stack(k, open) {
  mast(k);
  DISCS.forEach((d, i) => disc(k, d, i, open));
  collars(k);
  head(k);
  foot(k);
}
export { DISCS };
