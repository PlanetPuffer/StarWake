// What a satellite is built of (satellites.js), drawn into the ship kit: plated drums with lit rooms, a ribbed dish, sails that fold leaf on leaf, berths with two
// jaws, guns that turn, the great gun in its yoke. -z ahead, +y up, away from the planet. Each is drawn on a rig: where things stand, and hinges that turn with it.
import { GREAT, greatDrop } from '../satplan.js';
import { Euler, Matrix4, Vector3 } from 'three';
import { TAU, beam, block, cross, faces, ngon, pipe, plate, solid, stack, stand, sub, unit } from './groundparts.js';
import { hash } from './growparts.js';

/** The point `r` out at angle `a` (0 ahead, round to the right), `y` up. */
export const polar = (a, r, y = 0) => [Math.sin(a) * r, y, -Math.cos(a) * r];

/**
 * Kit `k` as the parts here are drawn on it. `stand` as groundparts.js's; `hinge(at, axis, angle, draw)` a moving part whose axis is told where it is drawn, `angle(state)`
 * how far it has turned and `back(state)` how far it has run along `along`; one with a `name` can come off (kit.js `move`). `broken`: what is drawn is a wreck (its lights are out, its plates scorched).
 */
export function createRig(k, { broken = false } = {}) {
  let turned = new Matrix4();
  const way = (v) => new Vector3(...v).transformDirection(turned).toArray();
  return {
    k, broken,
    stand(at, turn, draw) {
      const was = turned, [pitch = 0, yaw = 0, roll = 0] = turn;
      turned = was.clone().multiply(new Matrix4().makeRotationFromEuler(new Euler(pitch, yaw, roll, 'YXZ')));
      stand(k, at, turn, draw);
      turned = was;
    },
    hinge(at, axis, angle, draw, { along = null, back = null, name = null } = {}) {
      const a = way(axis), b = along && way(along), out = { turn: [0, 0, 0], ...(b && { slide: [0, 0, 0] }) };
      k.move(at, (s) => {
        const t = angle(s), d = b ? back(s) : 0;
        for (let i = 0; i < 3; i++) { out.turn[i] = a[i] * t; if (b) out.slide[i] = b[i] * d; }
        return out;
      }, draw, { far: true, name });
    },
  };
}

const TILES = ['body', 'body', 'patch', 'body', 'body', 'dark'];
/** Face `q` armoured: `nu` by `nv` plates in courses, each a little prouder or lower than the next, a few in another tone, fewer drawn cheap; on a wreck many are burnt and some gone. */
export function tiles(r, q, nu, nv, { rise = 0.08, salt = 0, accent = null } = {}) {
  const { k, broken } = r;
  if (!k.fine) { if (accent?.(0, 0)) plate(k, q, [0.08, 0.92], [0.08, 0.92], { rise, paint: broken ? 'soot' : 'accent' }); return; }
  for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) {
    const h = hash(salt + u * 3.1, v * 7.7 + salt), off = v % 2 && nu > 1 ? 0.18 / nu : 0;
    if (broken && h > 0.86) continue;
    const paint = broken && hash(h * 91, salt) > 0.42 ? 'soot' : accent?.(u, v) ? 'accent' : TILES[Math.floor(h * TILES.length)];
    plate(k, q, [Math.max(0.03, u / nu + off + 0.015), Math.min(0.97, (u + 1) / nu + off - 0.015)], [v / nv + 0.03, (v + 1) / nv - 0.03], { rise: rise * (0.6 + 0.8 * h), paint });
  }
}
/** A flat pane a hair over face `q`, from u0 to u1 along it and v0 to v1 across: a window, or a sail's glass, whose edges nobody sees. */
export function pane(k, q, [u0, u1], [v0, v1], paint, rise = 0.03) {
  const n = unit(cross(sub(q[1], q[0]), sub(q[2], q[0]))), at = (u, v) => [0, 1, 2].map((i) => (q[0][i] * (1 - u) + q[1][i] * u) * (1 - v) + (q[3][i] * (1 - u) + q[2][i] * u) * v + n[i] * rise);
  faces(k, [[at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)]], paint);
}
/** A row of lit windows on face `q`, `n` of them, each in its frame. */
function windows(k, q, n = 3, [v0, v1] = [0.26, 0.74]) {
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, w = 0.3 / n; pane(k, q, [u - w, u + w], [v0, v1], 'lamp'); }
  if (k.fine) for (const [a, b] of [[0.02, v0 - 0.1], [v1 + 0.1, 0.98]]) if (b - a > 0.05) plate(k, q, [0.02, 0.98], [a, b], { rise: 0.07, paint: 'metal' });
}

