// What the two guns of the story's third relic (twoguns.js) are put together from: pieces the ship kit has no word for, drawn into it. Forward is -z.
// `s` is the side of your ship a gun keeps to, -1 the left (the Compact's) and 1 the right (the Hegemony's): every x here is
// measured out from your ship and put down on that side.
// The dials (shipkit/motion.js): `act` 0 folded to 1 out and fighting, `kick` the shot's recoil, `charge` 1 as a shot's heat
// is let out, `recoil` its split thrown open by the shot, `feed` (0 to 0.9) how far along the coils its light has run, and the
// sticks of the ship it flies beside.

export const NONE = { both: false };
export const mix = (a, b, t) => a + (b - a) * t;
export const clamp = (t) => Math.min(1, Math.max(0, t));
export const ease = (t) => { const x = clamp(t); return x * x * (3 - 2 * x); };
/** A round half section of twelve sides: the kit's own has sixteen. */
export const ROUND = Array.from({ length: 7 }, (_, i) => [Math.sin((Math.PI * i) / 6), Math.cos((Math.PI * i) / 6)]);
export const slid = (z) => (st) => ({ slide: [0, 0, z * st.kick] });

/** A square-edged block [w, h, l] about [x, y, z] (as it lies, not by side), turned `a` about z: a box's look at a fifth of its triangles, for what is small. */
export const brick = (k, [w, h, l], [x, y, z], paint, { a = 0, nose = 1 } = {}) => {
  const row = (zz, f) => [[-w, -h], [w, -h], [w, h], [-w, h], [-w, -h]].map(([u, v]) => [x + ((u * Math.cos(a) - v * Math.sin(a)) * f) / 2, y + ((u * Math.sin(a) + v * Math.cos(a)) * f) / 2, zz]);
  k.drape([row(z - l / 2, nose), row(z + l / 2, 1)], { paint, ends: [paint, paint] });
};

/** A closed plate on the surface `at(u, v, off)` (u across it, v back along it), from `low` to `rise` proud of it, `lift` at its back edge. */
export function tile(k, at, { nu = 1, nv = 1, low = -0.02, rise = 0.04, lift = rise, paint = 'body', edge = paint } = {}) {
  const col = (u) => { const r = [at(u, 0, low)]; for (let j = 0; j <= nv; j++) r.push(at(u, j / nv, mix(rise, lift, j / nv))); return [...r, at(u, 1, low), r[0]]; };
  k.drape(Array.from({ length: nu + 1 }, (_, i) => col(i / nu)), { paint: (_, j) => (j === 0 || j > nv ? edge : paint), ends: [edge, edge] });
}
/** A line of light (or of `paint`) `wide` across on the surface `at(u, v, off)`, from [u, v] `a` to `b`. */
export const line = (k, at, a, b, wide, { paint = 'lamp', rise = 0.03, n = 1, low = -0.01 } = {}) => {
  const along = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]);
  tile(k, (u, v, off) => { const t = along ? u : v, w = ((along ? v : u) - 0.5) * wide, p = [mix(a[0], b[0], t), mix(a[1], b[1], t)]; return along ? at(p[0], p[1] + w, off) : at(p[0] + w, p[1], off); }, { [along ? 'nu' : 'nv']: n, rise, low, paint });
};

const LEAF = [[0, 0], [0.1, 0.62], [0.36, 1], [0.76, 0.86], [1, 0.3], [1, -0.3], [0.76, -0.8], [0.36, -0.9], [0.1, -0.56], [0, 0]];
const SLAB = [[0, 0.16], [0.17, 1], [0.92, 1], [1, 0.5], [1, -0.5], [0.92, -1], [0.17, -1], [0, -0.16], [0, 0.16]];
export const SECTIONS = { leaf: LEAF, slab: SLAB };
/**
 * A wing bent round its gun: `path(t)`, t from its root (0) to its tip (1), gives `{ at: [x, y], out: [x, y], lead, trail, thick }`, its middle there,
 * the way its outer face looks, and its edges. `ts`: where it is cut. Returns the point `(t, c, off)` on its outer face, c of the way back
 * from its leading edge (`face` -1: on its inner one).
 */
