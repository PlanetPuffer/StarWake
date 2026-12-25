// Three redesigns of the Ironmaw (the owner chose the second, chosen.js), each a long warship whose whole bow opens (`s.act` 0 shut to 1 open):
// split top and bottom, split left and right, and in three plates round a round throat. Drawn with the ship kit; a unit
// is 10 of the world's, forward -z. The working parts are parts.js's, at places the sim's mounts could take.
import { BOTH, bridge, cell, disc, drive, engine, gear, hullOf, innards, lamp, loft, louvres, panel, plating, quads, railgun, ring, shear, skin, socket, throat, vent } from './parts.js';
import { version2 } from './chosen.js';

/** Where a turned disc's lips hold it: a lip above and one under, over the disc's inner part. `x0..x1(z)` out, from y `y0` to `y1`. */
function lips(k, side, zs, x0, y0, y1, paint = 'body') {
  for (const s of [1, -1]) {
    const secs = zs.map(([z, x1, thick = 1]) => {
      const lo = y0, hi = y0 + (y1 - y0) * thick;
      const o = [[x0, lo], [x1, lo], [x1, lo + (hi - lo) * 0.45], [x1 - 0.55, hi], [x0, hi]].map(([x, y]) => [side * x, s * y]);
      return [z, o];
    });
    const h = loft(k, secs, { paint: (j) => (j === 0 ? 'dark' : j === 1 ? 'metal' : paint) });
    for (let i = 1; i < zs.length - 1; i++) panel(k, h, 3, [zs[i][0] + 0.08, zs[i + 1]?.[0] - 0.08], [0.06, 0.94], { rise: 0.08, paint: i % 2 ? 'patch' : 'body' });
  }
}
// ---------- 1: the bow splits top and bottom; long and knife-like ---------------------------------------------------