/** A drum of `n` sides through `rows` of [y, radius], plated where it is tall enough; the rows `lit` are windows. */
export function drum(r, rows, { n = 8, lit = [], accent = null, nu = 2, tile = 0.62, ends = ['dark', 'patch'], salt = 0 } = {}) {
  const { k } = r, s = stack(k, rows.map(([y, q]) => [y, ngon(n, q)]), { paint: (b) => (lit.includes(b) ? 'dark' : 'body'), ends });
  for (let b = 0; b < rows.length - 1; b++) {
    const tall = Math.hypot(rows[b + 1][0] - rows[b][0], rows[b + 1][1] - rows[b][1]);
    for (let i = 0; i < n; i++) {
      if (lit.includes(b)) windows(k, s.face(b, i), 3);
      else if (tall > 0.42) tiles(r, s.face(b, i), nu, Math.max(1, Math.round(tall / tile)), { salt: salt + b * 9 + i, accent: accent && ((u, v) => accent(b, i, u, v)) });
    }
  }
  return s;
}
/** A band round the upright axis at `y`, `q` out, `h` high and `t` proud. */
export const band = (k, y, q, h, t = 0.1, { n = 8, paint = 'dark' } = {}) => stack(k, [[y - h / 2, ngon(n, q)], [y - h / 2 + t * 0.6, ngon(n, q + t)], [y + h / 2 - t * 0.6, ngon(n, q + t)], [y + h / 2, ngon(n, q)]], { paint, ends: [null, null] });

/**
 * A dish of `q`, its back at `at` on a mast, looking along `turn` (pitch, yaw) from straight up, and all of it turning round the mast by the state's `dish`: petals on a ribbed cup, a lit ring in
 * its heart (in paint `ring`), its horn on four booms. `lost`: the petals torn off a wreck's; `name`: what it is called, where it can be shot off.
 */
