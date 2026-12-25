// What the warships that fly as bosses are fitted with, drawn into the ship kit (shipkit/kit.js): windows, plates, guns
// let into a hull, banks of launch doors, and what is left of each. Lengths are the kit's; forward is -z, up +y.
//
// A fitting is anything of a warship that works or can be shot off it. What is aimed is a moving part (kit.js `move`).
// Everything else a fitting does is an `act` of the pieces it is made of, worked by its one dial (render/warship.js):
// how far it is open, how hot its lamps are, the share of its rounds spent, and whether it is gone.
import * as THREE from 'three';

/** How a piece moves as its fitting opens: not at all, about a hinge, along a line, or along a line as a round that is gone once it is spent. */
export const HOW = { still: 0, turn: 1, slide: 2, round: 3 };
/** When a piece is there: always, only while its fitting stands, or only once it is gone. */
export const WHEN = { always: 0, whole: 1, gone: 2 };
const LID = 1.95; // a launch door swings this far open (radians)

/** A fixed scatter in [0, 1). */
export const hash = (a, b = 0) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };

/**
 * The acts of a warship being drawn into `k`, its fittings called `names` in the order of their dials. `act(name, o, draw)`:
 * what `draw` puts down is a piece of fitting `name`, there `when` (WHEN), moving `how` (HOW): about `hinge` round the unit
 * vector `axis` by `turn` radians, or along `way`; `delay` (0 to 1) how late in its fitting's opening it goes, or in its
 * heating its lamps light, and of a rack's rounds, when it is spent. Places are the hull's own, not those of a `place` at
 * work. A `lamp` in it burns as hot as the fitting's dial says; one in no act is always lit. `acts` holds them all, by the
 * number each triangle carries (kit.js `tag`), from 1.
 */
export function createRig(k, names) {
  const acts = [null];
  return {
    acts,
    act(name, { when = 'whole', how = 'still', delay = 0, hinge = [0, 0, 0], axis = null, turn = LID, way = null } = {}, draw) {
      const dial = names.indexOf(name);
      if (dial < 0) throw new Error(`no fitting "${name}"`);
      const along = how === 'turn' ? [...axis, turn] : way ? [...way, 0] : [0, 0, 0, 0];
      acts.push({ dial, when: WHEN[when], how: HOW[how], delay, hinge, way: along });
      k.tag(acts.length - 1, draw);
    },
  };
}

const flat = (p) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return g; };

