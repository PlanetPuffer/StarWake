// What the three heavy forts are built of: masses of armour plated cell by cell, a satellite's berth with its blast
// doors, the guard bay under the belly, the forts' own turrets and casemate cannons, sound horns and solar wings.
// Kit units; forward is -z, up +y.
import { skinned, slabOn, crystal, truss, solar, lerp, hash, v3 } from './common.js';
import { satellite } from './satellite.js';

const { sub, add, mul, cross, unit } = v3;
const len = (a) => Math.hypot(...a);

/** Armour on the flat face `q` (four corners, in order round it), facing away from `inside`: plates cell by cell, with hatches, vents, ports and pipes. */
export function armour(k, q, inside, salt = 0, { cell = 3, rise = 0.24, stripe = false } = {}) {
  const mid = mul(q.reduce((a, b) => add(a, b), [0, 0, 0]), 0.25);
  let f = q;
  if (cross(sub(f[2], f[0]), sub(f[3], f[1])).reduce((s, v, i) => s + v * (mid[i] - inside[i]), 0) < 0) f = [q[1], q[0], q[3], q[2]];
  const U = (len(sub(f[1], f[0])) + len(sub(f[2], f[3]))) / 2, V = (len(sub(f[3], f[0])) + len(sub(f[2], f[1]))) / 2;
  if (U < 0.9 || V < 0.9) return;
  const nu = Math.max(1, Math.round(U / cell)), nv = Math.max(1, Math.round(V / cell)), gu = 0.09 / U, gv = 0.09 / V;
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const u = [i / nu + gu, (i + 1) / nu - gu], v = [j / nv + gv, (j + 1) / nv - gv], h = hash(i * 13 + j * 5, salt), g = hash(i * 7 + j * 11, salt + 3);
    const at = (a, b) => [lerp(u[0], u[1], a), lerp(u[0], u[1], b)], up = (a, b) => [lerp(v[0], v[1], a), lerp(v[0], v[1], b)];
    const high = rise * (g > 0.82 ? 1.6 : 1);
    slabOn(k, f, u, v, h > 0.72 ? 'patch' : 'body', high);
    if (g < 0.14) { slabOn(k, f, at(0.22, 0.72), up(0.2, 0.75), 'dark', high + 0.08); slabOn(k, f, at(0.28, 0.66), up(0.27, 0.68), 'patch', high + 0.14); }
    else if (g < 0.26) for (let n = 0; n < 4; n++) slabOn(k, f, at(0.18, 0.82), up(0.2 + n * 0.17, 0.28 + n * 0.17), 'soot', high + 0.05);
    else if (g < 0.36) for (let n = 0; n < 4; n++) slabOn(k, f, at(0.14 + n * 0.2, 0.25 + n * 0.2), up(0.6, 0.74), 'vein', high + 0.04);
    else if (g < 0.44) for (const a of [0.2, 0.34]) slabOn(k, f, at(a, a + 0.07), up(0.02, 0.98), 'metal', high + 0.16);
  }
  if (stripe) slabOn(k, f, [0.01, 0.99], [0.82, 0.93], 'accent', rise + 0.2);
}

/** A mass of armour through `loops` (each the same points in turn): the body dark, every face of it armoured, its ends too if they have four corners. `stripe(edge, row)`: a green band there. */
export function mass(k, loops, { salt = 0, cell = 3, rise = 0.24, stripe = () => false, skip = () => false, caps = [true, true] } = {}) {
  skinned(k, loops, () => 'dark', ['patch', 'patch']);
  const all = loops.flat(), inside = mul(all.reduce((a, b) => add(a, b), [0, 0, 0]), 1 / all.length), n = loops[0].length;
  for (let i = 0; i < loops.length - 1; i++) for (let j = 0; j < n; j++) if (!skip(j, i)) {
    armour(k, [loops[i][j], loops[i][(j + 1) % n], loops[i + 1][(j + 1) % n], loops[i + 1][j]], inside, salt + i * 17 + j, { cell, rise, stripe: stripe(j, i) });
  }
  if (n === 4) [loops[0], loops.at(-1)].forEach((l, e) => { if (caps[e]) armour(k, l, inside, salt + 99 + e, { cell, rise }); });
}

