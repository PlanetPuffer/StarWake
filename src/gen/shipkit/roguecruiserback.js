// What the rogues' cruiser wears when it comes back (docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md, section 8), drawn by what it remembers
// (sim/roguecruiserback.js): a stripe on each fin for each escape, burnt and patched places, straps over what was bolted on again, plates against the
// kind of weapon that hurt it most, a cage round each engine. Each is drawn in the part it stands on, so it moves and comes off with that.
import { quads, stood } from '../warships/ringwork.js';

const TAU = Math.PI * 2, sub = (a, b) => a.map((v, i) => v - b[i]), cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];

/** Faces in one paint, each laid flat on the panel map in the ship's own measure (with no place on it a face takes the dark of a seam). */
const faces = (k, list, paint) => quads(k, list, paint, list.map((q) => { const o = q[0], long = sub(q[1], o), l = Math.hypot(...long), [u, v] = [long, cross(cross(long, sub(q[2], o)), long)].map((w) => { const m = Math.hypot(...w) || 1; return w.map((c) => c / m); }); return q.map((p) => { const d = sub(p, o); return [0.3 + (l ? d.reduce((s, c, i) => s + c * u[i], 0) : 0), 0.3 + d.reduce((s, c, i) => s + c * v[i], 0)]; }); }));

/** `draw` with +y out of face `j` of loft `h` at [`u`, `z`], its -z forward along it, turned `a` about that. */
function onFace(k, h, j, u, z, a, draw) {
  const p = h.at(j, u, z, 0), along = sub(h.at(j, u, z - 1, 0), h.at(j, u, z + 1, 0)), across = sub(h.at(j, u + 0.1, z, 0), h.at(j, u - 0.1, z, 0));
  let n = cross(along, across);
  const out = sub(h.at(j, u, z, 1), p);
  if (n.reduce((s, v, i) => s + v * out[i], 0) < 0) n = n.map((v) => -v);
  const c = Math.cos(a), s = Math.sin(a);
  stood(k, p, n, along, 1, () => k.turned(([x, y, r]) => [x * c + r * s, y, r * c - x * s], draw));
}
/** A plate [w, h, l] with its middle at `p`, its aft edge `lift` higher than its fore one; its underside is never seen. Far off only its top is drawn,
 *  and `bare` leaves it its two long sides alone. */
function slab(k, [w, h, l], [x, y, z], paint, { lift = 0, bare = false } = {}) {
  const at = (a, b, c) => [x + (a * w) / 2, y + (b * h) / 2 + (c * lift) / 2, z + (c * l) / 2];
  const face = (f) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => at(...f(a, b)));
  const top = face((a, b) => [a, 1, -b]), sides = [face((a, b) => [1, b, -a]), face((a, b) => [-1, b, a])];
  faces(k, bare ? sides : k.fine ? [top, ...sides, face((a, b) => [a, b, 1]), face((a, b) => [-a, b, -1])] : [top], paint);
}
/** The blunt head of a bolt, `r` across, on a plate at `y`. */
const bolt = (k, x, y, z, r, paint) => faces(k, [0, 1, 2, 3].map((n) => { const a = (n * TAU) / 4, b = a + TAU / 4; return [[x, y + r * 0.5, z], [x + Math.sin(a) * r, y, z + Math.cos(a) * r], [x + Math.sin(b) * r, y, z + Math.cos(b) * r]]; }), paint);

/** A band painted right across face `j` of loft `h`, between two z. */
const band = (k, h, j, [z0, z1], rise, paint) => { const q = [h.at(j, 0, z0, rise), h.at(j, 1, z0, rise), h.at(j, 1, z1, rise), h.at(j, 0, z1, rise)]; faces(k, [h.turn > 0 ? q : q.reverse()], paint); };

