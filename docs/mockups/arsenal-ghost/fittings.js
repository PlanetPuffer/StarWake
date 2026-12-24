// What both warships of this mockup are fitted with, drawn into the ship kit (src/gen/shipkit/kit.js): windows, plates,
// guns let into the hull, and the Arsenal's banks of launch doors. A unit is 8 of the world's. Forward is -z, up +y.
import * as THREE from 'three';

const TAU = Math.PI * 2;
/** A fixed scatter in [0, 1). */
export const hash = (a, b = 0) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };
export const round = (n, f, turn = 0) => { for (let i = 0; i < n; i++) f(turn + (i / n) * TAU, i); };

/**
 * What some triangles do beside being drawn, by the number their `round` carries (kit.js `load`): `{ bank, when, kind,
 * delay, hinge, axis }`. `when` 1: only while its bank is whole, 2: only once it is gone. `kind` 1: a lid that turns
 * about its hinge as the bank opens, 2: a missile that rises along its axis and is gone once fired, 3: a light that
 * burns with the bank, 4: a slide that runs out along its axis as the bank opens.
 */
export const createTags = () => [null];
export function tagged(k, tags, tag, draw) {
  tags.push(tag);
  const n = tags.length - 2;
  k.load(Math.floor(n / 16), n % 16, draw);
}

/** `k.hull`, whose stations may leave out where their middle lies: [z, half width, top, bottom] stands on the ship's own line. */
export const hullOf = (k) => (keys, o) => k.hull(keys.map(([z, w, t, b, x = 0, y = 0]) => [z, w, t, b, x, y]), o);

/** Windows on hull `h` from `z0` to `z1` along station `s`, few lit. */
export function windows(k, h, z0, z1, s, { tall = 0.1, gap = 0.3, on = 0.5, both = true, salt = 0 } = {}) {
  const p = [];
  for (const side of both ? [1, -1] : [1]) for (let z = z0, i = 0; z < z1; z += gap, i++) {
    if (hash(i, salt + side * 0.3 + s) > on) continue;
    const q = [[z, s], [z + gap * 0.55, s], [z + gap * 0.55, s + tall], [z, s + tall]].map(([a, b]) => h.at(a, side * b, 0.03));
    const [a, b, c, d] = side > 0 ? q : [q[1], q[0], q[3], q[2]];
    p.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  if (p.length) k.other(flat(p), 'vein');
}
const flat = (p) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return g; };

/** Rows of armour lying on `h`: from `z0` to `z1`, `n` along it, over stations `s0` to `s1`. */
export function armour(k, h, [z0, z1], n, [s0, s1], { rise = 0.07, gap = 0.1, paint = 'body', slant = 0, lift } = {}) {
  const long = (z1 - z0) / n;
  for (let i = 0; i < n; i++) k.plate(h, [z0 + i * long + gap / 2, z0 + (i + 1) * long - gap / 2], [s0, s1], { rise, lift, both: true, slant, paint: typeof paint === 'function' ? paint(i) : paint });
}

/** Small fittings scattered on a deck: hatches, lockers, vents. */
export function fittings(k, [x0, x1], y, [z0, z1], n, salt, tall = 0.16) {
  k.detail(() => {
    for (let i = 0; i < n; i++) {
      const x = x0 + (x1 - x0) * hash(i, salt), z = z0 + (z1 - z0) * ((i + hash(i, salt + 1)) / n), w = 0.12 + 0.3 * hash(i, salt + 2);
      k.box([w, 0.06 + tall * hash(i, salt + 3), w * (0.6 + 1.6 * hash(i, salt + 4))], [x, typeof y === 'function' ? y(x, z) : y, z], { paint: ['body', 'patch', 'dark', 'metal'][i % 4], both: x1 > 0.4 });
    }
  });
}

/** A twin gun sunk in the hull: a well with a raised lip, a low house with sloped cheeks, two sleeved barrels. */
export function twinGun(k, at, r, up = 1, turn = 0) {
  k.place(at, r, () => {
    k.drum([0, 0], [[-0.7, 1.55, 1.55, 'body'], [0.12, 1.5, 1.5, 'body'], [0.2, 1.38, 1.38, 'patch'], [0.2, 1.24, 1.24, 'dark'], [-0.06, 1.2, 1.2, 'soot'], [-0.06, 0.01, 0.01, 'soot']], { stand: [0, 0], seg: 16, both: false });
    const rot = [0, turn, 0], c = Math.cos(turn), s = Math.sin(turn), at2 = (x, y, z) => [x * c + z * s, y, -x * s + z * c];
    k.hull([[-1.1, 0.66, 0.1, 0.3], [-0.6, 0.92, 0.42, 0.3], [0.5, 0.96, 0.52, 0.3], [1.0, 0.62, 0.32, 0.3]], { section: 'belt', paint: (z, q) => (Math.abs(q) < 2 && z > 0.2 ? 'patch' : 'body'), rot, pivot: [0, 0, 0] });
    for (const x of [-0.36, 0.36]) { k.rod(at2(x, 0.1, -0.7), at2(x, 0.1, -1.5), 0.24, { r1: 0.2, seg: 8, paint: 'dark' }); k.rod(at2(x, 0.1, -1.4), at2(x, 0.1, -2.7), 0.13, { r1: 0.11, seg: 8, paint: 'metal' }); k.rod(at2(x, 0.1, -2.5), at2(x, 0.1, -2.85), 0.18, { seg: 8, paint: 'dark' }); }
  }, up);
}