/** Loops for `mass`: an eight-cornered section (x0..x1 by y0..y1, corners cut `c`) at z. */
export const oct = (z, x0, x1, y0, y1, c) => [[x0 + c, y0, z], [x1 - c, y0, z], [x1, y0 + c, z], [x1, y1 - c, z], [x1 - c, y1, z], [x0 + c, y1, z], [x0, y1 - c, z], [x0, y0 + c, z]];
/** Loops for `mass`: a four-cornered block's rectangle in plan at height y. */
export const slab = (y, x0, x1, z0, z1) => [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];

/** `draw()` turned `yaw` about the upright and moved to `at`. */
export function placed(k, at, yaw, draw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  k.turned(([x, y, z]) => [at[0] + x * c + z * s, at[1] + y, at[2] - x * s + z * c], draw);
}

/**
 * A satellite's berth, its mouth at `at` facing -z turned `yaw`: a deep armoured frame standing off the hull, a lit
 * floor, two clamp arms, two blast doors. `state`: 'docked' (a satellite in it), 'open' (empty and lit), 'shut'.
 */
export function berth(k, at, yaw, state) {
  placed(k, at, yaw, () => {
    const W = 3.3, H = 3.4, T = 0.9, D = 2.2;
    // The back of the bay and its frame: four heavy sides that run back into the hull.
    k.box([2 * W + T, 2 * H + T, 0.6], [0, 0, D], { paint: 'dark', both: false });
    for (const s of [-1, 1]) {
      mass(k, [oct(-0.2, s * W - T / 2, s * W + T / 2, -H - T / 2, H + T / 2, 0.25), oct(D + 0.8, s * W - T / 2, s * W + T / 2, -H - T / 2, H + T / 2, 0.25)], { salt: 3 + s, cell: 2.4, rise: 0.12 });
      mass(k, [oct(-0.2, -W - T / 2, W + T / 2, s * H - T / 2, s * H + T / 2, 0.25), oct(D + 0.8, -W - T / 2, W + T / 2, s * H - T / 2, s * H + T / 2, 0.25)], { salt: 9 + s, cell: 2.4, rise: 0.12, stripe: (j) => (s > 0 ? j === 4 : j === 0) });
      k.box([0.18, 2 * H - 2.2, 0.3], [s * (W - 0.55), 0, D - 0.4], { paint: 'lamp', both: false, cut: 0 });
      for (const y of [-H + 1.1, H - 1.1]) { k.box([0.5, 0.5, 0.5], [s * (W - 0.7), y, D - 0.5], { paint: 'metal', both: false }); }
      for (let n = 0; n < 5; n++) k.box([0.55, 0.3, 0.12], [-1.6 + n * 0.8, s * (H - 0.52), 0.5], { paint: n % 2 ? 'vein' : 'soot', both: false, cut: 0 });
    }
    if (state === 'docked') k.turned(([x, y, z]) => [x * 1.05, y * 1.05 - 0.3, z * 1.05 - 0.55], () => satellite(k, false));
    if (state !== 'shut') {
      // The clamps: two arms from the sides, closed on the satellite or spread for the next.
      for (const s of [-1, 1]) {
        const far = state === 'docked' ? 1.5 : 2.2;
        k.rod([s * (W - 0.3), -1.6, D - 0.3], [s * far, -2.1, 0.9], 0.28, { seg: 4, paint: 'patch' });
        k.rod([s * far, -2.1, 0.9], [s * (far - 0.35), -1.0, 0.6], 0.22, { seg: 4, paint: 'accent' });
      }
      if (state === 'open') {
        for (const x of [-1.0, 1.0]) k.rod([x, -H + 0.7, D - 0.2], [x, -H + 0.7, 0.1], 0.18, { seg: 4, paint: 'metal' });
        for (const y of [-1.2, 0, 1.2]) k.box([2.6, 0.22, 0.2], [0, y, D - 0.4], { paint: 'lamp', both: false, cut: 0 });
        k.box([1.3, 1.6, 0.7], [0, 0, D - 0.5], { paint: 'patch', both: false });
      }
    }
    // The blast doors: shut across the mouth, or drawn back to its sides.
    for (const s of [-1, 1]) {
      const [a, b] = state === 'shut' ? [s * 0.06, s * (W - 0.4)] : [s * (W - 0.42), s * (W - 0.05)], x = (a + b) / 2, w = Math.abs(b - a);
      k.box([w, 2 * H - 0.9, 0.5], [x, 0, 0.15], { paint: 'patch', both: false });
      if (state === 'shut') {
        for (let j = 0; j < 3; j++) k.box([w - 0.4, 1.6, 0.25], [x, -1.9 + j * 1.9, -0.15], { paint: j === 1 ? 'body' : 'patch', both: false });
        for (let n = 0; n < 5; n++) k.box([0.45, 0.45, 0.14], [s * 0.45, -2.2 + n * 1.1, -0.34], { paint: n % 2 ? 'accent' : 'soot', both: false, cut: 0 });
      }
    }
  });
}