/** Windows on hull `h` from `z0` to `z1` along station `s`, on both sides, the share `on` of them lit and the rest not there, `off` how far out from it (over its armour). */
export function windows(k, h, z0, z1, s, { tall = 0.1, gap = 0.3, on = 0.5, salt = 0, off = 0.03 } = {}) {
  const p = [];
  for (const side of [1, -1]) for (let z = z0, i = 0; z < z1; z += gap, i++) {
    if (hash(i, salt + side * 0.3 + s) > on) continue;
    const q = [[z, s], [z + gap * 0.55, s], [z + gap * 0.55, s + tall], [z, s + tall]].map(([a, b]) => h.at(a, side * b, off));
    const [a, b, c, d] = side > 0 ? q : [q[1], q[0], q[3], q[2]];
    p.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  if (p.length) k.other(flat(p), 'vein');
}

/** Rows of armour lying on `h`: from `z0` to `z1`, `n` along it, over stations `s0` to `s1`; `paint` one, or by which it is. */
export function armour(k, h, [z0, z1], n, [s0, s1], { rise = 0.07, gap = 0.1, paint = 'body', slant = 0, lift } = {}) {
  const long = (z1 - z0) / n;
  for (let i = 0; i < n; i++) k.plate(h, [z0 + i * long + gap / 2, z0 + (i + 1) * long - gap / 2], [s0, s1], { rise, lift, both: true, slant, paint: typeof paint === 'function' ? paint(i) : paint });
}

/** Small things scattered on a deck `y` high over [x0, x1] by [z0, z1], and as many on the other side: hatches, lockers, vents. None where `clear(x, z)` says not. */
export function clutter(k, [x0, x1], y, [z0, z1], n, salt, tall = 0.16, clear = () => true) {
  k.detail(() => {
    for (let i = 0; i < n; i++) {
      const x = x0 + (x1 - x0) * hash(i, salt), z = z0 + (z1 - z0) * ((i + hash(i, salt + 1)) / n), w = 0.12 + 0.3 * hash(i, salt + 2);
      if (!clear(x, z)) continue;
      k.box([w, 0.06 + tall * hash(i, salt + 3), w * (0.6 + 1.6 * hash(i, salt + 4))], [x, y, z], { paint: ['body', 'patch', 'dark', 'metal'][i % 4], both: true });
    }
  });
}

/**
 * A flat place to build on, `u` along it and `v` up it from `o`: `at(a, b, c)` gives a point of it `c` out, `n` the way it
 * faces. A `box` in kit `k` goes by its spans along it, up it and out of it: `top` how much smaller its outer end is,
 * `turn` its turn on the face, `tilt` how far it leans off it, `warp(a, b, c)` moves its corners.
 */
export function face(o, u, v) {
  const [O, U, V] = [o, u, v].map((p) => new THREE.Vector3(...p)), n = new THREE.Vector3().crossVectors(U, V);
  const at = (a, b, c) => new THREE.Vector3().copy(O).addScaledVector(U, a).addScaledVector(V, b).addScaledVector(n, c).toArray();
  const box = (k, [a0, a1], [b0, b1], [c0, c1], paint, { top = 0, warp = null, turn = 0, tilt = 0 } = {}) => {
    const mid = [(a0 + a1) / 2, (b0 + b1) / 2], corner = (a, b, c) => {
      const t = c > c0 ? top : 0;
      let q = [a + (a < mid[0] ? t : -t), b + (b < mid[1] ? t : -t), c];
      if (turn) { const [x, y] = [q[0] - mid[0], q[1] - mid[1]]; q = [mid[0] + x * Math.cos(turn) - y * Math.sin(turn), mid[1] + x * Math.sin(turn) + y * Math.cos(turn), q[2]]; }
      if (tilt) { const [y, z] = [q[1] - b0, q[2] - c0]; q = [q[0], b0 + y * Math.cos(tilt) - z * Math.sin(tilt), c0 + y * Math.sin(tilt) + z * Math.cos(tilt)]; }
      return at(...(warp ? warp(...q) : q));
    };
    const c = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]], lo = c.map(([a, b]) => corner(a, b, c0)), hi = c.map(([a, b]) => corner(a, b, c1)), pos = [], uv = [];
    const quad = (A, B, C, D, w, h) => { pos.push(...A, ...B, ...C, ...A, ...C, ...D); uv.push(0, 0, w, 0, w, h, 0, 0, w, h, 0, h); };
    quad(...hi, a1 - a0, b1 - b0);
    quad(lo[3], lo[2], lo[1], lo[0], a1 - a0, b1 - b0);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(lo[i], lo[j], hi[j], hi[i], Math.hypot(c[j][0] - c[i][0], c[j][1] - c[i][1]), c1 - c0); }
    const g = flat(pos);
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv.map((x, i) => x + hash(Math.round(a0 * 7 + b0 * 3), i % 2) * 3), 2));
    k.other(g, paint);
  };
  return { at, box, u: U.toArray(), v: V.toArray(), n: n.toArray() };
}
const minus = (v) => v.map((x) => -x);
const times = (v, s) => v.map((x) => x * s);