export function dish(r, at, turn, q, { deep = 0.3, n = 12, lost = [], name = null, ring = 'lamp' } = {}) {
  const { k } = r, fine = k.fine, sides = fine ? 16 : 8;
  r.hinge(at, [0, 1, 0], (s) => s.dish, () => {
    stack(k, [[at[1] - 0.34 * q, ngon(8, q * 0.2)], [at[1] - 0.2 * q, ngon(8, q * 0.26)], [at[1] - 0.02 * q, ngon(8, q * 0.2)]], { paint: (b) => (b ? 'metal' : 'dark'), ends: ['dark', 'dark'] });
    r.stand(at, turn, () => {
      const up = (x) => q * deep * x * x, wide = (TAU / n) * 0.47;
      solid(k, [[0.1, -0.2], [0.36, -0.12], [0.42, 0.02], [0.4, 0.1], [0.26, 0.07], [0.18, 0.06], [0.1, 0.05]].map(([d, y]) => ngon(sides, d * q).map(([x, z]) => [x, y * q, z])), { turned: true, ends: ['dark', 'dark'], paint: (b) => (b < 2 ? 'body' : b === 4 ? ring : b === 5 ? 'dark' : 'metal') });
      for (let i = 0; i < n; i++) {
        if (lost.includes(i)) continue;
        const a = (i / n) * TAU, row = (x, y, half) => [-1, 1].map((u) => polar(a + u * half, x * q, up(x) + y * q)), xs = [[0.34, 0.92], [0.62, 0.98], [0.9, 1], [1.02, 0.84]];
        const top = xs.map(([x, w]) => row(x, 0.025, wide * w)), low = xs.map(([x, w]) => row(x, -0.035, wide * w));
        for (let j = 0; j < 3; j++) solid(k, [[...low[j], ...low[j + 1].toReversed()], [...top[j], ...top[j + 1].toReversed()]], { paint: j === 2 ? 'accent' : 'body', ends: [j === 2 ? 'accent' : 'patch', j === 2 ? 'accent' : i % 3 ? 'patch' : 'metal'] });
        if (!fine) continue;
        // A rib down its back, and a raised one up its face to a stud at the rim.
        beam(k, [polar(a, q * 0.3, -0.1 * q), polar(a, q * 0.62, up(0.62) - 0.07 * q), polar(a, q * 0.95, up(0.95) - 0.05 * q)], [[0.05 * q, 0.09 * q], [0.04 * q, 0.07 * q], [0.03 * q, 0.04 * q]], { paint: 'dark', side: [Math.cos(a), 0, Math.sin(a)] });
        beam(k, [polar(a, q * 0.38, up(0.38) + 0.035 * q), polar(a, q * 0.86, up(0.86) + 0.03 * q)], [[0.03 * q, 0.03 * q], [0.02 * q, 0.02 * q]], { paint: 'metal', side: [Math.cos(a), 0, Math.sin(a)] });
        if (i % 3 === 0) r.stand(polar(a, q * 1.0, up(1.0) + 0.02 * q), [0, -a, 0], () => block(k, [0.09 * q, 0.06 * q, 0.07 * q], [0, 0, 0], { paint: 'lamp' }));
      }
      if (fine) for (const [x, y] of [[0.52, 0.02], [0.74, 0.02]]) { // hoops that hold its petals together behind
        for (let i = 0; i < n; i++) if (!lost.includes(i) && !lost.includes((i + 1) % n)) { const p = (j) => polar((j / n) * TAU, x * q, up(x) - (0.035 + y) * q); pipe(k, p(i), p(i + 1), 0.018 * q, { n: 4, paint: 'metal', ends: [true, true] }); }
      }
      for (const a of fine ? [0, Math.PI / 2, Math.PI, -Math.PI / 2] : [Math.PI]) if (!lost.includes(Math.round((a / TAU) * n + n) % n)) beam(k, [polar(a, q * 0.8, up(0.8)), polar(a, q * 0.55, q * 0.5), polar(a, q * 0.05, q * 0.68)], [[0.06 * q, 0.05 * q], [0.045 * q, 0.04 * q], [0.04 * q, 0.04 * q]], { paint: 'metal', side: [Math.cos(a), 0, Math.sin(a)] });
      stack(k, [[q * 0.52, ngon(sides, q * 0.08)], [q * 0.58, ngon(sides, q * 0.14)], [q * 0.76, ngon(sides, q * 0.12)], [q * 0.84, ngon(sides, q * 0.06)]], { paint: (b) => (b === 1 ? 'accent' : 'body'), ends: ['lamp', 'metal'] });
      if (fine) pipe(k, [0, q * 0.82, 0], [0, q * 1.02, 0], 0.02 * q, { n: 5, paint: 'metal' });
      stack(k, [[-0.42 * q, ngon(8, q * 0.12)], [-0.12 * q, ngon(8, q * 0.24)]], { paint: 'dark' });
    });
  }, { name });
}

const SHUT = 3.02, SAIL_THICK = 0.13; // radians a leaf folds back on the one before it; half a leaf's thickness
/**
 * A sail of three sun panels out along +x from `at`, `long` by `wide`, turned by `turn`: folded (`s.fold` 1) the second lies back on the first and the third on that. `leaves`: how many a wreck has left.
 */
