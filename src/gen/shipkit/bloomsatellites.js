// The Bloom's satellites over its planets, drawn into the ship kit as the navies' are (theirsatellites.js; their measures and what breaks on them gen/rivalsatplan.js BUD; the design
// docs/superpowers/specs/2026-12-28-satellite-design.md §7). Grown, in hard shapes: a bud with an eye; a flower of bone petals round that eye, spore pods on stout stalks; the great one in a crown of ribs, the shelled
// pod it seeds the ground from under it, its roots hanging down toward that. Bone shell, plum between, an acid green light in the seams. The eye is its dish, the pods its guns, its claws hold what it mends.
import { BUD, RIVAL_SATS } from '../rivalsatplan.js';
import { TAU, ngon, plate, solid } from './groundparts.js';
import { beam, curve, hash, shell } from './growparts.js';
import { createRig, polar } from './satparts.js';

const around = (n, off, draw) => { for (let i = 0; i < n; i++) draw(((i + off) / n) * TAU, i); };
const still = () => ({});
const named = (r, name, draw) => r.k.move([0, 0, 0], still, draw, { far: true, name });
const JAWS = ['jaw0', 'jaw1', 'jaw2'], OPEN = 0.75;

/** A body turned about the upright, `rows` of [y, radius], a little uneven. */
const bulb = (k, rows, { n = 12, lumpy = 0.03, paint = 'flesh', at = [0, 0, 0], ends = ['dark', 'dark'], salt = 0 } = {}) => solid(k, rows.map(([y, r], i) => ngon(n, 1).map(([x, z], j) => { const q = r * (1 + lumpy * (hash(j + salt, i) - 0.5) * 2); return [x * q + at[0], y + at[1], z * q + at[2]]; })), { turned: true, paint, ends });
/** A stout root through `pts`, bone, plated along its back. */
function root(k, pts, a, b) {
  const line = curve(pts, k.fine ? 3 : 1), s = beam(k, line, [[a, a], [(a + b) * 0.6, (a + b) * 0.6], [b, b]], { n: 6, paint: (q) => (q % 3 === 2 ? 'accent' : 'body'), ends: ['dark', 'accent'] });
  if (k.fine) for (let i = 0; i < line.length - 2; i++) for (const j of [0, 2, 4]) plate(k, s.face(i, j), [0.1, 0.9], [0.06, 0.94], { rise: 0.05 * a, paint: (i + j) % 4 ? 'patch' : 'body' });
}
/** A petal out at `a` through `rows` of [how far out, height, half its width (radians)], `t` thick toward `c` on the axis: bone, plum along its edge and within. */
function petal(k, a, rows, t, c, salt) {
  const across = k.fine ? [-1, -0.6, -0.2, 0.2, 0.6, 1] : [-1, 0, 1];
  shell(k, rows.map(([r, y, w]) => across.map((u) => polar(a + u * w, r * (1 - 0.05 * u * u), y))), [0, c, 0], t, { paint: (i, j) => ((i + j + salt) % 4 === 0 ? 'patch' : 'body'), inner: 'accent', edge: 'accent' });
}
/** Seams of light up a body, between its petals. */
const seams = (k, n, rows, w, off = 0) => around(n, off, (a, i) => beam(k, curve(rows.map(([y, r], j) => polar(a + 0.1 * Math.sin(j * 2 + i), r, y)), 2), [[w, w], [w * 1.3, w], [w * 0.5, w * 0.5]], { n: 4, paint: 'vein', ends: ['vein', 'vein'] }));
/** Its eye, which turns on you: a dark ball in three lids of bone, a ring of light round a slit; it comes off whole. */
function eye(r, y, q) {
  const { k } = r, n = k.fine ? 16 : 10;
  r.hinge([0, y, 0], [0, 1, 0], (s) => s.dish, () => r.stand([0, y, 0], [-0.62, 0, 0], () => {
    bulb(k, [[-0.8 * q, 0.5 * q], [-0.35 * q, 0.95 * q], [0.1 * q, 1.0 * q], [0.45 * q, 0.86 * q], [0.62 * q, 0.62 * q]], { paint: (b) => (b === 3 ? 'accent' : 'flesh'), n, lumpy: 0 });
    solid(k, [[0.6, 0.6], [0.7, 0.5], [0.74, 0.3]].map(([h, w]) => ngon(n, w * q).map(([x, z]) => [x, h * q, z])), { paint: 'heat', ends: ['dark', 'dark'] });
    solid(k, [[0.72, 1], [0.8, 0.7]].map(([h, w]) => ngon(8, 0.2 * q * w, 0.45, 1.25).map(([x, z]) => [x, h * q, z])), { paint: 'dark', ends: ['dark', 'dark'] });
    around(3, 0.5, (a) => petal(k, a, [[1.0 * q, -0.5 * q, 0.75], [1.12 * q, 0.1 * q, 0.8], [0.98 * q, 0.55 * q, 0.66], [0.72 * q, 0.86 * q, 0.3]], 0.12 * q, 0, 1));
  }), { name: 'dish' });
}
/** Pod `i`, a gun: a stalk to `at`, a cup of plum, a husk of bone that turns, a horn that spits. */
function pod(r, i, a, m, from) {
  const { k } = r, [q, y, s] = m, at = polar(a, q, y), n = k.fine ? 10 : 6, mine = (st) => st.guns[i], lift = [at[0], at[1] + 0.75 * s, at[2]];
  beam(k, curve([polar(a, from[0], from[1]), polar(a, q * 0.62, (from[1] + y) / 2 - 0.5 * s), [at[0], at[1] - 0.5 * s, at[2]]], k.fine ? 3 : 1), [[1.0 * s, 1.0 * s], [0.75 * s, 0.75 * s], [0.7 * s, 0.7 * s]], { n: 6, paint: (b) => (b % 3 ? 'body' : 'accent') });
  const ring = (rows, o) => solid(k, rows.map(([h, w]) => ngon(n, w * s).map(([x, z]) => [x + at[0], h * s + at[1], z + at[2]])), o);
  ring([[-0.9, 0.3], [-0.5, 0.85], [-0.02, 1.0]], { paint: 'accent', ends: ['dark', 'dark'] });
  r.hinge(at, [0, 1, 0], (st) => mine(st).yaw, () => {
    ring([[0.0, 0.92], [0.18, 1.12], [0.55, 1.14]], { paint: 'body', ends: ['dark', 'dark'] });
    ring([[0.53, 1.02], [0.72, 1.04]], { paint: 'lamp', ends: ['dark', 'dark'] });
    ring([[0.7, 1.14], [1.05, 1.0], [1.5, 0.55], [1.7, 0.2]], { paint: (b) => (b === 1 ? 'patch' : 'body'), ends: ['dark', 'accent'] });
    r.hinge(lift, [1, 0, 0], (st) => mine(st).pitch, () => {
      const horn = (rows, o) => solid(k, rows.map(([d, w]) => ngon(n, w * s).map(([x, z]) => [lift[0] + x, lift[1] + z, lift[2] - d * s])), { turned: true, ...o });
      horn([[0.5, 0.56], [1.2, 0.55], [1.7, 0.4], [2.05, 0.5]], { paint: (b) => (b === 1 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
      horn([[2.0, 0.34], [2.1, 0.3]], { paint: 'lamp', ends: ['dark', 'lamp'] });
    }, { along: [0, 0, 1], back: (st) => 0.35 * s * mine(st).kick });
  }, { name: `gun-${i + 1}` });
}
/** Berth `i`: a limb out from `at` and two claws of bone that close on the ship it mends. */
function claws(r, i, at, turn, long, s) {
  const { k } = r;
  r.stand(at, turn, () => {
    beam(k, curve([[0, 0.2 * s, 0.6], [0, -0.3 * s, -long * 0.5], [0, 0, -long]], 2), [[1.0 * s, 0.9 * s], [0.7 * s, 0.6 * s], [0.8 * s, 0.6 * s]], { n: 6, paint: (b) => (b % 3 ? 'body' : 'accent') });
    bulb(k, [[-0.42 * s, 0.8 * s], [0, 1.25 * s], [0.38 * s, 0.75 * s]], { at: [0, 0, -long - 0.1 * s], n: 8, paint: 'accent', ends: ['dark', 'lamp'] });
    for (const x of [-1, 1]) {
      const pin = [x * 1.0 * s, 0, -long - 0.35 * s];
      r.hinge(pin, [0, 1, 0], (st) => x * (OPEN + (0.2 - OPEN) * st[JAWS[i]]), () => beam(k, curve([[pin[0] - x * 0.3 * s, 0, pin[2] + 0.2 * s], [x * 1.5 * s, 0, pin[2] - 0.9 * s], [x * 0.95 * s, 0, pin[2] - 2.1 * s]], 3), [[0.7 * s, 0.8 * s], [0.55 * s, 0.66 * s], [0.2 * s, 0.26 * s]], { n: 6, paint: (b) => (b % 3 === 2 ? 'accent' : 'body'), side: [1, 0, 0] }));
    }
  });
}
/** What is bare where it comes apart: ribs of bone and the light that ran in it. */
function insides(k, breaks, w, tall) {
  if (!k.fine) return;
  k.load(0, 0, () => { for (const z of breaks) for (let j = 0; j < 5; j++) { const x = (j / 2 - 1) * w * 0.8, h = tall * (0.5 + 0.4 * hash(j, z)); beam(k, [[x, -h, z - 0.6], [x * 1.1, 0, z + 0.7 * hash(z, j)], [x, h, z - 0.4]], [[0.3, 0.4], [0.4, 0.5], [0.2, 0.3]], { n: 5, paint: j % 2 ? 'accent' : 'body' }); } });
}

function bloomsatellite(k, i) {
  const m = BUD[i], r = createRig(k), n = k.fine ? 14 : 8;
  bulb(k, m.body, { n, paint: 'flesh' });
  seams(k, m.petals[0].n, m.body.slice(1, -1).map(([y, q]) => [y, q * 1.02]), 0.09 * m.body[2][1], m.petals[0].off + 0.5);
  for (const { n: many, off, rows, t, c } of m.petals) around(many, off, (a, j) => petal(k, a, rows.map(([q, y, w]) => [q * (0.96 + 0.08 * hash(j, 3)), y * (0.96 + 0.08 * hash(j, 5)), w]), t, c, j));
  eye(r, ...m.eye);
  m.guns.forEach((a, j) => pod(r, j, a, m.gun, m.stalk));
  m.berths.forEach(([a, from, h, long, s], j) => claws(r, j, polar(a, from, h), [0, -a, 0], long, s));
  const { n: roots, from: [q, y], out, long, wide } = m.roots;
  around(roots, 0.5, (a, j) => { const l = long * (0.8 + 0.4 * hash(j, 2)); root(k, [polar(a, q, y), polar(a + 0.14, out, y - 0.4 * l), polar(a, out * 0.8, y - 0.75 * l), polar(a + 0.12, out * 1.02, y - l)], wide, wide * 0.3); });
  if (m.crown) for (const e of [1, 2]) named(r, `ribs-${e}`, () => { for (let j = 0; j < 3; j++) { const a = (e === 1 ? 1 : -1) * ((j + 0.5) / 3) * Math.PI; root(k, m.crown.map(([o, h]) => polar(a, o, h)), 1.5, 0.45); } });
  if (m.sac) named(r, 'sac', () => {
    bulb(k, m.sac.rows, { n, paint: (b) => (b === 0 ? 'lamp' : b % 2 ? 'accent' : 'flesh'), ends: ['lamp', 'dark'] });
    seams(k, 6, m.sac.rows.slice(1, -1).map(([y, w]) => [y, w * 1.02]), 0.26, 0);
    around(6, 0.5, (a, j) => petal(k, a, m.sac.shell, 0.4, -7, j));
  });
  insides(k, RIVAL_SATS.bloom[i].breaks.map((z) => z / 10), m.body[2][1] * 0.8, m.body[2][1] * 0.6);
}

export const DRAW_BLOOM_SAT = Object.freeze(Object.fromEntries(RIVAL_SATS.bloom.map((p, i) => [p.design, (k) => bloomsatellite(k, i)])));