// ---------- the stripes ----------
/** One ivory stripe across a fin for each escape, on both its broad faces, in the stretch of it that stays red: `long` its length, `h` its slab. */
export function stripes(k, h, long, escapes) {
  for (let n = 0; n < escapes; n++) {
    const t = 0.61 + n * 0.078, z = [-long * (t + 0.053), -long * t];
    for (const j of [0, 4]) band(k, h, j, z, 0.58, 'iron');
  }
}

// ---------- what was bolted on again ----------
/** Two heavy straps along a fin's root on each broad face, and the weld across it: it was shot off once. */
export function straps(k, h, long, root) {
  if (!k.fine) return;
  for (const j of [0, 4]) {
    band(k, h, j, [-long * 0.17, -long * 0.13], 0.5, 'soot');
    for (const u of [0.27, 0.73]) onFace(k, h, j, u, -long * 0.13, j ? 0.07 : -0.09, () => {
      slab(k, [root * 0.3, 0.6, long * 0.2], [0, 0.85, 0], 'bar');
      for (const z of [-0.075, 0.075]) bolt(k, 0, 1.15, z * long, 0.7, 'dark');
    });
  }
}

// ---------- the scars ----------
/** Where her skin was burnt through, the first two at the first escape and two more at each after it: face, place across it, place along, half as wide and as long. */
const SCARS = [[2, 0.84, -12, 1.7, 3.4], [4, 0.28, -29, 2.2, 3.2], [6, 0.86, -19, 1.6, 4], [0, 0.9, -5.6, 1.9, 2], [4, 0.8, -7, 2, 3], [2, 0.86, -28, 1.3, 2.8]];
const RAGGED = [1, 0.7, 0.95, 0.62, 1, 0.74, 0.88];
/** Burnt places in the skin `h`, each with a plate of other metal nailed crooked over a part of it. */
export function scars(k, h, escapes) {
  if (!k.fine) return;
  SCARS.slice(0, escapes * 2).forEach(([j, u, z, w, l], i) => onFace(k, h, j, u, z, 0, () => {
    const ring = (s, y) => RAGGED.map((_, n) => { const a = (-n / RAGGED.length) * TAU, r = s * RAGGED[(n + i) % RAGGED.length]; return [Math.sin(a) * w * r, y, Math.cos(a) * l * r]; });
    for (const [s, y, paint] of [[1.25, 0.42, 'primer'], [1, 0.46, 'soot']]) { const o = ring(s, y); faces(k, o.map((p, n) => [[0, y, 0], o[(n + 1) % o.length], p]), paint); }
    slab(k, [w * 1.9, 0.3, l * 0.5], [0, 0.6, (i % 2 ? 0.35 : -0.3) * l], ['patch', 'bar', 'metal'][i % 3]);
  }));
}