export function blade(k, s, path, { ts = [0, 0.16, 0.32, 0.48, 0.64, 0.82, 1], section = LEAF, paint = 'body', ends = ['dark', 'patch'] } = {}) {
  const put = ({ at, out, lead, trail, thick }, c, h, off = 0) => [s * (at[0] + out[0] * ((h * thick) / 2 + off)), at[1] + out[1] * ((h * thick) / 2 + off), mix(lead, trail, c)];
  k.drape(ts.map((t) => { const p = path(t); return section.map(([c, h]) => put(p, c, h)); }), { paint: typeof paint === 'function' ? (i, j) => paint((ts[i] + ts[i + 1]) / 2, (section[j][0] + section[j + 1][0]) / 2, section[j][1] + section[j + 1][1] >= 0) : paint, ends });
  const half = (up) => section.filter(([, h]) => h * up >= 0).sort((a, b) => a[0] - b[0]);
  const faces = { 1: half(1), '-1': half(-1) };
  return (t, c, off = 0, face = 1) => {
    const f = faces[face], i = Math.max(0, Math.min(f.length - 2, f.findIndex(([x]) => x > c) - 1)), [[c0, h0], [c1, h1]] = [f[i], f[i + 1]];
    return put(path(t), c, c1 > c0 ? mix(h0, h1, (c - c0) / (c1 - c0)) : h0, face * off);
  };
}

/** Part of a tube round [x, y], from angle `a0` to `a1` (0 up, growing outward), through `keys` ([z, radius out, radius in]). `sides` flats; `flat` squares it by that much. */
export function shell(k, s, [x, y], [a0, a1], keys, { n = 4, paint = 'body', inner = 'dark' } = {}) {
  const ring = (z, r, i) => { const a = mix(a0, a1, i / n); return [s * (x + Math.sin(a) * r), y + Math.cos(a) * r, z]; }, [first, last] = [keys[0], keys.at(-1)];
  const rows = [[first[0], first[2], first[2]], ...keys, [last[0], last[2], last[2]]]; // its ends turned in to meet its inside
  k.drape(rows.map(([z, ro, ri]) => { const out = Array.from({ length: n + 1 }, (_, i) => ring(z, ro, i)); return [...out, ...Array.from({ length: n + 1 }, (_, i) => ring(z, ri, n - i)), out[0]]; }),
    { paint: (i, j) => (j < n && i && i < rows.length - 2 ? (typeof paint === 'function' ? paint(i - 1, j) : paint) : inner) });
}

/** A hoop round the gun at `z`, `l` long, from radius `ri` out to `ro`. */
export const hoop = (k, s, [x, y], z, l, ri, ro, paint, { seg = 10, ring = 'round', side = paint } = {}) =>
  k.drum([s * x, y], [[z, ri, ri, side], [z, ro, ro, paint], [z + l, ro, ro, side], [z + l, ri, ri, side]], { ...NONE, seg, ring });

/** A bored muzzle at `z`, `l` long: a flared collar, slots cut through its sides that show the bore's light, and its lip. */
export function roundMuzzle(k, s, [x, y], z, l, r, { slots = 3, paint = 'patch', lip = 'accent' } = {}) {
  hoop(k, s, [x, y], z + l * 0.82, l * 0.24, r * 0.5, r * 0.94, 'dark');
  k.rod([s * x, y, z + l * 0.9], [s * x, y, z + l * 0.28], r * 0.42, { paint: 'lamp', seg: 8 });
  for (let i = 0; i < slots; i++) { const a = (i * 2 * Math.PI) / slots, h = Math.PI / slots - 0.26; shell(k, s, [x, y], [a - h, a + h], [[z + l * 0.24, r * 1.06, r * 0.72], [z + l * 0.86, r * 0.96, r * 0.66]], { n: 2, paint }); }
  k.drum([s * x, y], [[z + l * 0.26, 0.001, 0.001, 'soot'], [z + l * 0.24, r * 0.6, r * 0.6, 'soot'], [z, r * 0.68, r * 0.68, 'dark'], [z, r * 1.02, r * 1.02, lip], [z + l * 0.2, r * 1.12, r * 1.12, lip], [z + l * 0.32, r * 1.08, r * 1.08, 'dark'], [z + l * 0.32, r * 0.5, r * 0.5, 'dark']], { ...NONE, seg: 12 });
}
/** The Hegemony's: a great block of a brake, two windows through it, its bore square. */
export function blockMuzzle(k, s, [x, y], z, l, r, { paint = 'accent' } = {}) {
  const X = s * x;
  k.rod([X, y, z + l * 1.02], [X, y, z + l * 0.1], r * 0.44, { paint: 'soot', seg: 8 });
  for (const [a, b, p] of [[0, 0.2, paint], [0.42, 0.56, 'dark'], [0.8, 1, paint]]) k.drum([X, y], [[z + l * a, r * 0.5, r * 0.5, 'soot'], [z + l * a, r * 0.94, r * 0.94, p], [z + l * a + 0.03, r * 1.06, r * 1.06, p], [z + l * b, r * 1.06, r * 1.06, p], [z + l * b, r * 0.4, r * 0.4, 'dark']], { ...NONE, ring: 'square' });
  for (const up of [1, -1]) brick(k, [r * 1.5, r * 0.34, l * 0.86], [X, y + up * r * 0.86, z + l * 0.5], 'dark');
  for (const q of [0.31, 0.68]) brick(k, [r * 1.1, r * 1.1, l * 0.1], [X, y, z + l * q], 'lamp');
}

