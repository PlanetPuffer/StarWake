// What the two navies' sky fortresses are drawn of, into the ship kit: armour laid over a face, arcs, the plates over its core, its
// rockets' boxes, its flak and its fans. Lengths are the drawing's, UNIT of the world's to one; forward is -z, up +y. What works or
// can be shot off is a fitting, by its name (../warships/fittings.js); a `style` is the navy's own cut (index.js).
import { hypot3 } from '../../sim/hypot.js';
import { TAU, beam, block, cross, faces, into, loft, ngon, oct, pipe, solid, stack, stand, sub, unit } from '../shipkit/groundparts.js';
import { FORT } from '../fortplan.js';
import { hash } from '../warships/fittings.js';
import { SIDES, core, joint, plate } from '../walkers/shared.js';

/** The point `r` out from the upright axis at angle `a` (0 forward, round to the right), `y` up. */
export const polar = (a, r, y = 0, [cx, cy, cz] = [0, 0, 0]) => [cx + Math.sin(a) * r, cy + y, cz - Math.cos(a) * r];
/** Both halves of a section: `right` ([x, y], from the keel up) and its mirror image. */
export const both = (right) => [...right, ...right.map(([x, y]) => [-x, y]).reverse()];
/** An outline of `line`'s corners moved to (`x`, `z`), standing at `y`. */
export const level = (y, line, x = 0, z = 0) => [y, line.map(([a, b]) => [a + x, b + z])];

const span = (a, b) => hypot3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
/** Armour laid over face `q` as `style` lays it: plates of about one size whatever the face's, their lips lapped, their paint and rise their own. `accent(u, v)`: those in the navy's colour. */
export function dress(k, q, style, { size = 1, salt = 0, accent = null, rise = 1, most = 12, paints = style.quilt } = {}) {
  const [su, sv] = style.tile, wide = (span(q[0], q[1]) + span(q[3], q[2])) / 2, tall = (span(q[0], q[3]) + span(q[1], q[2])) / 2;
  if (wide < 0.3 || tall < 0.3) return;
  const nu = Math.min(most, Math.max(1, Math.round(wide / (su * size)))), nv = Math.min(most, Math.max(1, Math.round(tall / (sv * size)))), gu = style.gap / wide, gv = style.gap / tall;
  for (let v = 0; v < nv; v++) {
    const off = style.lapped && v % 2 && nu > 1 ? 0.5 / nu : 0;
    for (let u = off ? -1 : 0; u < nu; u++) {
      const a = Math.max(gu, u / nu + off + gu / 2), b = Math.min(1 - gu, (u + 1) / nu + off - gu / 2);
      if ((b - a) * wide < 0.24) continue;
      const h = hash(salt + u * 3.1, v * 7.7 + salt), lit = accent?.(u, v, nu, nv);
      plate(k, q, [a, b], [v / nv + gv * 0.7, (v + 1) / nv - gv * 0.7], { rise: style.rise * rise * (0.6 + 0.8 * h), slope: 0.05, paint: lit ? 'accent' : paints[Math.floor(h * paints.length)] });
    }
  }
}
/** Every side of solid `s` dressed, over its `bands` and its sides `over` picks. */
export function clad(k, s, style, { bands = null, over = () => true, accent = null, salt = 0, ...o } = {}) {
  for (let b = 0; b < s.rings.length - 1; b++) if (!bands || bands.includes(b)) for (let j = 0; j < s.rings[0].length; j++) if (over(b, j)) dress(k, s.face(b, j), style, { salt: salt + b * 9 + j, accent: accent && ((u, v, nu, nv) => accent(b, j, u, v, nu, nv)), ...o });
}