/** What a blast leaves round a hole `L` by `H` and `D` deep in face `f`: plate peeled outward along its rim, pipes cut short in it. */
export function torn(k, f, { L, H, D, salt }) {
  const r = (i) => hash(i, salt), bend = (i) => (a, b, c) => [a + 1.3 * (r(i) - 0.5) * c * c, b + 1.3 * (r(i + 5) - 0.5) * c * c, c];
  for (let i = 0; i < 9; i++) {
    const t = i / 9, long = t < 0.5, a = long ? -L / 2 + (t * 2) * L : (t < 0.75 ? -L / 2 : L / 2 - 0.1), b = long ? (i % 2 ? H / 2 - 0.12 : -H / 2) : -H / 2 + (t % 0.25) * 4 * H * 0.8;
    f.box(k, [a, a + 0.35 + 0.5 * r(i + 60)], [b, b + 0.12], [D * 0.5, D + 0.5 + 0.9 * r(i + 70)], i % 3 ? 'patch' : 'body', { top: 0.14, turn: (r(i + 80) - 0.5) * 1.6, warp: bend(i + 90) });
  }
  for (let i = 0; i < 6; i++) k.rod(f.at((r(i + 100) - 0.5) * L * 0.9, (r(i + 110) - 0.5) * H * 0.8, 0), f.at((r(i + 120) - 0.5) * L, (r(i + 130) - 0.5) * H, D * (0.6 + 0.8 * r(i + 140))), 0.05, { seg: 5, paint: 'metal' });
}

/**
 * Twin gun `name` sunk in the hull at `at`, `r` its size (`up` -1: hung under it): a well with a raised lip, a low house
 * with sloped cheeks, two sleeved barrels whose muzzles glow with its dial. It is aimed by its fitting's `yaw` and `pitch`
 * (radians about the ship's own up and right: 0 forward), its barrels run back by `kick`. Gone, a burst ring is left.
 */
export function twinGun(k, rig, name, at, r, up = 1) {
  k.place(at, r, () => {
    k.drum([0, 0], [[-0.7, 1.55, 1.55, 'body'], [0.12, 1.5, 1.5, 'body'], [0.2, 1.38, 1.38, 'patch'], [0.2, 1.24, 1.24, 'dark'], [-0.06, 1.2, 1.2, 'soot'], [-0.06, 0.01, 0.01, 'soot']], { stand: [0, 0], seg: 16, both: false });
    rig.act(name, {}, () => k.move([0, 0, 0], ({ fittings }) => ({ turn: [0, fittings[name].yaw, 0] }), () => {
      k.hull([[-1.1, 0.66, 0.1, 0.3], [-0.6, 0.92, 0.42, 0.3], [0.5, 0.96, 0.52, 0.3], [1.0, 0.62, 0.32, 0.3]], { section: 'belt', paint: (z, q) => (Math.abs(q) < 2 && z > 0.2 ? 'patch' : 'body') });
      k.move([0, 0.1, -0.7], ({ fittings }) => ({ turn: [fittings[name].pitch, 0, 0], slide: [0, 0, 0.35 * r * fittings[name].kick] }), () => {
        for (const x of [-0.36, 0.36]) {
          k.rod([x, 0.1, -0.7], [x, 0.1, -1.5], 0.24, { r1: 0.2, paint: 'dark' });
          k.rod([x, 0.1, -1.4], [x, 0.1, -2.7], 0.13, { r1: 0.11, paint: 'metal' });
          k.rod([x, 0.1, -2.5], [x, 0.1, -2.85], 0.18, { paint: 'dark' });
          k.rod([x, 0.1, -2.8], [x, 0.1, -2.87], 0.12, { paint: 'lamp' });
        }
      });
    }));
    rig.act(name, { when: 'gone' }, () => {
      const f = face([0, -0.1, 0], [1, 0, 0], [0, 0, -1]);
      torn(k, f, { L: 1.9, H: 1.9, D: 0.4, salt: at[2] });
      f.box(k, [-0.8, 0.5], [-0.7, 0.6], [0.05, 0.45], 'dark', { top: 0.25, turn: 0.5 });
    });
  }, up);
}

const ROUND = 11; // a missile's sides: there are 56 of them, and most of a warship's triangles are theirs