/** A flat place to build on: `box` puts a block down by its spans along the face, up it and out of it; `at` gives a point, `way` a direction. */
export function face(k, O, U, V) {
  const [o, u, v] = [O, U, V].map((p) => new THREE.Vector3(...p)), n = new THREE.Vector3().crossVectors(u, v);
  const at = (a, b, c) => new THREE.Vector3().copy(o).addScaledVector(u, a).addScaledVector(v, b).addScaledVector(n, c).toArray();
  /** `top`: how much smaller its outer end is; `warp(a, b, c)` moves its corners. */
  const box = ([a0, a1], [b0, b1], [c0, c1], paint, { top = 0, warp = null, turn = 0, tilt = 0 } = {}) => {
    const mid = [(a0 + a1) / 2, (b0 + b1) / 2, c0], P = (a, b, c) => {
      const t = c > c0 ? top : 0;
      let q = [a + (a < mid[0] ? t : -t), b + (b < mid[1] ? t : -t), c];
      if (turn) { const [x, y] = [q[0] - mid[0], q[1] - mid[1]]; q = [mid[0] + x * Math.cos(turn) - y * Math.sin(turn), mid[1] + x * Math.sin(turn) + y * Math.cos(turn), q[2]]; }
      if (tilt) { const [y, z] = [q[1] - b0, q[2] - c0]; q = [q[0], b0 + y * Math.cos(tilt) - z * Math.sin(tilt), c0 + y * Math.sin(tilt) + z * Math.cos(tilt)]; }
      return at(...(warp ? warp(...q) : q));
    };
    const c = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]], lo = c.map(([a, b]) => P(a, b, c0)), hi = c.map(([a, b]) => P(a, b, c1)), pos = [], uv = [];
    const quad = (A, B, C, D, w, h) => { pos.push(...A, ...B, ...C, ...A, ...C, ...D); uv.push(0, 0, w, 0, w, h, 0, 0, w, h, 0, h); };
    quad(...hi, a1 - a0, b1 - b0);
    quad(lo[3], lo[2], lo[1], lo[0], a1 - a0, b1 - b0);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(lo[i], lo[j], hi[j], hi[i], Math.hypot(c[j][0] - c[i][0], c[j][1] - c[i][1]), c1 - c0); }
    const g = flat(pos);
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv.map((x, i) => x + hash(Math.round(a0 * 7 + b0 * 3), i % 2) * 3), 2));
    k.other(g, paint);
  };
  return { at, box, u, v, n };
}

/** A missile standing at [a, b] of face `f` from `c0`, `h` tall: a bone-white body, dark bands, a long nose with a dark tip above an ochre collar. */
function missile(k, f, a, b, c0, h, r) {
  const p = (t) => f.at(a, b, c0 + h * t);
  k.rod(p(0), p(0.56), r, { seg: 12, paint: 'flesh' });
  for (const t of [0.12, 0.42]) k.rod(p(t), p(t + 0.06), r * 1.07, { seg: 12, paint: 'dark' });
  k.rod(p(0.56), p(0.62), r, { seg: 12, paint: 'accent' });
  k.rod(p(0.62), p(0.82), r, { r1: r * 0.72, seg: 12, paint: 'flesh' });
  k.rod(p(0.82), p(1), r * 0.72, { r1: r * 0.08, seg: 12, paint: 'dark' });
}

/**
 * A bank of launch doors on face `f`: `cols` by two cells in a heavy frame, a lid over each, the upper row's hinged at
 * its top and the lower's at its foot, so a bank opens like a bud. Its middle is the face's origin, `L` long, `H` high,
 * `D` deep. Gone, it leaves the pit: bent dividers, lids hanging, plates peeled out.
 */