/** A lit port on face `q`, from `u` and `v` of it to theirs, over its armour. */
function pane(k, q, [u0, u1], [v0, v1]) {
  const n = unit(cross(sub(q[1], q[0]), sub(q[2], q[0]))), at = (u, v) => [0, 1, 2].map((i) => (q[0][i] * (1 - u) + q[1][i] * u) * (1 - v) + (q[3][i] * (1 - u) + q[2][i] * u) * v + n[i] * 0.11);
  faces(k, [[at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)]], 'vein');
}

/** Part of a ring about `at`, from angle `a0` to `a1` in `n` straight pieces, `profile` ([out, up], convex) its section. */
const arc = (k, at, a0, a1, n, profile, o) => solid(k, Array.from({ length: n + 1 }, (_, i) => profile.map(([r, y]) => polar(a0 + ((a1 - a0) * i) / n, r, y, at))), o);

/** A navy's number, seven strokes a figure, on face `q` between `u` and `v` of it. */
const STROKES = ['012345', '12', '01346', '01236', '1256', '02356', '023456', '012', '0123456', '012356'], BARS = [[0, 1, 0.84, 1], [0.7, 1, 0.5, 1], [0.7, 1, 0, 0.5], [0, 1, 0, 0.16], [0, 0.3, 0, 0.5], [0, 0.3, 0.5, 1], [0, 1, 0.42, 0.58]];
export const number = (k, q, figures, [u0, u1], [v0, v1]) => k.detail(() => figures.forEach((f, i) => {
  const w = (u1 - u0) / figures.length;
  for (const s of STROKES[f]) { const [a, b, c, d] = BARS[s]; plate(k, q, [u0 + w * (i + 0.12 + 0.76 * a), u0 + w * (i + 0.12 + 0.76 * b)], [v0 + (v1 - v0) * c, v0 + (v1 - v0) * d], { rise: 0.11, slope: 0.01, paint: 'mark' }); }
}));

/** The core hung from `at`, `r` round and `h` deep, the beam's lens under it in a ring of its own, and `n` plates shut round both that fall open. */
export function belly(k, rig, style, at, { r, h, wide, deep, mouth }) {
  const [x, y, z] = at, n = style.petals;
  stand(k, at, [0, 0, Math.PI], () => core(k, rig, 'core', r, h));
  stack(k, [level(y - 0.04, ngon(n * 2, wide * 1.05), x, z), level(y + 0.55, ngon(n * 2, wide * 1.2), x, z), level(y + 0.9, ngon(n * 2, wide * 1.05), x, z)], { paint: (b) => (b ? 'body' : 'dark'), ends: ['soot', null] });
  for (let i = 0; i < n * 2; i += 2) { const a = ((i + 0.5) / (n * 2)) * TAU; block(k, [0.34, 0.5, 0.34], polar(a, wide * 1.16, -0.02, at), { paint: 'metal' }); } // the lugs its plates hang by
  const foot = y - deep; // the lens, on the end of the beam's own barrel, out of the mouth the plates leave
  rig.act('core', {}, () => pipe(k, [x, foot + 0.3, z], [x, y - h * 0.9, z], mouth * 0.7, { n: 10, paint: 'metal' }));
  rig.act('core', {}, () => stack(k, [level(foot - 0.3, ngon(10, mouth * 0.95), x, z), level(foot - 0.3, ngon(10, mouth * 1.25), x, z), level(foot + 0.2, ngon(10, mouth * 1.35), x, z)], { paint: (b) => (b ? 'metal' : 'dark'), ends: [null, 'dark'] }));
  rig.act('beam', {}, () => stack(k, [level(foot - 0.46, ngon(10, mouth * 0.45), x, z), level(foot - 0.31, ngon(10, mouth * 0.92), x, z)], { paint: 'lamp', ends: ['lamp', null] }));
  rig.act('beam', {}, () => { for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; beam(k, [polar(a, mouth * 1.2, -deep + 0.1, at), polar(a, mouth * 1.35, -deep - 0.5, at), polar(a, mouth * 0.95, -deep - 0.78, at)], [[0.16, 0.14], [0.16, 0.12], [0.06, 0.06]], { paint: 'dark', side: [Math.cos(a), 0, Math.sin(a)] }); } }); // claws round it
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * TAU, half = (Math.PI / n) * 0.95, hinge = polar(a, wide, 0, at), axis = [Math.cos(a), 0, Math.sin(a)], w = wide * half * 0.95;
    pipe(k, hinge.map((v, j) => v - axis[j] * w), hinge.map((v, j) => v + axis[j] * w), 0.2, { n: 6, paint: 'metal', ends: [true, true] });
    rig.act('house', { how: 'turn', hinge, axis, turn: 1.7 }, () => {
      const leaf = (r0, yy, t) => [polar(a - half, r0, yy, at), polar(a + half, r0, yy, at), polar(a + half, r0 - t, yy + 0.04, at), polar(a - half, r0 - t, yy + 0.04, at)];
      const s = solid(k, style.leaf.map(([out, down, t]) => leaf(mouth * 1.7 + (wide - mouth * 1.7) * out, -deep * down, t)), { ends: ['dark', 'dark'], paint: (b, j) => (j === 2 ? 'soot' : b % 2 ? 'patch' : 'body') });
      for (let b = 0; b < style.leaf.length - 1; b++) {
        plate(k, s.face(b, 0), [0.08, 0.92], [0.08, 0.92], { paint: b === 0 && i % 2 ? 'accent' : 'body', rise: 0.08 });
      }
    });
  }
}