export function sail(r, at, turn, long, wide, { leaves = 3 } = {}) {
  const { k } = r, L = long / 3, root = long * 0.05;
  const leaf = (i) => {
    const x0 = i * L + (i ? 0.16 : root), x1 = (i + 1) * L - 0.16, w = (x) => (wide / 2) * (1 - 0.2 * (x / long)), T = SAIL_THICK;
    const f = (y) => [[x0, y, -w(x0)], [x1, y, -w(x1)], [x1, y, w(x1)], [x0, y, w(x0)]];
    solid(k, [f(-T), f(T)], { paint: 'body', ends: ['body', 'body'] });
    for (const y of [T, -T]) {
      const q = y > 0 ? f(y).toReversed() : f(y);
      for (const [v0, v1] of [[0.05, 0.46], [0.54, 0.95]]) {
        if (!k.fine) { pane(k, q, [0.06, 0.94], [v0, v1], 'glass'); continue; }
        for (let u = 0; u < 3; u++) if (!r.broken || hash(i * 5 + u, v0 * 9 + y) > 0.4) pane(k, q, [0.05 + u * 0.305, 0.05 + u * 0.305 + 0.285], [v0, v1], 'glass');
      }
      if (k.fine) plate(k, q, [0.02, 0.98], [0.475, 0.525], { rise: 0.06, paint: 'dark' }); // the spar that shows between its two halves
    }
    if (k.fine) for (const e of [-1, 1]) block(k, [0.18, 0.1, 0.18], [x1 - 0.22, T, e * (w(x1) - 0.2)], { paint: i === 2 ? 'lamp' : 'metal' });
  };
  // A hinge between two leaves: knuckles on the one, the pin through them and the other's tongues.
  const knuckles = (x, y) => { for (const z of [-0.3, 0.3]) pipe(k, [x, y, z * wide - 0.2], [x, y, z * wide + 0.2], 0.2, { n: 6, paint: 'dark', ends: [true, true] }); };
  const tongues = (x, y, way) => { for (const z of [-0.3, 0.3]) block(k, [0.42, 0.16, 0.3], [x + way * 0.2, y - 0.08, z * wide], { paint: 'metal' }); };
  r.stand(at, turn, () => {
    beam(k, [[-0.4, 0, 0], [root + 0.3, 0, 0]], [[0.6, 0.6], [0.4, 0.22]], { paint: 'dark', side: [0, 0, 1] });
    leaf(0);
    knuckles(L, SAIL_THICK); tongues(L, SAIL_THICK * 0.5, -1);
    if (leaves < 2) return;
    r.hinge([L, SAIL_THICK, 0], [0, 0, 1], (s) => s.fold * SHUT, () => {
      tongues(L, SAIL_THICK * 0.5, 1);
      leaf(1);
      knuckles(2 * L, -SAIL_THICK); tongues(2 * L, -SAIL_THICK * 0.5, -1);
      if (leaves < 3) return;
      r.hinge([2 * L, -SAIL_THICK, 0], [0, 0, 1], (s) => -s.fold * SHUT, () => { tongues(2 * L, -SAIL_THICK * 0.5, 1); leaf(2); });
    });
  });
}