export function bank(k, tags, f, no, { L, H, D, cols = 4, salt = 0 }) {
  const wall = 0.17, u = [f.u.x, f.u.y, f.u.z], n = [f.n.x, f.n.y, f.n.z], w = (L - wall * (cols + 1)) / cols, h = (H - wall * 3) / 2, whole = { bank: no, when: 1, kind: 0, delay: 0 };
  // The frame: a rim round it, dividers, each a little proud of the lids.
  tagged(k, tags, whole, () => {
    for (let i = 0; i <= cols; i++) { const a = -L / 2 + i * (w + wall); f.box([a, a + wall], [-H / 2, H / 2], [0, D + (i % cols ? 0.02 : 0.2)], i % cols ? 'dark' : 'patch', { top: 0.02 }); }
    for (const [i, b] of [-H / 2, -wall / 2, H / 2 - wall].entries()) f.box([-L / 2, L / 2], [b, b + wall], [0, D + (i === 1 ? 0.02 : 0.2)], i === 1 ? 'dark' : 'patch', { top: 0.02 });
    for (const a of [-L / 2 + 0.3, L / 2 - 0.46]) f.box([a, a + 0.16], [-0.16, 0.16], [D, D + 0.22], 'dark', { top: 0.03 });
  });
  for (let row = 0; row < 2; row++) for (let i = 0; i < cols; i++) {
    const a = -L / 2 + wall + i * (w + wall), b = row ? wall / 2 : -H / 2 + wall, up = row === 1, order = ((i * 2 + (row ? 1 : 0)) + 0.5) / (cols * 2);
    // The cell: a dark well, a strip of light up each wall, and its missile.
    tagged(k, tags, { ...whole, kind: 3 }, () => { for (const s of [0, 1]) f.box([a + 0.02 + s * (w - 0.1), a + 0.08 + s * (w - 0.1)], [b + 0.12, b + h - 0.12], [D - 0.46, D - 0.26], 'lamp'); });
    tagged(k, tags, { ...whole, kind: 2, delay: order, axis: n }, () => missile(k, f, a + w / 2, b + h / 2, 0.12, D - 0.2, Math.min(w, h) * 0.3));
    const hinge = f.at(a + w / 2, up ? b + h : b, D + 0.02);
    tagged(k, tags, { ...whole, kind: 1, delay: order, hinge, axis: up ? u.map((x) => -x) : u }, () => {
      f.box([a + 0.02, a + w - 0.02], [b + 0.02, b + h - 0.02], [D - 0.12, D + 0.05], 'body', { top: 0.03 });
      f.box([a + 0.16, a + w - 0.16], [b + 0.18, b + h - 0.18], [D + 0.05, D + 0.11], (i + row) % 3 ? 'body' : 'patch', { top: 0.04 });
      f.box([a + 0.1, a + w - 0.1], up ? [b + 0.05, b + 0.13] : [b + h - 0.13, b + h - 0.05], [D + 0.05, D + 0.09], 'accent');
      for (const s of [0.2, 0.7]) f.box([a + w * s, a + w * s + 0.12], up ? [b + h - 0.1, b + h + 0.04] : [b - 0.04, b + 0.1], [D - 0.02, D + 0.14], 'metal');
    });
  }
  // What is left of it: `when` 2.
  tagged(k, tags, { bank: no, when: 2, kind: 0, delay: 0 }, () => {
    const r = (i) => hash(i, salt + no * 7), bend = (i, much) => (a, b, c) => [a + much * (r(i) - 0.5) * c * c, b + much * (r(i + 5) - 0.5) * c * c, c];
    for (let i = 0; i <= cols; i++) { const a = -L / 2 + i * (w + wall), top = D * (i % cols ? 0.25 + 0.75 * r(i) : 0.9); f.box([a, a + wall * 0.8], [-H / 2, H / 2 - (i % cols ? H * 0.5 * r(i + 9) : 0)], [0, top], i % cols ? 'dark' : 'patch', { warp: bend(i, 0.8), top: 0.02 }); }
    for (const [i, b] of [-H / 2, -wall / 2, H / 2 - wall].entries()) for (let j = 0; j < 3; j++) if (r(i * 3 + j + 20) > 0.25) f.box([-L / 2 + (j * L) / 3, -L / 2 + ((j + 0.9) * L) / 3], [b, b + wall * 0.8], [0, D * (0.4 + 0.6 * r(i + j * 5 + 30))], 'dark', { warp: bend(i * 3 + j + 40, 1.1), top: 0.02 });
    for (let i = 0; i < 9; i++) { // torn plate, peeled outward round the rim
      const t = i / 9, long = t < 0.5, a = long ? -L / 2 + (t * 2) * L : (t < 0.75 ? -L / 2 : L / 2 - 0.1), b = long ? (i % 2 ? H / 2 - 0.12 : -H / 2) : -H / 2 + (t % 0.25) * 4 * H * 0.8;
      f.box([a, a + 0.35 + 0.5 * r(i + 60)], [b, b + 0.12], [D * 0.5, D + 0.5 + 0.9 * r(i + 70)], i % 3 ? 'patch' : 'body', { top: 0.14, turn: (r(i + 80) - 0.5) * 1.6, warp: bend(i + 90, 1.3) });
    }
    for (const [i, c] of [[1, 0.5], [2, 0.32], [cols - 1, 0.42]]) f.box([-L / 2 + i * (w + wall) + 0.1, -L / 2 + i * (w + wall) + 0.1 + w * 0.8], [H * (c - 0.5), H * (c - 0.5) + h * 0.7], [D * 0.7, D * 0.7 + 0.14], 'body', { turn: (r(i + 50) - 0.5) * 2, tilt: 0.5 + r(i + 51), top: 0.03 });
    for (let i = 0; i < 6; i++) k.rod(f.at((r(i + 100) - 0.5) * L * 0.9, (r(i + 110) - 0.5) * H * 0.8, 0), f.at((r(i + 120) - 0.5) * L, (r(i + 130) - 0.5) * H, D * (0.6 + 0.8 * r(i + 140))), 0.05, { seg: 5, paint: 'metal' }); // cut pipes
  });
}