/** The box of rockets `name` on `at` (its middle, its foot at y), four by two, straight up; its two lids lift, lamps along their lips. */
export function rack(k, rig, name, [x, y, z], style) {
  const L = 1.05;
  solid(k, [[[-0.72, 0, -L], [0.72, 0, -L], [0.72, 0, L], [-0.72, 0, L]], [[-0.62, 0.78, -L], [0.62, 0.78, -L], [0.62, 0.78, L], [-0.62, 0.78, L]]].map((r) => r.map(([a, b, c]) => [a + x, b + y, c + z])), { paint: 'patch', ends: [null, 'soot'] });
  for (const e of SIDES) {
    block(k, [1.5, 1.02, 0.2], [x, y, z + e * (L + 0.06)], { paint: 'dark', top: [0.8, 1] });
    for (let i = 0; i < 2; i++) k.detail(() => block(k, [0.08, 0.5, 0.5], [x + e * 0.71, y + 0.1, z - 0.45 + i * 0.9], { paint: 'dark' }));
  }
  for (let i = 0; i < 4; i++) for (const d of [-0.28, 0.28]) rig.act(name, { how: 'round', way: [0, 0.24, 0], delay: ((i * 5 + (d > 0 ? 2 : 0)) % 8) / 8 }, () => {
    const c = [x + d, z - 0.75 + i * 0.5];
    stack(k, [level(y + 0.42, ngon(6, 0.18), ...c), level(y + 0.86, ngon(6, 0.18), ...c), level(y + 1.08, ngon(6, 0.03), ...c)], { paint: (b) => (b ? 'accent' : 'flesh'), ends: [null, 'accent'] });
  });
  for (const s of SIDES) rig.act(name, { how: 'turn', hinge: [x + s * 0.64, y + 0.82, z], axis: [0, 0, -s], turn: 1.85 }, () => {
    solid(k, [[[0, 0.82, -L], [s * 0.64, 0.82, -L], [s * 0.64, 0.82, L], [0, 0.82, L]], [[0, 1.02, -L + 0.05], [s * 0.54, 0.97, -L + 0.05], [s * 0.54, 0.97, L - 0.05], [0, 1.02, L - 0.05]]].map((r) => r.map(([a, b, c]) => [a + x, b + y, c + z])), { paint: 'body', ends: ['dark', 'body'] });
    block(k, [0.07, 0.04, L * 1.8], [x + s * 0.07, y + 0.8, z], { paint: 'lamp' });
    for (let i = 0; i < 2; i++) block(k, [0.3, 0.05, 0.3], [x + s * 0.3, y + 0.99, z - 0.5 + i], { paint: style.lapped ? 'patch' : 'accent' });
  });
}