/** Gun `i` of the state's `guns`: a turret of two barrels on `at` (its foot), its top along `turn`, `s` its size; its house turns, and with `lifts` its barrels lift. */
export function turret(r, i, at, turn, s = 1, { up = 0.35, lifts = true, name = null } = {}) {
  const { k } = r, fine = k.fine, seg = fine ? 8 : 6;
  r.stand(at, turn, () => {
    stack(k, [[-0.1 * s, ngon(10, 1.15 * s)], [0.22 * s, ngon(10, 1.1 * s)], [0.32 * s, ngon(10, 0.95 * s)]], { paint: 'dark', ends: [null, 'metal'] });
    r.hinge([0, 0.3 * s, 0], [0, 1, 0], (st) => st.guns[i].yaw, () => r.stand([0, 0.3 * s, 0], [0, 0, 0], () => {
      const house = solid(k, [-0.86, 0.86].map((x) => [[-0.95, 0], [-0.7, 0.66], [0.15, 0.95], [0.95, 0.78], [1.05, 0]].map(([z, y]) => [x * s * (y > 0.7 ? 0.82 : 1), y * s, z * s])), { paint: (b, j) => (j === 2 ? 'accent' : 'body'), ends: ['patch', 'patch'] });
      if (fine) {
        tiles(r, house.face(0, 1), 2, 1, { rise: 0.05 * s, salt: i }); tiles(r, house.face(0, 2), 2, 1, { rise: 0.05 * s, salt: i + 5, accent: () => true });
        for (const x of [-1, 1]) { block(k, [0.1 * s, 0.34 * s, 0.9 * s], [x * 0.88 * s, 0.14 * s, 0.1 * s], { paint: 'patch' }); block(k, [0.12 * s, 0.1 * s, 0.24 * s], [x * 0.9 * s, 0.26 * s, 0.1 * s], { paint: 'lamp' }); }
        stack(k, [[0.82 * s, ngon(8, 0.2 * s)], [1.06 * s, ngon(8, 0.2 * s)], [1.12 * s, ngon(8, 0.12 * s)]].map(([y, l]) => [y, l.map(([x, z]) => [x + 0.36 * s, z + 0.55 * s])]), { paint: 'metal', ends: [null, 'dark'] }); // its hatch
      }
      const barrels = () => r.stand([0, 0.42 * s, -0.5 * s], [up, 0, 0], () => {
        pipe(k, [-0.7 * s, 0, 0], [0.7 * s, 0, 0], 0.26 * s, { n: seg, paint: 'dark', ends: [true, true] });
        for (const x of [-0.4, 0.4]) {
          pipe(k, [x * s, 0, 0.1 * s], [x * s, 0, -1.1 * s], 0.24 * s, { n: seg, paint: 'dark', ends: [true, true] });
          pipe(k, [x * s, 0, -1.1 * s], [x * s, 0, -2.3 * s], 0.15 * s, { n: seg, paint: 'metal' });
          pipe(k, [x * s, 0, -2.2 * s], [x * s, 0, -2.6 * s], 0.22 * s, { n: seg, paint: 'accent', ends: [true, true], cap: 'soot' });
          if (fine) for (const z of [-1.35, -1.6, -1.85]) pipe(k, [x * s, 0, z * s], [x * s, 0, (z - 0.1) * s], 0.2 * s, { n: seg, paint: 'dark', ends: [true, true] });
        }
      });
      if (lifts) r.hinge([0, 0.42 * s, -0.5 * s], [1, 0, 0], (st) => st.guns[i].pitch, barrels, { along: [0, 0, 1], back: (st) => 0.3 * s * st.guns[i].kick });
      else barrels();
    }), { name });
  });
}

/** A box of missiles standing on `at`, its lids up along `turn`; `cols` by 2 cells. */
export function rack(r, at, turn, s = 1, cols = 3) {
  const { k } = r;
  r.stand(at, turn, () => {
    const w = cols * 0.62 * s, d = 1.35 * s, h = 0.95 * s;
    const box = solid(k, [[0, 1.06], [h * 0.8, 1], [h, 0.9]].map(([y, q]) => [[-w / 2 * q, y, -d / 2 * q], [w / 2 * q, y, -d / 2 * q], [w / 2 * q, y, d / 2 * q], [-w / 2 * q, y, d / 2 * q]]), { paint: 'patch', ends: [null, 'dark'] });
    if (k.fine) for (const j of [0, 2]) plate(k, box.face(0, j), [0.08, 0.92], [0.2, 0.8], { rise: 0.05 * s, paint: 'body' });
    for (let i = 0; i < cols; i++) for (const z of [-0.29, 0.29]) {
      const x = (i - (cols - 1) / 2) * 0.56 * s, ring = (q) => ngon(k.fine ? 7 : 5, q * s).map(([a, c]) => [a + x, c + z * s]);
      stack(k, [[h - 0.02, ring(0.24)], [h + 0.07 * s, ring(0.2)]], { paint: 'metal', ends: [null, 'accent'] });
    }
  });
}