/** A round engine at [x, y, z]: its fire deep in a throat, `n` plates hinged round it that open as it burns harder (`act` a little, a boost wide). */
export function petals(k, s, [x, y, z], r, { n = 9, long = r * 0.95, paints = ['patch', 'dark'], open = 0.5 } = {}) {
  const X = s * x;
  k.coarser(0.99, () => k.bell([X, y, z + long * 0.62], r * 0.84, r * 0.84, { ...NONE, still: true, throat: true, depth: 0.5, seg: 10 }));
  hoop(k, s, [x, y], z - 0.1, 0.2 + long * 0.36, r * 0.74, r * 0.9, 'dark', { seg: 12 });
  k.move([X, y, z], (st) => ({ turn: [-0.12 * st.pitch, 0.12 * st.yaw, 0], flare: (open * (0.35 * st.act + 0.65 * st.boost)) / long }), () => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI, h = (Math.PI / n) * 0.92, up = i % 2 ? 0 : 0.025;
      const at = (t, w, zz) => [X + Math.sin(t) * w * r, y + Math.cos(t) * w * r, zz], row = (zz, w, d) => [at(a - d, w + up, zz), at(a + d, w + up, zz), at(a + d, w - 0.09, zz), at(a - d, w - 0.09, zz), at(a - d, w + up, zz)];
      k.drape([row(z - 0.02, 1.03, h), row(z + long, 0.86, h * 0.88)], { paint: paints[i % 2], ends: [null, 'dark'] });
    }
  });
}
/** A square one: four slabs hinged round it, `w` by `h` the half size of its mouth. */
export function slabs(k, s, [x, y, z], w, h, { long = 0.42, paints = ['patch', 'dark'], open = 0.5 } = {}) {
  const X = s * x;
  k.coarser(0.99, () => k.bell([X, y, z + long * 0.62], w * 0.82, h * 0.82, { ...NONE, still: true, throat: true, depth: 0.42, ring: 'square' }));
  k.drum([X, y], [[z - 0.1, w * 0.72, h * 0.72, 'dark'], [z - 0.1, w * 0.9, h * 0.9, 'dark'], [z + long * 0.58, w * 0.86, h * 0.86, 'dark'], [z + long * 0.58, w * 0.68, h * 0.68, 'dark']], { ...NONE, ring: 'square' });
  k.move([X, y, z], (st) => ({ turn: [-0.12 * st.pitch, 0.12 * st.yaw, 0], flare: (open * (0.35 * st.act + 0.65 * st.boost)) / long }), () => {
    for (const [nx, ny] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const at = (o, c, zz) => [X + nx * w * o + ny * w * c, y + ny * h * o + nx * h * c, zz], row = (zz, o, c) => [at(o, -c, zz), at(o, c, zz), at(o - 0.14, c, zz), at(o - 0.14, -c, zz), at(o, -c, zz)];
      k.drape([row(z - 0.02, 1.06, 0.8), row(z + long * 0.3, 1.1, 0.8), row(z + long, 0.92, 0.7)], { paint: (i, j) => (j ? 'dark' : paints[i ? 1 : 0]), ends: [null, 'dark'] });
    }
  });
}

/** What slides back to open the gun's chamber as the heat is let out, a locked plug `r` wide: drawn at the breech's back face z. */
export function breech(k, s, [x, y, z], r, { ring = 'round', lugs = 4, paint = 'metal' } = {}) {
  k.rod([s * x, y, z - 0.5], [s * x, y, z + 0.02], r * 0.66, { paint: 'lamp', seg: 10 }); // the chamber, burning
  k.move([s * x, y, z], (st) => ({ turn: [0, 0, s * 0.8 * ease(st.charge * 2)], slide: [0, 0, 0.3 * ease(st.charge * 1.4 - 0.3) + 0.1 * st.kick] }), () => {
    k.drum([s * x, y], [[z - 0.42, 0.001, 0.001, 'dark'], [z - 0.42, r * 0.8, r * 0.8, 'dark'], [z + 0.03, r * 0.8, r * 0.8, 'dark'], [z + 0.03, r, r, paint], [z + 0.16, r, r, paint], [z + 0.2, r * 0.82, r * 0.82, 'dark'], [z + 0.12, r * 0.56, r * 0.56, 'lamp'], [z + 0.12, r * 0.24, r * 0.24, 'dark'], [z + 0.24, 0.001, 0.001, 'dark']], { ...NONE, seg: 12, ring });
    for (let i = 0; i < lugs; i++) { const a = ((i + 0.5) / lugs) * 2 * Math.PI; brick(k, [r * 0.3, r * 0.26, 0.1], [s * x + Math.sin(a) * r * 0.98, y + Math.cos(a) * r * 0.98, z + 0.1], 'dark', { a: -a }); }
  });
}