/**
 * Gun `g` of the plan: a low wedge on a ring that `style.round` cuts, two long barrels in sleeves hung outside it, a lamp on each sleeve that lights
 * before it fires. It turns by its fitting's `yaw`, lays by `pitch`, and runs back by `kick`.
 */
export function gun(k, rig, g, style) {
  const w = -g.mouths[0][2] / 26, y = 0.46, TURN = { turn: [0, 0, 0] }, LAY = { turn: [0, 0, 0], slide: [0, 0, 0] };
  into(k, g.at.map((v) => v / 10), [w, w, w], () => {
    rig.act(g.name, {}, () => joint(k, [0, 0, 0], ({ fittings }) => { TURN.turn[1] = fittings[g.name].yaw; return TURN; }, () => {
      stack(k, [[-0.05, ngon(style.round, 1.0)], [0.14, ngon(style.round, 0.9)]], { paint: 'patch', ends: [null, 'patch'] });
      const h = solid(k, style.gunhouse, { ends: ['dark', 'dark'], paint: (b) => (b === 2 ? 'patch' : 'body') });
      plate(k, h.face(0, 2), [0.14, 0.86], [0.12, 0.96], { paint: 'accent', rise: 0.05 });
      plate(k, h.face(1, 2), [0.12, 0.88], [0.1, 0.9], { paint: 'patch', rise: 0.05 });
      joint(k, [0, y, -0.02], ({ fittings }) => { const f = fittings[g.name]; LAY.turn[0] = Math.max(-g.dip, Math.min(g.lift, f.pitch)); LAY.slide[2] = 0.34 * f.kick; return LAY; }, () => {
        pipe(k, [-0.41, y, -0.02], [0.41, y, -0.02], 0.17, { n: 6, paint: 'metal', ends: [true, true] });
        for (const s of SIDES) {
          const x = s * 0.27;
          loft(k, [[-0.95, oct(x, y, 0.17)], [0.42, oct(x, y, 0.23)]], { paint: 'dark', ends: ['dark', 'dark'] });
          pipe(k, [x, y, -0.9], [x, y, -2.4], 0.11, { r1: 0.092, n: 5, paint: 'metal', ends: [false, false] });
          loft(k, [[-2.6, oct(x, y, 0.12)], [-2.26, oct(x, y, 0.165)], [-2.2, oct(x, y, 0.1)]], { paint: 'dark', ends: ['lamp', null] });
          block(k, [0.08, 0.08, 0.5], [x, y + 0.13, -0.34], { paint: 'lamp' });
        }
      });
    }));
    rig.act(g.name, { when: 'gone' }, () => {
      stack(k, [[0, ngon(9, 0.95)], [0.14, ngon(9, 0.8)]], { paint: 'soot', ends: [null, 'soot'] });
      for (let i = 0; i < 4; i++) { const a = i * 1.6 + 0.3; beam(k, [polar(a, 0.6, 0.02), polar(a, 0.8, 0.36 + 0.12 * (i % 3))], [[0.4, 0.09], [0.14, 0.06]], { paint: i % 2 ? 'dark' : 'accent', side: [Math.cos(a), 0, Math.sin(a)] }); }
    });
  });
}