/** A great hatch on face `f`: a coaming, two leaves that open outward, and a heavy torpedo in the cradle under them. */
export function hatch(k, tags, f, no, { L, H, D, salt = 0 }) {
  const whole = { bank: no, when: 1, kind: 0, delay: 0 }, u = [f.u.x, f.u.y, f.u.z], n = [f.n.x, f.n.y, f.n.z], wall = 0.2;
  for (const s of [-1, 1]) { f.box([-L / 2, L / 2], s > 0 ? [H / 2 - wall, H / 2] : [-H / 2, -H / 2 + wall], [0, D + 0.1], 'body', { top: 0.04 }); f.box(s > 0 ? [L / 2 - wall, L / 2] : [-L / 2, -L / 2 + wall], [-H / 2, H / 2], [0, D + 0.1], 'body', { top: 0.04 }); }
  f.box([-L / 2 + wall, L / 2 - wall], [-H / 2 + wall, H / 2 - wall], [0, 0.03], 'soot');
  tagged(k, tags, { ...whole, kind: 3 }, () => { for (const s of [-1, 1]) f.box([-L / 2 + 0.3, L / 2 - 0.3], [s * (H / 2 - 0.32) - 0.05, s * (H / 2 - 0.32) + 0.05], [0.04, 0.12], 'lamp'); });
  tagged(k, tags, { ...whole, kind: 2, delay: 0.5, axis: n }, () => { // lying in its cradle, nose forward (u is -z)
    const r = H * 0.2, p = (t) => f.at(-L / 2 + 0.35 + (L - 0.7) * t, 0, r + 0.1);
    k.rod(p(0.06), p(0.74), r, { seg: 14, paint: 'metal' });
    k.rod(p(0.74), p(0.9), r, { r1: r * 0.7, seg: 14, paint: 'flesh' });
    k.rod(p(0.9), p(1), r * 0.7, { r1: r * 0.1, seg: 14, paint: 'flesh' });
    for (const t of [0.22, 0.6]) k.rod(p(t), p(t + 0.05), r * 1.1, { seg: 14, paint: 'accent' });
    k.rod(p(0), p(0.06), r * 0.7, { r1: r, seg: 14, paint: 'dark' });
  });
  for (const s of [1, -1]) tagged(k, tags, { ...whole, kind: 1, delay: 0.3, hinge: f.at(0, s * (H / 2 - wall), D), axis: s > 0 ? u.map((x) => -x) : u }, () => {
    const b = s > 0 ? [0.03, H / 2 - wall] : [-H / 2 + wall, -0.03];
    f.box([-L / 2 + wall, L / 2 - wall], b, [D - 0.1, D + 0.05], 'patch', { top: 0.03 });
    for (let i = 0; i < 4; i++) f.box([-L / 2 + wall + 0.15 + (i * (L - 0.7)) / 4, -L / 2 + wall + 0.15 + ((i + 0.82) * (L - 0.7)) / 4], [b[0] + 0.12, b[1] - 0.12], [D + 0.05, D + 0.12], 'body', { top: 0.05 });
    f.box([-L / 2 + wall + 0.05, L / 2 - wall - 0.05], s > 0 ? [0.03, 0.11] : [-0.11, -0.03], [D + 0.05, D + 0.1], 'accent');
  });
  tagged(k, tags, { bank: no, when: 2, kind: 0, delay: 0 }, () => {
    const r = (i) => hash(i, salt + no * 7);
    for (let i = 0; i < 6; i++) f.box([-L / 2 + (i * L) / 6, -L / 2 + ((i + 0.7) * L) / 6], [(i % 2 ? 1 : -1) * (H / 2 - 0.15), (i % 2 ? 1 : -1) * (H / 2 - 0.15) + 0.12], [0.1, 0.9 + r(i)], i % 3 ? 'dark' : 'body', { top: 0.12, turn: (r(i + 9) - 0.5) * 1.4 });
  });
}