/** A missile standing at [a, b] of face `f` from `c0`, `h` tall: a pale body, dark bands, a long nose with a dark tip above a coloured collar. */
function missile(k, f, a, b, c0, h, r) {
  const p = (t) => f.at(a, b, c0 + h * t);
  k.rod(p(0), p(0.56), r, { seg: ROUND, paint: 'flesh' });
  for (const t of [0.12, 0.42]) k.rod(p(t), p(t + 0.06), r * 1.07, { seg: ROUND, paint: 'dark' });
  k.rod(p(0.56), p(0.62), r, { seg: ROUND, paint: 'accent' });
  k.rod(p(0.62), p(0.82), r, { r1: r * 0.72, seg: ROUND, paint: 'flesh' });
  k.rod(p(0.82), p(1), r * 0.72, { r1: r * 0.08, seg: ROUND, paint: 'dark' });
}

/** How a bank of launch doors is laid out (see bank): the walls between its cells, how wide and high each is, and `cells`, each its near corner along the face and up it, in the order their missiles go. */
export function bankCells({ L, H, cols = 4, rows = 2 }) {
  const wall = 0.17, w = (L - wall * (cols + 1)) / cols, h = (H - wall * (rows + 1)) / rows;
  const cells = Array.from({ length: cols * rows }, (_, n) => [-L / 2 + wall + Math.floor(n / rows) * (w + wall), -H / 2 + wall + (n % rows) * (h + wall)]);
  return { wall, w, h, cells };
}

/**
 * Bank of launch doors `name` on face `f`: `cols` by `rows` (1 or 2) cells in a heavy frame, a lid over each, the upper
 * row's hinged at its top and the lower's at its foot, so a bank opens like a bud. Its middle is the face's origin, `L`
 * long, `H` high, `D` deep. Its missiles rise a little as it opens, and go one by one as they are spent. Gone, it leaves
 * the pit: bent dividers, lids hanging, plates peeled out; one that is never `lost` has none of that.
 */
