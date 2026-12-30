// B, the lopsided one: a long armoured wall with its gun deck on the right, the bridge and engines slung out on the left to
// answer it, and nothing but bare works between them.
import { BRONZE, DARK, RED, STEEL, armoured, beam, box, cabin, engine, hash, heavyGun, lights, panel, sec } from './parts.js';

/** The three shields the wall is made of: from where to where, how far out, how high over and under the gallery at either end, how far along its gun stands. */
export const SHIELDS = [
  { z: [-54, -18.6], x: 8.6, high: [2.2, 9.6], low: [2.4, 9], gun: -32 },
  { z: [-19.4, 17.4], x: 12.4, high: [11, 11], low: [10.6, 10.6], gun: -1 },
  { z: [16.6, 47], x: 9, high: [9, 4.4], low: [9.6, 3], gun: 29 },
];
export const ROOF = 2.6, FLOOR = -4;
/** One plate of a shield, over the gallery (`up`) or under it, its outer face leaning back from it: `h` how high at either end. */
const plate = ([z0, z1], x, h, up) => [[z0, h[0]], [z1, h[1]]].map(([z, q]) => [z, up ? [[x - 4, ROOF + q], [x + 3.4 - q * 0.22, ROOF + q], [x + 3.8, ROOF + q * 0.34], [x + 3.8, ROOF + 0.5], [x + 3.2, ROOF], [x - 4, ROOF]] : [[x - 4, FLOOR], [x + 3.2, FLOOR], [x + 3.8, FLOOR - 0.5], [x + 3.8, FLOOR - q * 0.34], [x + 3.4 - q * 0.22, FLOOR - q], [x - 4, FLOOR - q]]]);