/** Where berth `i`'s jaws stand for the state: 0 open for a ship, 1 shut on it. */
const JAWS = ['jaw0', 'jaw1', 'jaw2', 'jaw3'];
const OPEN = -0.32; // radians a jaw stands out
/** Repair berth `i` out along -z from `at`: an arm to a lit cradle, two jaws hinged on it that shut on a ship, a lamp run along each. `jaws`: which a wreck still has (-1 left, 1 right); `shuts`: radians they shut in. */
export function berth(r, i, at, turn, long = 2.2, s = 1, { jaws = [-1, 1], shuts = 0.2 } = {}) {
  const { k } = r, key = JAWS[i];
  r.stand(at, turn, () => {
    beam(k, [[0, 0, 0.5], [0, 0, -long]], [[0.75 * s, 0.6 * s], [0.6 * s, 0.45 * s]], { paint: 'patch', side: [1, 0, 0] });
    if (k.fine) for (const x of [-1, 1]) pipe(k, [x * 0.36 * s, 0.12 * s, 0.3], [x * 0.3 * s, 0.1 * s, -long], 0.08 * s, { n: 5, paint: 'metal' });
    block(k, [2.5 * s, 0.44 * s, 0.9 * s], [0, -0.22 * s, -long - 0.1 * s], { paint: 'dark' });
    if (k.fine) {
      block(k, [1.1 * s, 0.14 * s, 0.6 * s], [0, 0.22 * s, -long - 0.1 * s], { paint: 'metal' });
      for (const x of [-0.36, 0, 0.36]) block(k, [0.2 * s, 0.08 * s, 0.2 * s], [x * s, 0.36 * s, -long - 0.1 * s], { paint: 'lamp' });
      pipe(k, [0, 0, -long - 0.5 * s], [0, 0, -long - 0.95 * s], 0.2 * s, { n: 8, paint: 'metal' }); // what takes hold of its nose
      pipe(k, [0, 0, -long - 0.9 * s], [0, 0, -long - 1.05 * s], 0.3 * s, { n: 8, paint: 'accent', ends: [true, true] });
    }
    for (const x of jaws) {
      const pin = [x * 1.12 * s, 0, -long - 0.35 * s];
      r.hinge(pin, [0, 1, 0], (st) => x * (OPEN + (shuts - OPEN) * st[key]), () => {
        pipe(k, [pin[0], -0.36 * s, pin[2]], [pin[0], 0.36 * s, pin[2]], 0.26 * s, { n: 8, paint: 'metal', ends: [true, true] });
        beam(k, [pin, [x * 1.42 * s, 0, pin[2] - 0.85 * s], [x * 1.02 * s, 0, pin[2] - 2.0 * s]], [[0.4 * s, 0.56 * s], [0.42 * s, 0.56 * s], [0.24 * s, 0.38 * s]], { paint: 'body', side: [1, 0, 0] });
        r.stand([x * 1.26 * s, 0.26 * s, pin[2] - 0.42 * s], [0, -x * 0.34, 0], () => block(k, [0.13 * s, 0.1 * s, 0.6 * s], [0, 0, 0], { paint: 'lamp' }));
        if (k.fine) {
          block(k, [0.3 * s, 0.5 * s, 0.4 * s], [x * 1.0 * s, -0.25 * s, pin[2] - 1.85 * s], { paint: 'accent' }); // its pad
          pipe(k, [x * 1.5 * s, -0.12 * s, pin[2] - 0.7 * s], [x * 1.18 * s, -0.12 * s, pin[2] - 1.75 * s], 0.09 * s, { n: 5, paint: 'metal' });
        }
      });
    }
  });
}