// ---------- the plates ----------
/** Where the plates stand on her skin, clear of its bridge and peaks: face, place across it, place along, how wide and long, how crooked. */
const PLATES = [[2, 0.42, -29.5, 6, 9, 0.05], [2, 0.42, -15.5, 7.4, 11.5, -0.06], [6, 0.58, -29, 6.2, 9.5, -0.05], [6, 0.56, -15, 7, 11, 0.07], [4, 0.66, -29, 5, 9, 0.06], [4, 0.36, -14.5, 8, 11, -0.05], [0, 0.5, -28.5, 5, 9, 0.05]];
/** One plate of each kind, `w` by `l`, over the skin at y 0, by the weapon it is against. */
const KINDS = {
  // Polished to throw light back: a bright mirror hipped to a ridge, in a thin dark frame.
  energy(k, w, l) {
    if (!k.fine) return slab(k, [w, 0.5, l], [0, 1.2, 0], 'glass');
    slab(k, [w + 0.7, 0.3, l + 0.7], [0, 0.85, 0], 'dark');
    const [x, z, r, y, top] = [w / 2, l / 2, l * 0.24, 1.02, 1.75], a = [-x, y, -z], b = [x, y, -z], c = [x, y, z], d = [-x, y, z], p = [0, top, -r], q = [0, top, r];
    faces(k, [[b, p, q, c], [d, q, p, a], [a, p, b], [c, q, d]], 'glass');
  },
  // Thick slabs, one on another, bolted through.
  kinetic(k, w, l) {
    slab(k, [w, 1.3, l], [0, 1.25, 0], 'dark');
    if (!k.fine) return;
    slab(k, [w * 0.66, 0.6, l * 0.7], [w * 0.05, 2.15, -l * 0.04], 'metal');
    for (const s of [1, -1]) bolt(k, s * w * 0.41, 1.9, s * l * 0.42, 0.75, 'bar');
  },
  // A grid of bars held well off the hull, for a warhead to go off on.
  explosive(k, w, l) {
    if (!k.fine) { for (const s of [-1, 1]) slab(k, [w, 0.5, 1.6], [0, 1.9, s * l * 0.3], 'patch'); return; }
    for (const s of [1, -1]) {
      k.rod([s * w * 0.36, 1.7, -l / 2], [s * w * 0.36, 1.7, l / 2], 0.32, { seg: 3, paint: 'dark', ends: false });
      k.rod([s * w * 0.36, 0, s * l * 0.35], [s * w * 0.36, 1.8, s * l * 0.35], 0.24, { seg: 3, paint: 'dark', ends: false });
    }
    for (let i = 0; i < 5; i++) k.rod([-w / 2, 2, l * (i / 4 - 0.5)], [w / 2, 2, l * (i / 4 - 0.5)], 0.42, { seg: 3, paint: 'patch', ends: false });
  },
  // Glazed tiles lapping aft like a roof's, for acid to run off.
  acid(k, w, l) {
    if (!k.fine) return slab(k, [w, 0.5, l], [0, 1, 0], 'iron');
    for (let i = 0; i < 4; i++) slab(k, [w * (i % 2 ? 1 : 0.9), 0.35, l * 0.3], [i % 2 ? 0.2 : -0.2, 1.1, l * (i * 0.25 - 0.375)], i % 2 ? 'patch' : 'iron', { lift: -0.8 });
  },
};
/** Plates against the weapons of `kind`, welded to the skin `h` on short feet. */
export function plates(k, h, kind) {
  for (const [j, u, z, w, l, a] of PLATES) onFace(k, h, j, u, z, a, () => {
    KINDS[kind](k, w, l);
    if (k.fine && kind !== 'explosive') for (const s of [1, -1]) slab(k, [0.7, 0.9, l * 0.8], [s * w * 0.34, 0.4, 0], 'soot', { bare: true });
  });
}

// ---------- the cages ----------
/** What of the round of each engine's cage is left open, its middle (radians from the top, to the right) and half of it: another engine stands there. */
const OPEN = [3.67, 5.5, 0.72], GAP = 0.66, STANDS = 1.2;
/** A cage of bars round engine `i`, drawn in it: from where a fin laid back ends to its bell. */
export function cage(k, i, { at: [x, y], z: [z0, z1], r }) {
  const from = OPEN[i] + GAP, round = TAU - 2 * GAP, n = k.fine ? 8 : 4, hoops = k.fine ? [z0 + 5.5, z1 - 1.5] : [], thick = k.fine ? 0.34 : 0.5;
  const at = (m, z, q = r * STANDS) => { const a = from + (round * m) / n; return [x + Math.sin(a) * q, y + Math.cos(a) * q, z]; };
  for (let m = 0; m <= n; m++) k.rod(at(m, z0 + 5.2), at(m, z1 - 1.2), thick, { seg: 3, paint: 'metal', ends: false });
  for (const z of hoops) for (let m = 0; m < n; m++) k.rod(at(m, z), at(m + 1, z), thick * 0.9, { seg: 3, paint: 'dark', ends: false });
  if (k.fine) for (const m of [0, 2, 4, 6, 8]) k.rod(at(m, hoops[(m / 2) % 2] - 1), at(m, hoops[(m / 2) % 2] - 1, r * 0.85), 0.4, { seg: 3, paint: 'dark', ends: false });
}