/**
 * The guard bay under a belly at height `y`, about (cx, cz): a skirt of four armoured walls, a lit deck with launch
 * rails and cradles, and two doors on its long edges, shut or hanging `open`.
 */
export function bay(k, [cx, y, cz], w, d, open, deep = 3.4) {
  const [X, Z, low] = [w / 2, d / 2, y - deep];
  // The walls, each a solid from the belly down to the sill, leaning in a little.
  for (const s of [-1, 1]) {
    mass(k, [slab(y + 0.4, cx + s * (X + 2.6), cx + s * X, cz - Z - 1.6, cz + Z + 1.6), slab(low, cx + s * (X + 1), cx + s * X, cz - Z - 0.8, cz + Z + 0.8)], { salt: 40 + s, caps: [false, true] });
    mass(k, [slab(y + 0.4, cx - X, cx + X, cz + s * (Z + 1.6), cz + s * Z), slab(low, cx - X, cx + X, cz + s * (Z + 0.8), cz + s * Z)], { salt: 50 + s, caps: [false, true] });
    k.box([w, 0.35, 0.5], [cx, low + 0.1, cz + s * (Z - 0.2)], { paint: 'accent', both: false, cut: 0 });
  }
  k.box([w, 0.5, d], [cx, y + 0.2, cz], { paint: 'dark', both: false });
  // Rails fore and aft under the deck, a cradle at every place, lamps between.
  const cols = Math.max(3, Math.round(w / 3.4));
  for (let c = 0; c < cols; c++) {
    const x = cx - X + ((c + 0.5) * w) / cols;
    for (const dx of [-0.5, 0.5]) k.rod([x + dx, y - 0.5, cz - Z + 0.3], [x + dx, y - 0.5, cz + Z - 0.3], 0.16, { seg: 4, paint: 'metal' });
    for (let r = 0; r < 4; r++) {
      const z = cz - Z + ((r + 0.5) * d) / 4;
      k.box([1.5, 0.35, 0.45], [x, y - 0.55, z], { paint: 'patch', both: false, cut: 0 });
      for (const dx of [-0.62, 0.62]) k.rod([x + dx, y - 0.6, z], [x + dx * 0.6, y - 1.7, z], 0.13, { seg: 4, paint: 'accent' });
    }
    if (c) for (let r = 0; r < 3; r++) k.box([0.25, 0.15, d / 5], [cx - X + (c * w) / cols, y - 0.1, cz - Z + ((r + 0.5) * d) / 3], { paint: 'lamp', both: false, cut: 0 });
  }
  // The doors: each hinged along its outer edge at the sill, its armour outward.
  for (const s of [-1, 1]) {
    const a = open ? 1.75 : 0, hx = cx + s * X, hy = low - 0.2;
    k.turned(([x, yy, z]) => [hx - s * (x * Math.cos(a) - yy * Math.sin(a)), hy - x * Math.sin(a) - yy * Math.cos(a), cz + s * z], () => {
      // Its own frame: x from the hinge toward the middle, y outward (down when shut).
      mass(k, [slab(-0.3, 0.1, X - 0.05, -Z, Z), slab(0.4, 0.1, X - 0.05, -Z, Z)], { salt: 60 + s, cell: 2.6, rise: 0.16, skip: () => false });
      for (let n = 0; n < 4; n++) k.box([X - 0.8, 0.3, 0.4], [X / 2, -0.45, -Z + 0.8 + (n * (d - 1.6)) / 3], { paint: 'metal', both: false, cut: 0 });
      for (let n = 0; n < 5; n++) k.box([0.55, 0.12, 0.8], [X - 0.45, 0.72, -Z + 0.9 + (n * (d - 1.8)) / 4], { paint: n % 2 ? 'soot' : 'accent', both: false, cut: 0 });
    });
    for (let z = -Z + 0.5; z < Z; z += (d - 1.6) / 3) k.rod([hx, hy, cz + z - 0.1], [hx, hy, cz + z + 1.0], 0.42, { seg: 6, paint: 'metal' });
  }
}