/** One of the ships' own shield makers: a ribbed dome on a collar. */
export const emitter = (r, at, turn, s = 1) => r.stand(at, turn, () => {
  const { k } = r, n = k.fine ? 12 : 7;
  stack(k, [[-0.1 * s, ngon(n, 0.9 * s)], [0.25 * s, ngon(n, 0.82 * s)], [0.3 * s, ngon(n, 0.6 * s)], [0.62 * s, ngon(n, 0.5 * s)], [0.84 * s, ngon(n, 0.26 * s)]], { paint: (b) => (b === 0 ? 'dark' : b === 1 ? 'metal' : 'lamp'), ends: [null, 'metal'] });
  if (k.fine) for (let i = 0; i < 4; i++) { const a = ((i + 0.5) / 4) * TAU; beam(k, [polar(a, 0.7 * s, 0.2 * s), polar(a, 0.62 * s, 0.6 * s), polar(a, 0.2 * s, 0.94 * s)], [[0.12 * s, 0.1 * s]], { paint: 'dark', side: [Math.cos(a), 0, Math.sin(a)] }); }
});

/** The great gun's barrel, its trunnions at the origin, `long` along -z: a breech house, a slotted barrel with coils, a crowned mouth. `snapped`: it ends in the middle of its coils. */
function greatBarrel(r, long, s, snapped) {
  const { k } = r, fine = k.fine, N = fine ? 12 : 8;
  const ring = (z, q) => Array.from({ length: N }, (_, i) => { const a = ((i + 0.5) / N) * TAU; return [Math.sin(a) * q * s, Math.cos(a) * q * s, z]; });
  const tube = (rows, o) => solid(k, rows.map(([z, q]) => ring(z, q)), { ends: ['dark', 'dark'], ...o });
  const h = tube([[2.9, 1.0], [2.4, 1.6], [0.2, 1.8], [-1.6, 1.8], [-2.4, 1.35]], { paint: (b) => (b === 1 ? 'dark' : 'body') });
  for (let i = 0; i < N; i++) { tiles(r, h.face(2, i), 1, 2, { salt: i, rise: 0.07 }); if (i % 2) plate(k, h.face(1, i), [0.2, 0.8], [0.12, 0.9], { rise: 0.22, paint: 'metal' }); else if (fine) plate(k, h.face(1, i), [0.3, 0.7], [0.3, 0.7], { rise: 0.1, paint: 'heat' }); }
  if (fine) { tube([[3.15, 0.4], [2.85, 0.55]], { paint: 'metal' }); for (const x of [-0.5, 0.5]) pipe(k, [x * s, 0.4 * s, 2.8], [x * s, 0.4 * s, 3.2], 0.16 * s, { n: 6, paint: 'metal' }); }
  tube([[-2.0, 1.02], [-long * 0.62, 0.9]], { paint: 'dark' });
  for (let i = 0; i < 4; i++) { const z = -3.1 - i * ((long * 0.62 - 3.4) / 3.4); tube([[z + 0.38, 1.12], [z + 0.24, 1.32], [z - 0.24, 1.32], [z - 0.38, 1.12]], { paint: i % 2 ? 'body' : 'accent' }); if (fine) tube([[z - 0.62, 0.98], [z - 0.66, 1.06], [z - 0.8, 1.06], [z - 0.84, 0.98]], { paint: 'heat' }); }
  for (const [x, y] of [[-1, 0.75], [1, 0.75], [0, -1.25]]) { // the rams it runs back on
    const at = (z) => [x * 1.18 * s, y * 1.05 * s, z];
    pipe(k, at(-1.4), at(-long * 0.42), 0.32 * s, { n: 7, paint: 'patch' });
    pipe(k, at(-long * 0.42), at(-long * 0.6), 0.18 * s, { n: 6, paint: 'metal' });
  }
  tube([[-long * 0.57, 1.0], [-long * 0.59, 1.5], [-long * 0.62, 1.5], [-long * 0.64, 0.9]], { paint: 'body' });
  if (snapped) return;
  const thin = tube([[-long * 0.6, 0.72], [-long + 1.2, 0.66]], { paint: 'metal' });
  if (fine) for (let i = 0; i < N; i += 2) plate(k, thin.face(0, i), [0.2, 0.8], [0.12, 0.88], { rise: 0.1, paint: 'dark' }); // fins down its length
  solid(k, [[-long + 1.4, 0.7], [-long + 1.2, 1.12], [-long - 0.4, 1.2], [-long - 0.4, 0.8], [-long + 0.6, 0.62]].map(([z, q]) => ring(z, q)), { bore: [3], paint: (b) => (b === 1 ? 'accent' : b === 3 ? 'soot' : 'dark'), ends: ['dark', 'fire'] });
}
/** The great gun in its yoke, hung under `at`: the yoke turns all round (`s.greatTurn`), and the gun in it goes from level to straight down (`s.greatAim`); raised over level, the yoke is let down on a column out of the hull (satplan.js greatDrop). */
export function greatGun(r, at, long = 15, s = 1.05, { snapped = false } = {}) {
  const { k } = r, DROP = 4.3;
  stack(k, [[at[1] + 0.7, ngon(12, 1.7)], [at[1] + 0.1, ngon(12, 2.2)], [at[1] - 0.1, ngon(12, 2.2)]], { paint: 'dark', ends: ['dark', 'metal'] });
  r.hinge(at, [0, 1, 0], (st) => st.greatTurn, () => r.stand(at, [0, 0, 0], () => {
    pipe(k, [0, -0.2, 0], [0, greatDrop(-GREAT.up) + 0.4, 0], 1.1, { n: 10, paint: 'metal', ends: [true, true] }); // the column
    stack(k, [[-0.05, ngon(12, 2.0)], [-0.3, ngon(12, 2.5)], [-0.95, ngon(12, 2.3)]], { paint: 'body', ends: ['dark', 'dark'] });
    if (k.fine) for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * TAU; r.stand(polar(a, 2.36, -0.62), [0, -a, 0], () => block(k, [0.7, 0.26, 0.16], [0, -0.13, 0], { paint: i % 2 ? 'lamp' : 'metal' })); }
    for (const e of [1, -1]) {
      const cheek = beam(k, [[e * 1.6, -0.6, 0], [e * 2.7, -1.6, 0], [e * 2.7, -DROP - 0.6, 0]], [[1.0, 2.0], [0.9, 2.1], [0.7, 1.4]], { paint: 'body', side: [1, 0, 0] });
      for (const j of [0, 1, 2, 3]) tiles(r, cheek.face(1, j), 1, 3, { salt: j + e * 3, accent: (u, v) => v === 1 });
      pipe(k, [e * 2.3, -DROP, 0], [e * 3.4, -DROP, 0], 0.95, { n: 12, paint: 'accent', ends: [true, true], cap: 'metal' });
      pipe(k, [e * 3.35, -DROP, 0], [e * 3.5, -DROP, 0], 0.5, { n: 8, paint: 'dark', ends: [true, true], cap: 'lamp' });
    }
    r.hinge([0, -DROP, 0], [1, 0, 0], (st) => -st.greatAim, () => r.stand([0, -DROP, 0], [0, 0, 0], () => {
      pipe(k, [-2.45, 0, 0], [2.45, 0, 0], 0.7, { n: 10, paint: 'dark', ends: [true, true] }); // its trunnions
      greatBarrel(r, long, s, snapped);
    }), { along: [0, 0, 1], back: (st) => 0.5 * st.greatKick });
  }), { along: [0, -1, 0], back: (st) => greatDrop(st.greatAim) });
}