/** The flak battery `FORT.flak`: four long barrels abreast on one low drum, its yoke turning on the fitting `flak`. */
export function flak(k, rig, at, style, u = 1.5) {
  const TURN = { turn: [0, 0, 0] }, LAY = { turn: [0, 0, 0], slide: [0, 0, 0] };
  stack(k, [level(at[1] - 0.32, ngon(style.round, 1.42 * u), at[0], at[2]), level(at[1] - 0.05, ngon(style.round, 1.4 * u), at[0], at[2]), level(at[1] + 0.12, ngon(style.round, 1.22 * u), at[0], at[2])], { paint: (b) => (b ? 'patch' : 'dark'), ends: [null, 'patch'] });
  rig.act('flak', {}, () => joint(k, at, ({ fittings }) => { TURN.turn[1] = fittings.flak.yaw; return TURN; }, () => k.turned((p) => p.map((v, i) => at[i] + v * u), () => {
    const h = solid(k, [[[-0.62, 0.1, -1.0], [0.62, 0.1, -1.0], [0.5, 0.42, -0.9], [-0.5, 0.42, -0.9]], [[-1.0, 0.1, -0.1], [1.0, 0.1, -0.1], [0.7, 0.98, 0.06], [-0.7, 0.98, 0.06]], [[-1.0, 0.1, 0.9], [1.0, 0.1, 0.9], [0.76, 0.92, 0.8], [-0.76, 0.92, 0.8]], [[-0.7, 0.24, 1.36], [0.7, 0.24, 1.36], [0.56, 0.66, 1.3], [-0.56, 0.66, 1.3]]], { ends: ['dark', 'dark'], paint: 'body' });
    for (const [b, j, p] of [[0, 2, 'patch'], [1, 2, 'body'], [0, 1, 'body'], [0, 3, 'body'], [2, 2, 'accent'], [1, 1, 'patch'], [1, 3, 'patch']]) plate(k, h.face(b, j), [0.08, 0.92], [0.1, 0.9], { paint: p, rise: 0.06 });
    joint(k, [0, 0.52, 0], ({ fittings }) => { LAY.turn[0] = Math.max(-FORT.flak.dip, Math.min(FORT.flak.lift, fittings.flak.pitch)); LAY.slide[2] = 0.3 * fittings.flak.kick; return LAY; }, () => {
      pipe(k, [-1.44, 0.52, 0], [1.44, 0.52, 0], 0.22, { n: 8, paint: 'metal', ends: [true, true] });
      for (const s of SIDES) {
        solid(k, [[[s * 0.96, 0.26, 0.55], [s * 1.4, 0.26, 0.55], [s * 1.4, 0.78, 0.5], [s * 0.96, 0.78, 0.5]], [[s * 0.96, 0.22, -0.7], [s * 1.4, 0.22, -0.7], [s * 1.36, 0.8, -0.5], [s * 1.0, 0.8, -0.5]]], { paint: (b, j) => (j === 2 ? 'accent' : 'dark'), ends: ['dark', 'dark'] });
        for (const q of [1.03, 1.32]) {
          pipe(k, [s * q, 0.52, -0.6], [s * q, 0.52, -2.95], 0.125, { r1: 0.105, n: 6, paint: 'metal' });
          loft(k, [[-3.07, oct(s * q, 0.52, 0.12, 6)], [-3.02, oct(s * q, 0.52, 0.17, 6)], [-2.6, oct(s * q, 0.52, 0.17, 6)]], { paint: 'dark', ends: ['lamp', 'dark'] });
          loft(k, [[-1.5, oct(s * q, 0.52, 0.16, 6)], [-0.6, oct(s * q, 0.52, 0.15, 6)]], { paint: 'dark', ends: ['dark', 'dark'] });
        }
      }
    });
  })));
  rig.act('flak', { when: 'gone' }, () => stack(k, [level(at[1] + 0.1, ngon(9, 1.1 * u), at[0], at[2]), level(at[1] + 0.3, ngon(9, 0.8 * u), at[0], at[2])], { paint: 'soot', ends: [null, 'soot'] }));
}

/**
 * Fan `f` of the plan: an armoured duct on the wing, and in it, hung in a ring that tips to steer (`pitch` its lip forward, `open`
 * outward), its blades, by their `yaw`. Shot out, the outer half of its duct and all that turned in it are gone.
 */