export function bank(k, rig, name, f, { L, H, D, cols = 4, rows = 2, salt = 0, lost = true }) {
  const { wall, w, h, cells } = bankCells({ L, H, cols, rows }), count = cells.length;
  const bars = Array.from({ length: rows + 1 }, (_, i) => -H / 2 + i * (h + wall)), rim = (i) => i === 0 || i === rows;
  rig.act(name, {}, () => {
    for (let i = 0; i <= cols; i++) { const a = -L / 2 + i * (w + wall); f.box(k, [a, a + wall], [-H / 2, H / 2], [0, D + (i % cols ? 0.02 : 0.2)], i % cols ? 'dark' : 'patch', { top: 0.02 }); }
    for (const [i, b] of bars.entries()) f.box(k, [-L / 2, L / 2], [b, b + wall], [0, D + (rim(i) ? 0.2 : 0.02)], rim(i) ? 'patch' : 'dark', { top: 0.02 });
    if (rows > 1) for (const a of [-L / 2 + 0.3, L / 2 - 0.46]) f.box(k, [a, a + 0.16], [-0.16, 0.16], [D, D + 0.22], 'dark', { top: 0.03 });
  });
  for (let row = 0; row < rows; row++) for (let i = 0; i < cols; i++) {
    const n = i * rows + row, [a, b] = cells[n], up = row === rows - 1, delay = (n + 0.5) / count;
    // The cell: a strip of light up each wall, and its missile.
    rig.act(name, {}, () => { for (const s of [0, 1]) f.box(k, [a + 0.02 + s * (w - 0.1), a + 0.08 + s * (w - 0.1)], [b + 0.12, b + h - 0.12], [D - 0.46, D - 0.26], 'lamp'); });
    rig.act(name, { how: 'round', delay, way: times(f.n, 0.8) }, () => missile(k, f, a + w / 2, b + h / 2, 0.12, D - 0.2, Math.min(w, h) * 0.3));
    rig.act(name, { how: 'turn', delay, hinge: f.at(a + w / 2, up ? b + h : b, D + 0.02), axis: up ? minus(f.u) : f.u }, () => {
      f.box(k, [a + 0.02, a + w - 0.02], [b + 0.02, b + h - 0.02], [D - 0.12, D + 0.05], 'body', { top: 0.03 });
      f.box(k, [a + 0.16, a + w - 0.16], [b + 0.18, b + h - 0.18], [D + 0.05, D + 0.11], (i + row) % 3 ? 'body' : 'patch', { top: 0.04 });
      f.box(k, [a + 0.1, a + w - 0.1], up ? [b + 0.05, b + 0.13] : [b + h - 0.13, b + h - 0.05], [D + 0.05, D + 0.09], 'accent');
      for (const s of [0.2, 0.7]) f.box(k, [a + w * s, a + w * s + 0.12], up ? [b + h - 0.1, b + h + 0.04] : [b - 0.04, b + 0.1], [D - 0.02, D + 0.14], 'metal');
    });
  }
  if (!lost) return;
  rig.act(name, { when: 'gone' }, () => {
    const r = (i) => hash(i, salt), bend = (i, much) => (a, b, c) => [a + much * (r(i) - 0.5) * c * c, b + much * (r(i + 5) - 0.5) * c * c, c];
    for (let i = 0; i <= cols; i++) { const a = -L / 2 + i * (w + wall), top = D * (i % cols ? 0.25 + 0.75 * r(i) : 0.9); f.box(k, [a, a + wall * 0.8], [-H / 2, H / 2 - (i % cols ? H * 0.5 * r(i + 9) : 0)], [0, top], i % cols ? 'dark' : 'patch', { warp: bend(i, 0.8), top: 0.02 }); }
    for (const [i, b] of bars.entries()) for (let j = 0; j < 3; j++) if (r(i * 3 + j + 20) > 0.25) f.box(k, [-L / 2 + (j * L) / 3, -L / 2 + ((j + 0.9) * L) / 3], [b, b + wall * 0.8], [0, D * (0.4 + 0.6 * r(i + j * 5 + 30))], 'dark', { warp: bend(i * 3 + j + 40, 1.1), top: 0.02 });
    torn(k, f, { L, H, D, salt });
    for (const [i, c] of [[1, 0.5], [2, 0.32], [cols - 1, 0.42]]) f.box(k, [-L / 2 + i * (w + wall) + 0.1, -L / 2 + i * (w + wall) + 0.1 + w * 0.8], [H * (c - 0.5), H * (c - 0.5) + h * 0.7], [D * 0.7, D * 0.7 + 0.14], 'body', { turn: (r(i + 50) - 0.5) * 2, tilt: 0.5 + r(i + 51), top: 0.03 });
  });
}