/** A lit slot under a flap hinged at its front, that lifts while the heat goes out. */
export function vent(k, s, at, up, { paint = 'body', wide = 2 } = {}) {
  tile(k, (u, v, off) => at(mix(0.12, 0.88, u), mix(0.14, 0.92, v), off), { nu: wide, rise: 0.012, paint: 'lamp' });
  const [a, b] = [at(0, 0, 0.02), at(1, 0, 0.02)], d = b.map((v, c) => v - a[c]), l = Math.hypot(...d) || 1;
  // About its front edge, whichever way lifts its back edge off the hull.
  const back = at(0.5, 1, 0.02), front = at(0.5, 0, 0.02), out = at(0.5, 1, 0.12).map((v, c) => v - back[c]), n = d.map((v) => v / l), r = back.map((v, c) => v - front[c]);
  const lift = [n[1] * r[2] - n[2] * r[1], n[2] * r[0] - n[0] * r[2], n[0] * r[1] - n[1] * r[0]], way = lift[0] * out[0] + lift[1] * out[1] + lift[2] * out[2] > 0 ? 1 : -1;
  k.move(front, (st) => ({ turn: n.map((v) => v * way * (0.1 * st.act + 0.6 * st.charge)) }), () => tile(k, at, { nu: wide, low: 0.015, rise: 0.045, lift: 0.075, paint, edge: 'dark' }));
}

/**
 * Armour of three slabs in a frame, their joints lit: a wing through `corners` ([out, up, its leading edge, its back edge, thick]),
 * its outer side to the right of the way it runs (`flip` -1: to the left); `up` -1: upside down. `inside`: plated and lit on its inner face too.
 */
export function slabWing(k, s, corners, { up = 1, flip = 1, inside = true, bright = 1 } = {}) {
  const legs = corners.slice(1).map((b, i) => { const a = corners[i], d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d); return [(flip * d[1]) / l, (-flip * d[0]) / l]; });
  // Its outer side at a corner, long enough there that both slabs keep their thickness.
  const outs = corners.map((_, i) => { const p = legs[Math.max(0, i - 1)], q = legs[Math.min(2, i)], m = [p[0] + q[0], p[1] + q[1]], w = 2 / (m[0] * m[0] + m[1] * m[1]); return [m[0] * w, m[1] * w]; });
  const path = (t) => {
    const f = clamp(t) * 3, i = Math.min(2, Math.floor(f)), u = f - i, g = (c) => mix(corners[i][c], corners[i + 1][c], u), o = (c) => mix(outs[i][c], outs[i + 1][c], u);
    return { at: [g(0), up * g(1)], out: [o(0), up * o(1)], lead: g(2), trail: g(3), thick: g(4) };
  };
  const face = blade(k, s, path, { ts: [0, 1 / 3, 2 / 3, 1], section: SECTIONS.slab, paint: (t, c, outer) => (c < 0.17 ? 'body' : c > 0.9 ? 'dark' : outer ? 'patch' : 'patch'), ends: ['dark', 'dark'] });
  for (let i = 0; i < 3; i++) {
    const a = i / 3 + (i ? 0.035 : 0.05), b = (i + 1) / 3 - 0.035, at = (u, v, off) => face(mix(a, b, u), mix(0.12, 0.86, v), off);
    tile(k, at, { rise: 0.075, paint: i === bright ? 'accent' : 'body', edge: i === bright ? 'accent' : 'metal' });
    for (const q of i === bright ? [0.66, 0.76, 0.86] : [0.2]) tile(k, (u, v, off) => at(mix(0.14, 0.86, u), q + v * (i === bright ? 0.05 : 0.12), off), { low: 0.06, rise: 0.09, paint: i === bright ? 'dark' : 'accent' });
    if (i) line(k, (u, v, off) => face(u, v, off), [i / 3, 0.18], [i / 3, 0.9], 0.03, { rise: 0.05 });
    if (!inside) continue;
    const inn = (u, v, off) => face(mix(a, b, u), mix(0.3, 0.7, v), off, -1);
    tile(k, inn, { rise: 0.07, paint: 'accent' });
    line(k, inn, [0.1, 0.5], [0.9, 0.5], 0.26, { rise: 0.09 });
  }
}