export function fan(k, rig, f, style) {
  const at = f.at.map((v) => v / 10), r = f.r / 10, s = f.side, mid = s * Math.PI / 2, half = Math.PI * 0.31, { name } = f;
  const P = style.duct(r), o = { ends: ['soot', 'soot'], paint: style.ductPaint };
  const skin = (g, m, salt, outer) => clad(k, g, style, { salt, over: (_, j) => style.ductSkin.includes(j), size: 1.5, accent: (b, j) => j === style.ductSkin.at(-1) && style.flash(b, m, outer) });
  const turns = k.fine ? style.round : 12, inner = Math.round(turns * 0.66), out = turns - inner; // (their pieces fewer far off)
  const ring = arc(k, at, mid + half, mid + TAU - half, inner, P, o);
  skin(ring, inner, 7, false);
  rig.act(name, {}, () => skin(arc(k, at, mid - half, mid + half, out, P, o), out, 1, true));
  // Its crews' ports, in threes, on the side of it that stays.
  for (let i = 0; i < inner; i += 2) { const q = ring.face(i, style.ports); for (const u of [0.3, 0.5, 0.7]) pane(k, q, [0.44, 0.56], [u - 0.05, u + 0.05]); }
  // Great ribs round it, and its torn edge once its outer half is gone: broken frames, and plate curled off them.
  if (style.rib) k.detail(() => { for (let i = 1; i < inner; i += 2) { const a = mid + half + ((TAU - 2 * half) * i) / inner; style.rib(k, at, a, r); } });
  rig.act(name, { when: 'gone' }, () => { for (const e of SIDES) for (let i = 0; i < 4; i++) {
    const a = mid + e * (half - 0.05 - 0.13 * i), q = r + 0.25 + 0.3 * hash(i, 2), y = [1.3, 0.2, -1.0, -2.1][i], l = 0.5 + 0.9 * hash(i, e + 5);
    beam(k, [polar(mid + e * (half + 0.12), q + 0.4, y, at), polar(a, q + 0.35, y + 0.1, at), polar(a - e * 0.12 * l, q - 0.1, y - 0.35 * l, at)], [[0.5, 0.16], [0.42, 0.12], [0.06, 0.05]], { paint: i % 2 ? 'body' : 'dark', side: [0, 1, 0.2] });
  } });
  // Lamps round its lip, underneath: lit while it stands, for that is what there is to shoot.
  rig.act(name, {}, () => { const n = k.fine ? 9 : 6; for (let i = 0; i < n; i++) { const a = mid + half + (i / n) * TAU; arc(k, at, a + 0.09, a + TAU / n - 0.09, 1, [[r + 0.12, P[1][1] - 0.02], [r + 0.42, P[1][1] - 0.1], [r + 0.42, P[1][1] + 0.12], [r + 0.12, P[1][1] + 0.2]], { paint: 'lamp', ends: [null, null] }); } });
  const TIP = { turn: [0, 0, 0] }, SPIN = { turn: [0, 0, 0] }, w = r / 3.8;
  rig.act(name, {}, () => joint(k, at, ({ fittings }) => { TIP.turn[0] = -Math.max(-FORT.tips, Math.min(FORT.tips, fittings[name].pitch)); TIP.turn[2] = -s * 0.3 * fittings[name].open; return TIP; }, () => {
    arc(k, at, 0, TAU, k.fine ? 14 : 10, [[r - 0.4, -0.34], [r - 0.2, -0.34], [r - 0.2, 0.34], [r - 0.4, 0.34]], { paint: 'accent', ends: [null, null] });
    for (const a of [0, Math.PI]) pipe(k, polar(a, r - 0.4, 0, at), polar(a, r + 0.12, 0, at), 0.24, { n: 5, paint: 'metal', ends: [true, true] });
    k.detail(() => { for (let i = 0; i < 3; i++) { // three arms hold its hub from below
      const a = (i / 3) * TAU + 0.4;
      beam(k, [polar(a, r - 0.3, -0.5, at), polar(a, r * 0.55, -0.85, at), polar(a, 0.5, -0.8, at)], [[0.42, 0.34], [0.5, 0.4], [0.62, 0.5]], { paint: 'metal', side: [Math.cos(a), 0, Math.sin(a)] });
    } });
    stack(k, [level(at[1] - 1.55, ngon(8, 0.24), at[0], at[2]), level(at[1] - 1.0, ngon(8, 0.68), at[0], at[2]), level(at[1] - 0.32, ngon(8, 0.78), at[0], at[2])], { paint: 'dark', ends: ['lamp', null] });
    joint(k, at, ({ fittings }) => { SPIN.turn[1] = fittings[name].yaw; return SPIN; }, () => {
      stack(k, style.boss.map(([y, q]) => level(at[1] + y, ngon(8, q), at[0], at[2])), { paint: (b) => (b === 1 ? 'accent' : 'metal'), ends: [null, 'metal'] });
      const n = style.blades, dir = f.turns;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU, side = [Math.cos(a) * 0.84, 0.54 * dir, Math.sin(a) * 0.84], [c0, c1, c2] = style.chord;
        beam(k, [polar(a, 0.7, 0, at), polar(a + 0.1 * dir, r * 0.5, 0.05, at), polar(a + 0.24 * dir, r - 0.56, 0, at)], [[c0 * w, 0.2], [c1 * w, 0.14], [c2 * w, 0.06]], { paint: 'patch', side, ends: [null, null] });
        k.detail(() => beam(k, [polar(a + 0.21 * dir, r - 0.98, 0.03, at), polar(a + 0.24 * dir, r - 0.53, 0.02, at)], [[c2 * 1.04 * w, 0.15], [c2 * 1.02 * w, 0.12]], { paint: i % n ? 'accent' : 'mark', side, ends: [null, 'accent'] })); // its tips painted, one of them pale, so that you see it turn
      }
    });
  }));
  // Shot out: a bent hub, the stumps of two blades, its inside still burning.
  rig.act(name, { when: 'gone' }, () => {
    for (let i = 0; i < 2; i++) { const a = mid + Math.PI - 0.5 + i; beam(k, [polar(a, r + 0.1, -0.5, at), polar(a, 0.4, -0.9, at)], [[0.34, 0.26], [0.5, 0.4]], { paint: 'dark', side: [Math.cos(a), 0, Math.sin(a)] }); }
    arc(k, at, mid + half + 0.1, mid + TAU - half - 0.1, 8, [[r - 0.12, -1.3], [r + 0.02, -1.4], [r + 0.02, 0.9], [r - 0.12, 0.7]], { paint: 'soot', ends: ['soot', 'soot'] });
    for (let i = 0; i < 3; i++) { const a = mid + half + 0.5 + i * 1.2, y = -0.9 + 1.3 * hash(i, 4); arc(k, at, a, a + 0.12 + 0.2 * hash(i, 7), 1, [[r - 0.16, y], [r - 0.1, y], [r - 0.1, y + 0.2], [r - 0.16, y + 0.12]], { paint: 'lamp', ends: ['soot', 'soot'] }); } // its inside still burning
    stack(k, [[-1.6, 0.5], [-0.9, 0.8], [-0.1, 0.62]].map(([y, q]) => level(at[1] + y, ngon(9, q), at[0] + y * 0.2, at[2])), { paint: 'soot', ends: ['soot', 'soot'] });
    k.detail(() => { for (const [a, l] of [[mid + 2.6, 0.55], [mid - 2.3, 0.75]]) beam(k, [polar(a, 0.5, -0.4, at), polar(a, r * l, -0.6, at), polar(a + 0.2, r * l * 1.25, -1.5, at)], [[0.7, 0.18], [1.1, 0.12], [0.5, 0.06]], { paint: 'dark', side: [Math.cos(a), 0.5, Math.sin(a)] }); });
  });
}