/** A frame standing on `n` at `p`, `s` big: `draw()` has +y out along n, -z toward the fort's front (or its top, on a face that looks fore or aft). */
function mounted(k, p, n, s, draw) {
  const up = unit(n), ref = Math.abs(up[2]) > 0.8 ? [0, -1, 0] : [0, 0, 1], a = unit(cross(up, ref)), b = cross(a, up);
  k.turned(([x, y, z]) => [0, 1, 2].map((i) => p[i] + s * (x * a[i] + y * up[i] + z * b[i])), draw);
}

/** The forts' own turret, in its own frame (+y out of what carries it): its height to the trunnions. */
export const PIVOT = 1.9;
const hex = (y, r) => Array.from({ length: 6 }, (_, i) => [Math.cos((i * Math.PI) / 3) * r, y, Math.sin((i * Math.PI) / 3) * r]);

/** Its fixed ring. */
export function turretRing(k) {
  skinned(k, [hex(-0.6, 2.1), hex(0.15, 2.0), hex(0.35, 1.5)], (j, i) => (i ? 'metal' : 'dark'), ['dark', 'patch']);
}

/** What turns: the turning floor and two kite-shaped cheeks with their trunnions. */
export function turretYoke(k) {
  skinned(k, [hex(0.3, 1.45), hex(0.75, 1.1)], (j) => (j % 2 ? 'patch' : 'body'), ['dark', 'patch']);
  for (const side of [-1, 1]) {
    const kite = [[0.95, 0.5], [0.65, 2.45], [0, 2.75], [-0.7, 2.1], [-1.15, 0.5]];
    skinned(k, [0.85, 1.25].map((x) => kite.map(([z, y]) => [side * x, y, z])), (j, i) => (i === 1 || i === 2 ? 'accent' : 'body'), ['patch', 'body']);
    k.rod([side * 0.6, 1.9, 0], [side * 1.45, 1.9, 0], 0.34, { seg: 6, paint: 'metal' });
  }
}

/** What lifts, about its trunnions: a faceted head with two long barrels one over the other, a crystal in the fork. */
export function turretHead(k) {
  const ring = (z, w, h) => [[0, h, z], [w, h * 0.25, z], [w * 0.7, -h * 0.8, z], [-w * 0.7, -h * 0.8, z], [-w, h * 0.25, z]];
  skinned(k, [ring(1.2, 0.45, 0.55), ring(0.4, 0.8, 0.95), ring(-0.65, 0.68, 0.85), ring(-1.35, 0.38, 0.68)], (j, i) => (i === 1 && (j === 0 || j === 4) ? 'body' : j === 2 ? 'dark' : 'patch'), ['dark', 'dark']);
  for (const y of [0.5, -0.5]) {
    k.rod([0, y, -1.0], [0, y, -2.5], 0.32, { seg: 6, paint: 'body' });
    k.rod([0, y, -2.4], [0, y, -4.4], 0.19, { seg: 6, paint: 'metal' });
    k.box([0.55, 0.38, 0.4], [0, y, -4.35], { paint: 'dark', both: false, cut: 0 });
  }
  k.rod([0, -0.5, -3.2], [0, 0.5, -3.2], 0.1, { seg: 4, paint: 'dark' });
  crystal(k, [0, 0, -2.1], 0.27, 0.62);
  k.box([0.7, 0.16, 0.9], [0, 0.98, 0.1], { paint: 'accent', both: false, cut: 0 });
}

/** The whole turret on the face at `p` looking `n`, turned `yaw` about n and lifted `lift` from level, `s` big. */
export function turret(k, p, n, yaw = 0, lift = 0.25, s = 1) {
  mounted(k, p, n, s, () => {
    turretRing(k);
    placed(k, [0, 0, 0], yaw, () => {
      turretYoke(k);
      const c = Math.cos(lift), q = Math.sin(lift);
      k.turned(([x, y, z]) => [x, PIVOT + y * c - z * q, y * q + z * c], () => turretHead(k));
    });
  });
}

