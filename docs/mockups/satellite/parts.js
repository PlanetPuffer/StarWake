// What the satellites of this round share, drawn into the ship kit: 10 units of the world to one of the drawing's; -z ahead, +y up (away from the planet).
import { TAU, beam, block, faces, ngon, pipe, plate, solid, stack, stand } from '../../../src/gen/shipkit/groundparts.js';
import { dress } from '../sky-fortress/parts.js';

export { TAU, beam, block, dress, faces, ngon, pipe, plate, solid, stack, stand };
export const UNIT = 10;
/** The point `r` out at angle `a` (0 ahead, round to the right), `y` up. */
export const polar = (a, r, y = 0) => [Math.sin(a) * r, y, -Math.cos(a) * r];

/** A body turned about the upright axis, `rows` of [y, radius], `n` sided, its faces armoured where they are tall enough; `band` the row that is windows. */
export function body(k, rows, { n = 8, paint = 'body', band = null, paints, accent = null, nu = 2, tile = 0.9, ends = ['dark', 'patch'], salt = 0 } = {}) {
  const s = stack(k, rows.map(([y, r]) => [y, ngon(n, r)]), { paint: (b) => (b === band ? 'dark' : paint), ends });
  for (let b = 0; b < rows.length - 1; b++) {
    const tall = Math.hypot(rows[b + 1][0] - rows[b][0], rows[b + 1][1] - rows[b][1]);
    for (let i = 0; i < n; i++) {
      if (b === band) { for (const u of [0.12, 0.42, 0.72]) plate(k, s.face(b, i), [u, u + 0.17], [0.28, 0.72], { rise: 0.03, paint: 'lamp' }); continue; }
      if (tall > 0.5) dress(k, s.face(b, i), nu, Math.max(1, Math.round(tall / tile)), { rise: 0.08, salt: salt + b * 9 + i, ...(paints && { paints }), accent: accent && ((u, v) => accent(b, i, u, v)) });
    }
  }
  return s;
}

/** A dish of `r`, its back at `at`, looking along `turn` (pitch, yaw) from straight up: thick petals with gaps between them on a ribbed cup, a lit ring in its heart, its horn on one bent boom. */
export function dish(k, at, turn, r, { deep = 0.3, n = 9 } = {}) {
  stand(k, at, turn, () => {
    const up = (x) => r * deep * x * x, wide = (TAU / n) * 0.46;
    solid(k, [[0.1, -0.2], [0.36, -0.12], [0.42, 0.02], [0.4, 0.1], [0.3, 0.07], [0.1, 0.05]].map(([q, y]) => ngon(16, q * r).map(([x, z]) => [x, y * r, z])), { turned: true, ends: ['dark', 'dark'], paint: (b) => (b < 2 ? 'body' : b === 4 ? 'lamp' : 'metal') });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, row = (x, y, half) => [-1, 1].map((u) => polar(a + u * half, x * r, up(x) + y * r)), xs = [[0.34, 0.92], [0.62, 0.98], [0.9, 1], [1.02, 0.82]];
      const top = xs.map(([x, q]) => row(x, 0.03, wide * q)), low = xs.map(([x, q]) => row(x, -0.045, wide * q));
      for (let j = 0; j < 3; j++) {
        solid(k, [[...low[j], ...low[j + 1].toReversed()], [...top[j], ...top[j + 1].toReversed()]], { paint: j === 2 ? 'accent' : 'body', ends: [j === 2 ? 'accent' : 'patch', j === 2 ? 'accent' : i % 3 ? 'patch' : 'metal'] });
        }
      pipe(k, polar(a, r * 0.3, -0.1 * r), polar(a, r * 0.8, up(0.8) - 0.09 * r), 0.045 * r, { r1: 0.03 * r, n: 4, paint: 'dark' });
    }
    beam(k, [polar(Math.PI, r * 0.8, up(0.8)), polar(Math.PI, r * 0.62, r * 0.52), polar(Math.PI, r * 0.05, r * 0.72)], [[0.13 * r, 0.1 * r], [0.1 * r, 0.09 * r], [0.07 * r, 0.07 * r]], { paint: 'dark', side: [1, 0, 0] });
    stack(k, [[r * 0.54, ngon(10, r * 0.1)], [r * 0.6, ngon(10, r * 0.15)], [r * 0.8, ngon(10, r * 0.13)], [r * 0.86, ngon(10, r * 0.07)]], { paint: 'body', ends: ['lamp', 'metal'] });
    stack(k, [[-0.42 * r, ngon(8, r * 0.17)], [-0.12 * r, ngon(8, r * 0.24)]], { paint: 'dark' });
  });
}

/** A turret with two barrels on `at` (its foot), its top along `turn`; `s` its size (1: barrels 2.6 long), its guns raised by `up`. */
export function turret(k, at, turn, s = 1, { up = 0.25, yaw = 0, n = 2 } = {}) {
  stand(k, at, turn, () => {
    stack(k, [[-0.1 * s, ngon(10, 1.15 * s)], [0.22 * s, ngon(10, 1.1 * s)], [0.34 * s, ngon(10, 0.95 * s)]], { paint: 'dark', ends: [null, 'metal'] });
    stand(k, [0, 0.3 * s, 0], [0, yaw, 0], () => {
      solid(k, [-0.86, 0.86].map((x) => [[-0.95, 0], [-0.7, 0.66], [0.15, 0.95], [0.95, 0.78], [1.05, 0]].map(([z, y]) => [x * s * (y > 0.7 ? 0.82 : 1), y * s, z * s])), { paint: (b, j) => (j === 2 ? 'accent' : 'body'), ends: ['patch', 'patch'] });
      stand(k, [0, 0.42 * s, -0.6 * s], [up, 0, 0], () => {
        for (const x of n === 1 ? [0] : [-0.4, 0.4]) {
          pipe(k, [x * s, 0, 0.3 * s], [x * s, 0, -1.0 * s], 0.24 * s, { n: 8, paint: 'dark' });
          pipe(k, [x * s, 0, -1.0 * s], [x * s, 0, -2.3 * s], 0.15 * s, { n: 8, paint: 'metal' });
          pipe(k, [x * s, 0, -2.2 * s], [x * s, 0, -2.6 * s], 0.22 * s, { n: 8, paint: 'accent', ends: [true, true], cap: 'soot' });
        }
      });
    });
  });
}

/** A box of missiles standing on `at`, its lids up along `turn`; `cols` by 2 cells. */
export function rack(k, at, turn, s = 1, cols = 3) {
  stand(k, at, turn, () => {
    const w = cols * 0.62 * s, d = 1.35 * s, h = 0.95 * s;
    solid(k, [[0, 1.06], [h * 0.8, 1], [h, 0.9]].map(([y, q]) => [[-w / 2 * q, y, -d / 2 * q], [w / 2 * q, y, -d / 2 * q], [w / 2 * q, y, d / 2 * q], [-w / 2 * q, y, d / 2 * q]]), { paint: 'patch', ends: [null, 'dark'] });
    for (let i = 0; i < cols; i++) for (const z of [-0.29, 0.29]) {
      const x = (i - (cols - 1) / 2) * 0.56 * s;
      stack(k, [[h - 0.02, ngon(8, 0.22 * s).map(([a, c]) => [a + x, c + z * s])], [h + 0.07 * s, ngon(8, 0.22 * s).map(([a, c]) => [a + x, c + z * s])]], { paint: 'metal', ends: [null, 'accent'] });
    }
  });
}