/** Great hatch `name` on face `f`: a coaming, two leaves that open outward, and a heavy torpedo under them, its nose along `u`. */
export function hatch(k, rig, name, f, { L, H, D, salt = 0 }) {
  const wall = 0.2;
  for (const s of [-1, 1]) {
    f.box(k, [-L / 2, L / 2], s > 0 ? [H / 2 - wall, H / 2] : [-H / 2, -H / 2 + wall], [0, D + 0.1], 'body', { top: 0.04 });
    f.box(k, s > 0 ? [L / 2 - wall, L / 2] : [-L / 2, -L / 2 + wall], [-H / 2, H / 2], [0, D + 0.1], 'body', { top: 0.04 });
  }
  f.box(k, [-L / 2 + wall, L / 2 - wall], [-H / 2 + wall, H / 2 - wall], [0, 0.03], 'soot');
  rig.act(name, {}, () => { for (const s of [-1, 1]) f.box(k, [-L / 2 + 0.3, L / 2 - 0.3], [s * (H / 2 - 0.32) - 0.05, s * (H / 2 - 0.32) + 0.05], [0.04, 0.12], 'lamp'); });
  // Shut, it lies under the deck; it is lifted out as the leaves open.
  const r = H * 0.2, sunk = D - 0.12 - r * 1.1;
  rig.act(name, { how: 'round', delay: 0.5, way: times(f.n, r + 0.35 - sunk) }, () => {
    const p = (t) => f.at(-L / 2 + 0.35 + (L - 0.7) * t, 0, sunk);
    k.rod(p(0.06), p(0.74), r, { seg: 14, paint: 'metal' });
    k.rod(p(0.74), p(0.9), r, { r1: r * 0.7, seg: 14, paint: 'flesh' });
    k.rod(p(0.9), p(1), r * 0.7, { r1: r * 0.1, seg: 14, paint: 'flesh' });
    for (const t of [0.22, 0.6]) k.rod(p(t), p(t + 0.05), r * 1.1, { seg: 14, paint: 'accent' });
    k.rod(p(0), p(0.06), r * 0.7, { r1: r, seg: 14, paint: 'dark' });
  });
  for (const s of [1, -1]) rig.act(name, { how: 'turn', delay: 0.3, hinge: f.at(0, s * (H / 2 - wall), D), axis: s > 0 ? minus(f.u) : f.u }, () => {
    const b = s > 0 ? [0.03, H / 2 - wall] : [-H / 2 + wall, -0.03];
    f.box(k, [-L / 2 + wall, L / 2 - wall], b, [D - 0.1, D + 0.05], 'patch', { top: 0.03 });
    for (let i = 0; i < 4; i++) f.box(k, [-L / 2 + wall + 0.15 + (i * (L - 0.7)) / 4, -L / 2 + wall + 0.15 + ((i + 0.82) * (L - 0.7)) / 4], [b[0] + 0.12, b[1] - 0.12], [D + 0.05, D + 0.12], 'body', { top: 0.05 });
    f.box(k, [-L / 2 + wall + 0.05, L / 2 - wall - 0.05], s > 0 ? [0.03, 0.11] : [-0.11, -0.03], [D + 0.05, D + 0.1], 'accent');
  });
  rig.act(name, { when: 'gone' }, () => {
    for (let i = 0; i < 6; i++) { const b = (i % 2 ? 1 : -1) * (H / 2 - 0.15); f.box(k, [-L / 2 + (i * L) / 6, -L / 2 + ((i + 0.7) * L) / 6], [b, b + 0.12], [0.1, 0.9 + hash(i, salt)], i % 3 ? 'dark' : 'body', { top: 0.12, turn: (hash(i + 9, salt) - 0.5) * 1.4 }); }
  });
}

/** Box of rocket tubes `name` on face `f`: six by two of them in a well whose rim slopes back into the plating. Its tubes glow down their throats with its dial. */
export function rocketBox(k, rig, name, f, { salt = 0 } = {}) {
  const X = [-2.15, -1.55, 1.55, 2.15], Y = [-0.95, -0.52, 0.52, 0.95], clamp = (v, m) => Math.max(-m, Math.min(m, v));
  const slope = (x, y, c) => (c > 0 ? [clamp(x, 1.66), clamp(y, 0.63), c] : [x, y, c]);
  for (const [x, y] of [[[X[0], X[3]], [Y[2], Y[3]]], [[X[0], X[3]], [Y[0], Y[1]]], [[X[0], X[1]], [Y[0], Y[3]]], [[X[2], X[3]], [Y[0], Y[3]]]]) f.box(k, x, y, [-0.3, 0.26], 'body', { warp: slope });
  f.box(k, [-1.6, 1.6], [-0.52, 0.52], [-0.1, 0.1], 'soot');
  rig.act(name, {}, () => {
    for (let i = 0; i < 6; i++) for (const y of [-0.25, 0.25]) {
      const x = -1.3 + i * 0.52;
      k.rod(f.at(x, y, 0), f.at(x, y, 0.18), 0.2, { paint: 'metal' });
      k.rod(f.at(x, y, 0.16), f.at(x, y, 0.2), 0.14, { paint: 'lamp' }); // dark till it is lit
    }
  });
  rig.act(name, { when: 'gone' }, () => torn(k, f, { L: 3.2, H: 1.1, D: 0.3, salt }));
}