/** A heavy casemate cannon out of the face at `p`, firing along `dir`: a wedge mantlet and one long sleeved barrel. */
export function casemate(k, p, dir, s = 1) {
  mounted(k, p, dir, s, () => {
    const box = (y, w, h) => [[-w, y, -h], [w, y, -h], [w, y, h], [-w, y, h]];
    mass(k, [box(-0.5, 1.7, 1.4), box(0.8, 1.5, 1.2), box(1.4, 0.9, 0.7)], { salt: 70, cell: 2, rise: 0.12 });
    k.rod([0, 1.2, 0], [0, 3.0, 0], 0.55, { seg: 8, paint: 'body' });
    k.rod([0, 2.8, 0], [0, 5.6, 0], 0.32, { seg: 8, paint: 'metal' });
    k.rod([0, 5.3, 0], [0, 5.9, 0], 0.5, { seg: 8, paint: 'dark' });
    k.rod([0, 3.0, 0], [0, 3.35, 0], 0.62, { seg: 8, paint: 'accent' });
  });
}

/**
 * A sound horn's mouth at `at` facing -z turned `yaw`, `w` by `h`, `deep` to its throat: four thick flaring walls of
 * armour, pale inside, a green lip, reed bars and a crystal in the throat.
 */
export function horn(k, at, w, h, deep, yaw = 0, salt = 0) {
  placed(k, at, yaw, () => {
    const t = Math.min(w, h) * 0.11, corner = (x, y, z) => [x, y, z];
    const ring = (W, H, z) => [corner(-W / 2, -H / 2, z), corner(W / 2, -H / 2, z), corner(W / 2, H / 2, z), corner(-W / 2, H / 2, z)];
    const mouth = ring(w, h, 0), lip = ring(w - 2 * t, h - 2 * t, 0), neck = ring(w * 0.62, h * 0.62, deep), throat = ring(w * 0.34, h * 0.34, deep);
    for (let j = 0; j < 4; j++) {
      const m = (j + 1) % 4, a = [mouth[j], mouth[m], lip[m], lip[j]], b = [neck[j], neck[m], throat[m], throat[j]];
      skinned(k, [a, b], (e) => (e === 2 ? 'flesh' : 'patch'), ['body', 'dark']);
      armour(k, [mouth[j], mouth[m], neck[m], neck[j]], [0, 0, deep / 2], salt + j, { cell: 2.6, rise: 0.14 });
      // The lip, and the reeds down the inside of the wall.
      k.rod(mul(add(mouth[j], lip[j]), 0.5), mul(add(mouth[m], lip[m]), 0.5), t * 0.42, { seg: 4, paint: 'accent' });
      for (const u of [0.3, 0.5, 0.7]) {
        const p = add(lip[j], mul(sub(lip[m], lip[j]), u)), q = add(throat[j], mul(sub(throat[m], throat[j]), u));
        k.rod(add(p, mul(sub(q, p), 0.18)), add(p, mul(sub(q, p), 0.95)), Math.min(w, h) * 0.014, { seg: 4, paint: 'metal' });
      }
    }
    k.box([w * 0.4, h * 0.4, 0.5], [0, 0, deep], { paint: 'soot', both: false });
    for (let n = -1; n <= 1; n++) k.rod([-w * 0.19, n * h * 0.11, deep - 0.5], [w * 0.19, n * h * 0.11, deep - 0.5], 0.16, { seg: 4, paint: 'vein' });
    crystal(k, [0, 0, deep - 1.5], Math.min(w, h) * 0.09, Math.min(w, h) * 0.16, 'lamp');
  });
}

/** A solar wing on a short stout truss: from `root` out to `to`, then panels `W` along `u` by `H` up, `leaves` of them above and below the boom. */
export function wing(k, root, to, u, W, H, salt = 0) {
  truss(k, root, to, 1.8, { r: 0.28 });
  k.box([2.2, 2.2, 2.2], to, { paint: 'patch', both: false });
  truss(k, to, add(to, mul(u, W + 0.8)), 0.7, { r: 0.14 });
  for (const y of [0.6, -H - 0.6]) solar(k, add(add(to, mul(u, 0.9)), [0, y, 0]), u, [0, 1, 0], W, H, Math.round(W / 2.2), Math.max(2, Math.round(H / 2.6)), { salt: salt + y });
}