export function lopsided(k) {
  // The wall: three shields that lap like scales, the gun gallery open right through them, to the sky behind. It is the side it shows you.
  SHIELDS.forEach(({ z, x, high, low, gun }, i) => {
    const mid = i === 1, of = mid ? RED : STEEL, dress = { faces: [0, 1, 2, 3, 4], across: 2, long: mid ? 6.4 : 5.4, of, small: 0.05, rise: 0.24, gone: 0.02 };
    const top = armoured(k, plate(z, x, high, true), { ...dress, salt: 4 + i * 9 }), foot = armoured(k, plate(z, x, low, false), { ...dress, salt: 21 + i * 9 });
    if (!mid) { const at = i ? [z[0] + 1.6, z[0] + 6] : [z[1] - 6, z[1] - 1.6]; for (const j of [1, 2]) { panel(k, top, j, at, [0.02, 0.98], { rise: 0.4, paint: 'accent' }); panel(k, foot, j + 1, at, [0.02, 0.98], { rise: 0.4, paint: 'accent' }); } }
    if (i === 0) for (const j of [1, 2]) { panel(k, top, j, [-45.6, -27], [0.03, 0.97], { rise: 0.46, paint: 'iron', cut: 0.1 }); if (j === 1) panel(k, top, j, [-45.6, -27], [0.2, 0.5], { rise: 0.54, paint: 'keen' }); } // a Compact warship's side, its blue band still on it
    for (let a = z[0] + 3, n = 0; a < z[1] - 3; a += 2.4, n++) if (hash(n, i) < 0.8) box(k, [0.8, 0.5, 1.3], [x - 2.6, ROOF - 0.15, a], 'vein', { cut: 0 }); // lamps under its roof
    for (const s of [1, -1]) { // the jambs either side of its gun, a stripe of yellow down each
      const j = gun + s * 9.4; box(k, [6.4, ROOF - FLOOR + 0.6, 5.4], [x, (ROOF + FLOOR) / 2, j], 'body', { cut: 0.5 }); box(k, [0.3, ROOF - FLOOR - 1.6, 3.4], [x + 3.2, (ROOF + FLOOR) / 2, j], 'dark', { cut: 0 });
      box(k, [0.3, ROOF - FLOOR + 0.2, 0.7], [x + 3.25, (ROOF + FLOOR) / 2, j - s * 2.1], 'mark', { cut: 0 });
    }
    const prize = i === 2; // a Hegemony cruiser's
    heavyGun(k, [x - 0.1, FLOOR + 0.7, gun], { r: 3.7, yaw: -0.62, aim: (s) => -(Math.PI / 2 - 0.62) * (s.aim ?? 0), of: prize ? BRONZE : STEEL, square: prize, trim: prize ? 'dark' : 'accent', name: `gun ${i + 1}`, long: 13, bore: 0.72, pitch: 0.02 });
  });

  // The other side: two engines one over the other, and the bridge before them, high enough to look over the wall.
  const X = -21, Y = 4;
  for (const [y, salt] of [[Y + 6, 61], [Y - 6, 83]]) engine(k, [X, y], [2, 47], 5.6, { salt, bare: 0.16 });
  beam(k, [X, Y, 6], [X, Y, 40], 2.4, 2.4, { of: DARK, small: 0.3, salt: 2 });
  const house = armoured(k, [[-17, sec(1.6, Y + 6.2, Y - 1.5, { hi: Y + 4.6, lo: Y, d: 0.7, x: X })], [-13, sec(3.6, Y + 10.2, Y - 4.2, { hi: Y + 7.6, lo: Y - 1.4, d: 0.7, x: X })], [0, sec(4.2, Y + 12.4, Y - 5, { hi: Y + 8.4, lo: Y - 2, d: 0.7, x: X })], [4, sec(4.2, Y + 12.4, Y - 5, { hi: Y + 8.4, lo: Y - 2, d: 0.7, x: X })]], { across: 2, long: 3.6, salt: 91, of: STEEL, small: 0.4 });
  for (const j of [1, 2, 6]) for (const u of [0.3, 0.65]) lights(k, house, j, u, [-12.4, 3], { gap: 1.2, wide: 0.75, tall: 0.4, off: 0.25, on: 0.75, salt: j + u * 9 });
  for (const x of [-2.1, 0, 2.1]) k.box([1.9, 1.4, 0.5], [X + x * 0.8, Y + 7.4, -15], { paint: 'vein', both: false, cut: 0.1, rot: [-0.6, 0, 0] });
  k.rod([X + 1.5, Y + 12.2, 1], [X + 1.5, Y + 16, 1.4], 0.16, { r1: 0.06, seg: 5, paint: 'metal' });

  // What holds the two together, and what lies bare between them: three arms, the fuel drums, a crew block.
  for (const [z, w, x] of [[-10.4, 2.1, 11], [19.6, 2.4, 8], [38.4, 2, 7.6]]) { beam(k, [X + 1.5, Y, z], [x, 0, z], w, w * 1.25, { of: RED, small: 0.25, salt: z + 40, across: 2 }); }
  for (const [y, z, l] of [[6, 27, 13], [-7.4, 27, 13], [-7.6, 5, 14]]) drum(k, [z > 20 ? 1.8 : 5.2, y, z], l);
  cabin(k, [4.6, 5, 13], [6, 5.4, 5], { salt: 3, rows: 2, on: 0.8, paint: 'body' });
  engine(k, [5.4, -0.7], [40, 57], 3.5, { salt: 7, bare: 0.1, hood: STEEL });
}
/** A great fuel drum strapped to the wall's bare back: what blows if you get round there. */
function drum(k, [x, y, z], l) {
  const r = 3.2; k.drum([x, y], [[z - l / 2, 0.02, 0.02, 'dark'], [z - l / 2, r * 0.7, r * 0.7, 'patch'], [z - l / 2 + 1.2, r, r, 'patch'], [z - 1.4, r, r, 'mark'], [z + 1.4, r, r, 'patch'], [z + l / 2 - 1.2, r, r, 'patch'], [z + l / 2, r * 0.7, r * 0.7, 'dark'], [z + l / 2, 0.02, 0.02, 'dark']], { seg: 18, both: false });
  for (const d of [-l * 0.28, l * 0.28]) k.drum([x, y], [[z + d - 0.4, r, r, 'dark'], [z + d - 0.4, r * 1.09, r * 1.09, 'dark'], [z + d + 0.4, r * 1.09, r * 1.09, 'dark'], [z + d + 0.4, r, r, 'dark']], { seg: 18, both: false });
}