export function version1(k) {
  const SHARE = [0.48, 0.4, 0.42, 0.45], G = 0.07;
  const H = hullOf(k, [[-4.4, 2.15, 2.25, 2.35], [0, 2.35, 2.45, 2.65], [7, 2.3, 2.45, 2.55], [11.2, 1.8, 1.75, 1.85]], SHARE, { paint: () => 'patch', ends: ['soot', 'dark'] });
  skin(k, H, [[-4.3, 1.9], [2.05, 8], [8.15, 11.1]], { salt: 3, faces: [0, 1, 3, 4] });
  skin(k, H, [[-4.3, -0.6], [8.2, 11.1]], { salt: 9, faces: [2], across: [1, 1, 1, 1, 1] });
  for (const j of BOTH[2]) { panel(k, H, j, [-0.5, 8.1], [0.04, 0.96], { rise: 0.03, paint: 'patch' }); louvres(k, H, j, [8.6, 10.2], [0.15, 0.85], 6); }
  for (const j of BOTH[1]) panel(k, H, j, [2.3, 7.4], [0.62, 0.82], { rise: 0.12, paint: 'accent' });
  for (const s of [1, -1]) drive(k, [s * 2.55, -0.15, 0.6], [s * 2.6, -0.5, -2.9]);
  drive(k, [2.5, 0.95, 6.4], [2.55, 0.95, 1.6], 0.14);
  throat(k, [0, 0, -4.4], 1.6, 1.75);

  // The upper bow: a long blade of a prow, hinged along the top of the throat.
  k.move([0, 2.15, -4.4], (s) => ({ turn: [0.31 * s.act, 0, 0] }), () => {
    const up = (w, t) => [[0, t], [0.48 * w, t], [w, 0.4 * t], [w, G], [0, G], [-w, G], [-w, 0.4 * t], [-0.48 * w, t]];
    const U = loft(k, [[-16, up(0.08, 0.36)], [-13.6, up(0.7, 0.95)], [-9, up(1.7, 1.9)], [-4.5, up(2.15, 2.25)]], { paint: (j) => (j === 3 || j === 4 ? 'soot' : 'patch') });
    for (const [j, a] of [[0, 1], [7, 1], [1, 2], [6, 2], [2, 1], [5, 1]]) plating(k, U, j, [-14.4, -4.6], { across: a, salt: j + 20, long: 2.4 });
    for (const j of [2, 5]) { panel(k, U, j, [-13, -9.4], [0.42, 0.56], { rise: 0.14, paint: 'soot' }); }
    for (const s of [1, -1]) shear(k, [s * 0.1, G - 0.14, -15.5], [s * 2.0, G - 0.14, -4.7], [0.34, 0.34], 2);
    innards(k, (u, z) => { const w = Math.min(2.15, 0.08 + (z + 16) * 0.23); return [(u - 0.5) * 1.7 * w, G, z]; }, [0, -1, 0], [-13.4, -4.7]);
  }, { far: true });
  // The lower bow: a little shorter and blunter, so shut it reads as one stem with a seam down it.
  k.move([0, -2.2, -4.4], (s) => ({ turn: [-0.3 * s.act, 0, 0] }), () => {
    const low = (w, b) => [[0, -G], [w, -G], [w, -0.42 * b], [0.45 * w, -b], [0, -b], [-0.45 * w, -b], [-w, -0.42 * b], [-w, -G]];
    const L = loft(k, [[-14.4, low(0.12, 0.42)], [-12.2, low(0.95, 1.25)], [-8.5, low(1.75, 2.15)], [-4.5, low(2.15, 2.35)]], { paint: (j) => (j === 0 || j === 7 ? 'soot' : 'patch') });
    for (const [j, a] of [[1, 1], [6, 1], [2, 2], [5, 2], [3, 1], [4, 1]]) plating(k, L, j, [-13, -4.6], { across: a, salt: j + 40, long: 2.3 });
    for (const s of [1, -1]) shear(k, [s * 0.12, -G + 0.14, -14], [s * 2.0, -G + 0.14, -4.7], [0.34, 0.34], 2);
    innards(k, (u, z) => { const w = Math.min(2.15, 0.12 + (z + 14.4) * 0.27); return [(u - 0.5) * 1.7 * w, -G, z]; }, [0, 1, 0], [-12.2, -4.7]);
  }, { far: true });

  // The saws: on each flank at the root of the bow, toed out so their faces show from ahead, the upper part hooded.
  for (const s of [1, -1]) {
    const toe = 0.2, c = Math.cos(toe), n = Math.sin(toe), [ax, az] = [s * 2.7, -3.2];
    k.turned(([x, y, z]) => [ax + (x - ax) * c - s * (z - az) * n, y, az + (z - az) * c + s * (x - ax) * n], () => {
      disc(k, [ax, -0.5, az], [1, 0, 0], 3.0);
      // A guard under its after half: the disc runs in a slot between this and the hood.
      const guard = (z, low, x1 = 3.2) => [z, [[1.6, low], [x1 - 0.4, low], [x1, low * 0.8], [x1, -1.9], [1.6, -1.9]].map(([x, y]) => [s * x, y])];
      const g = loft(k, [guard(-3.4, -2.6), guard(-2.2, -3.8), guard(0.3, -3.5), guard(1.4, -2.2, 2.4)], { paint: (j) => (j === 4 ? 'soot' : 'patch') });
      for (const [a, b] of [[-1.3, 0.3]]) panel(k, g, 2, [a, b], [0.1, 0.9], { rise: 0.08, paint: 'body' });
      const hood = (z, top, x1 = 3.55) => [z, [[2.3, 0.1], [x1, 0.1], [x1, top * 0.7], [x1 - 0.55, top], [2.3, top]].map(([x, y]) => [s * x, y])];
      const h = loft(k, [hood(-5.8, 1.2), hood(-4.3, 2.55), hood(-2.0, 2.6), hood(0.2, 2.0), hood(1.1, 1.0, 3.0)], { paint: (j) => (j === 0 ? 'soot' : 'body') });
      for (const [a, b] of [[-4.2, -2.1], [-1.9, 0.1]]) { panel(k, h, 1, [a, b], [0.1, 0.9], { rise: 0.08 }); panel(k, h, 2, [a, b], [0.12, 0.88], { rise: 0.07, paint: 'patch' }); }
      lamp(k, [0.06, 0.12, 0.4], [s * 3.6, 0.95, az]);
    });
    k.rod([s * 1.7, -0.5, -3.2], [s * 2.6, -0.5, -3.2], 0.8, { seg: 12, paint: 'dark' });
  }
  // Gears and the shock sockets, along the armoured side.
  for (const s of [1, -1]) { gear(k, [s * 2.36, -0.15, 1.2], [s, 0, 0]); socket(k, [s * 2.33, -0.05, 4.2], [s, 0, 0]); }
  gear(k, [2.3, -0.15, 7.1], [1, 0, 0]);
  socket(k, [0, 2.4, 8.2], [0, 1, 0]);
  // The back: a raised barbette for the gun, the cells in two rows behind it.
  k.hull([[-3.6, 0.9, 0.35, 0.2, 0, 2.45], [-2.6, 1.65, 0.75, 0.2, 0, 2.45], [0.2, 1.65, 0.75, 0.2, 0, 2.45], [1.2, 0.9, 0.35, 0.2, 0, 2.45]], { section: 'belt', paint: 'body' });
  railgun(k, [0, 3.2, -1.2], { long: 8.6 });
  for (const z of [2.4, 4.3, 6.2]) for (const x of [0.82, -0.82]) cell(k, [x, 2.45, z], { w: 0.95 });
  // A tall raked tower aft carries the bridge, and a keel blade answers it under the stern.
  k.fin([[0, -2.6], [2.7, -0.2], [2.7, 1.5], [0, 1.6]], 0.6, [0, 2.0, 9.6], 0, { paint: 'patch', both: false });
  bridge(k, [0, 3.9, 10.0], { s: 0.9 });
  k.fin([[0, -2.4], [2.0, 0.6], [2.0, 1.7], [0, 1.5]], 0.26, [0, -2.3, 8.0], -Math.PI, { paint: 'patch', both: false });
  for (const s of [1, -1]) engine(k, [s * 1.05, -0.1, 12.2], 0.92);
  for (const z of [0.5, 4.5]) vent(k, [z < 2 ? 0.4 : -0.4, -2.68, z], { w: 1.2, l: 2 });
}

// ---------- 3: the bow opens in three plates round a round throat; deep and tall ------------------------------------

const MID = -0.25; // the throat's height
export function version3(k) {
  const SHARE = [0.46, 0.3, 0.26, 0.34];
  const H = hullOf(k, [[-4, 3.3, 3.0, 3.6], [1, 3.45, 3.2, 5.0], [6.5, 3.2, 3.1, 5.7], [9, 2.9, 2.9, 5.0], [11.2, 2.3, 2.2, 2.9]], SHARE, { paint: () => 'patch', ends: ['soot', 'dark'] });
  skin(k, H, [[-3.9, 2.2], [2.35, 7.3], [7.45, 11.1]], { salt: 7, across: [1, 2, 2, 2, 1] });
  for (const j of BOTH[3]) louvres(k, H, j, [7.6, 10], [0.15, 0.85], 7);
  for (const j of BOTH[1]) panel(k, H, j, [2.5, 7.2], [0.55, 0.75], { rise: 0.12, paint: 'accent' });
  throat(k, [0, MID, -4], 2.0, 2.0, { ring: 'round' });

  // The three plates: top, and one each side below. Shut they are one faceted prow with three seams.
  const root = ring(3.3, 3.0, 3.6, SHARE);
  /** The hull's outline where a ray from the throat at `deg` leaves it. */
  const ray = (deg) => {
    const c = Math.cos((deg * Math.PI) / 180), n = Math.sin((deg * Math.PI) / 180);
    for (let i = 0; i < root.length; i++) {
      const [ax, ay] = root[i], [bx, by] = root[(i + 1) % root.length], dx = bx - ax, dy = by - ay, d = c * dy - n * dx;
      if (Math.abs(d) < 1e-9) continue;
      const t = (ax * dy - (ay - MID) * dx) / d, u = (ax * n - (ay - MID) * c) / d;
      if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) return [c * t, MID + n * t];
    }
    throw new Error(`no outline at ${deg}`);
  };
  for (const [mid, corners, salt] of [
    [90, [[31, null], [null, 2], [null, 1], [null, 0], [null, 9], [null, 8], [149, null]], 1],
    [210, [[151, null], [null, 8], [null, 7], [null, 6], [209, null], [240, null], [269, null]], 2],
    [330, [[271, null], [300, null], [331, null], [null, 4], [null, 3], [null, 2], [29, null]], 3],
  ]) {
    const outer = corners.map(([deg, i]) => (i === null ? ray(deg) : root[i]));
    const scaled = (f, g) => [...outer.map(([x, y]) => [x * f, MID + (y - MID) * f]), ...[...outer].reverse().map(([x, y]) => [x * f * g, MID + (y - MID) * f * g])];
    const a = (mid * Math.PI) / 180, out = [Math.cos(a), Math.sin(a)], far = mid === 90 ? 3.2 : 3.4;
    k.move([out[0] * far, MID + out[1] * far, -4], (s) => ({ turn: [Math.sin(a) * 0.46 * s.act, -Math.cos(a) * 0.46 * s.act, 0] }), () => {
      const secs = [[-13.2, scaled(0.14, 0.04)], [-11.4, scaled(0.5, 0.55)], [-8, scaled(0.9, 0.62)], [-4.1, scaled(1.0, 0.66)]], n = outer.length;
      const P = loft(k, secs, { ends: ['patch', 'dark'], paint: (j) => (j >= n && j < 2 * n - 1 ? 'soot' : j === n - 1 || j === 2 * n - 1 ? 'dark' : 'patch') });
      for (let j = 0; j < n - 1; j++) plating(k, P, j, [-11.3, -4.2], { across: 1, salt: salt * 13 + j, long: 2.8, edge: 0.03 });
      for (const [j, u] of [[0, 0.06], [n - 2, 0.94]]) shear(k, P.at(j, u, -11.8, 0.04), P.at(j, u, -4.3, 0.04), [0.26, 0.26], 2);
      // Inside: the middle of each inner face, a channel of heat into the throat under heavy ribs.
      for (let j = n + 1; j < 2 * n - 2; j += 1) {
        const q = (z0, z1, u0, u1, h) => [P.at(j, u0, z0, h), P.at(j, u1, z0, h), P.at(j, u1, z1, h), P.at(j, u0, z1, h)];
        if (Math.abs(j - (1.5 * n - 0.5)) <= 1) quads(k, [q(-11, -8, 0.43, 0.57, 0.05), q(-8, -4.3, 0.43, 0.57, 0.05)], 'vein');
        for (const z of [-10.2, -8.3, -6.4, -4.8]) panel(k, P, j, [z, z + 0.45], [0.04, 0.96], { rise: 0.2, paint: j % 2 ? 'patch' : 'dark' });
      }
    }, { far: true });
  }
  // The saws: standing out of the two upper shoulders, behind the top plate's seams, tipped to show their faces.
  for (const deg of [8, 172]) {
    const side = deg < 90 ? 1 : -1, lean = side * ((8 * Math.PI) / 180), c = Math.cos(lean), n = Math.sin(lean), tc = Math.cos(0.22), tn = Math.sin(0.22);
    k.turned(([x, y, z]) => {
      const [y1, z1] = [y * tc + (z + 0.7) * tn, -0.7 + (z + 0.7) * tc - y * tn];
      return [x * c - y1 * n, MID + x * n + y1 * c, z1];
    }, () => {
      disc(k, [side * 3.5, 0, -0.7], [0, 1, 0], 3.2);
      lips(k, side, [[-3.6, 3.3, 0.6], [-2.3, 4.1, 1], [0.9, 4.1, 1], [2.8, 3.2, 0.6]], 2.4, 0.22, 0.95, 'patch');
      lamp(k, [0.06, 0.14, 0.6], [side * 4.14, 0.38, -0.7]);
    });
  }
  // Flanks: the shock sockets forward and low, the gears behind the saws.
  for (const s of [1, -1]) { socket(k, [s * 3.38, -1.55, -1.0], [s, 0, 0]); gear(k, [s * 3.42, -0.4, 3.9], [s, 0, 0]); drive(k, [s * 3.55, -0.2, 3.3], [s * 3.6, 0.1, 1.2], 0.24); }
  gear(k, [3.26, -0.4, 6.7], [1, 0, 0]);
  socket(k, [0, 3.02, 8.2], [0, 1, 0]);
  k.hull([[-3.5, 0.9, 0.35, 0.2, 0, 3.2], [-2.5, 1.55, 0.75, 0.2, 0, 3.2], [0.3, 1.55, 0.75, 0.2, 0, 3.2], [1.2, 0.9, 0.35, 0.2, 0, 3.2]], { section: 'belt', paint: 'body' });
  railgun(k, [0, 3.95, -1.1], { long: 8.6 });
  for (const z of [2.5, 4.4, 6.3]) for (const x of [0.9, -0.9]) cell(k, [x, 3.16, z]);
  k.fin([[0, -2.0], [2.0, -0.5], [2.0, 1.3], [0, 1.7]], 1.3, [0, 2.5, 9.9], 0, { paint: 'patch', both: false });
  bridge(k, [0, 4.4, 10.0], { s: 1.0 });
  engine(k, [0, 0.7, 12.3], 1.1);
  for (const s of [1, -1]) engine(k, [s * 1.35, -1.9, 12.0], 1.1);
  for (const z of [0.5, 4.5]) vent(k, [z < 2 ? 0.3 : -0.3, z < 2 ? -4.9 : -5.45, z], { w: 1.4, l: 2 });
}

export const VERSIONS = { v1: version1, v2: version2, v3: version3 };
