// The old guard's ship, three looks for the owner (docs/superpowers/specs/2026-12-27-old-guard-design.md): a guard ship
// of the beacon road, from before the two navies, in the paint of the beacons and their tender. One great gun, a rack of
// mines at the stern, and a shield he carries like a man does. Each is `draw(k, grown)`: `grown`, half in the living
// hull's hold, as you duel him; else come in, with the scars it left. `act` is his own trick, Hold the post: the shield
// comes round ahead of him and his lamp stands up.
import { arm } from '../../../src/gen/shipkit/arsenal.js';

const mix = (a, b, t) => a + (b - a) * t;
const ring = (z, r, h = r, y = 0, x = 0) => [z, r, h, h, x, y];
const mirrored = (at) => (...a) => { const [x, y, z] = at(...a); return [-x, y, z]; };

/** A strip of light along `path`, `w` wide, lying on what is under it, which faces `way`. */
function thread(k, path, w, way) {
  const n = path.length - 1, norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((c) => c / l); };
  k.drape(path.map((p, i) => {
    const [a, b] = [path[Math.max(0, i - 1)], path[Math.min(n, i + 1)]], d = norm(b.map((v, c) => v - a[c])), h = (w / 2) * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(0.92, 0.12 + i / n)));
    const s = norm([d[1] * way[2] - d[2] * way[1], d[2] * way[0] - d[0] * way[2], d[0] * way[1] - d[1] * way[0]]);
    return [p.map((v, c) => v - s[c] * h), p.map((v, c) => v + s[c] * h)];
  }), { paint: 'fibre', way });
}
/** Where a surface, `at(u, v, off)`, was torn and the living hull closed it: a crooked weld from `from` to `to`, two short ones off it, a thread of light down each. */
function scar(k, at, from, to, { way, w = 0.24, seed = 0 }) {
  const spot = (t) => [0, 1].map((i) => mix(from[i], to[i], t)), long = [to[0] - from[0], to[1] - from[1]];
  const weld = (a, b, wide, n, jag) => {
    const line = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, j = jag * (Math.sin(t * 5.2 + seed) - Math.sin(seed) * (1 - t) - Math.sin(5.2 + seed) * t + 0.3 * Math.sin(Math.PI * t * 5)); return [mix(a[0], b[0], t) - long[1] * j, mix(a[1], b[1], t) + long[0] * j]; });
    const mid = line.map((q) => at(...q, 0)), unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((c) => c / l); };
    const rows = line.map((q, i) => { // across the line, on the surface: a low round bead
      const [p0, p1] = [mid[Math.max(0, i - 1)], mid[Math.min(n, i + 1)]], d = unit(p1.map((c, j) => c - p0[j])), s = unit([d[1] * way[2] - d[2] * way[1], d[2] * way[0] - d[0] * way[2], d[0] * way[1] - d[1] * way[0]]), h = (wide / 2) * (0.3 + 0.7 * Math.sin(Math.PI * mix(0.12, 0.88, i / n)));
      return [[-1, -0.03], [-0.6, 0.05], [0, 0.075], [0.6, 0.05], [1, -0.03]].map(([e, o]) => at(...q, o).map((c, j) => c + s[j] * h * e));
    });
    k.drape(rows, { paint: 'skin', way });
    k.detail(() => thread(k, line.map((q) => at(...q, 0.09)), wide * 0.2, way));
  };
  weld(from, to, w, 14, 0.07);
  for (const [t, side] of [[0.36, 1], [0.66, -1]]) { const [u, v] = spot(t); weld([u, v], [u + long[0] * 0.16 - side * long[1] * 0.2, v + long[1] * 0.16 + side * long[0] * 0.2], w * 0.65, 5, 0.01); }
}
/** Living hull that has a surface in its hold: `n` broad folds, each lying over the one behind it, light in the seam under its lip. */
function growth(k, at, { n = 3, nu = 6, nv = 10, swell = 0.24, way, seed = 0, w = 0.075 }) {
  for (let i = n - 1; i >= 0; i--) {
    const lip = (v, e) => (e + 0.16 * Math.sin(v * 3.4 + seed + i * 1.9)) / n, u0 = (v) => (i ? lip(v, i) - 0.02 : 0), u1 = (v) => (i < n - 1 ? lip(v, i + 1) + 0.09 / n : 1);
    const lift = (u) => 0.03 + swell * (i === n - 1 ? Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.1)) ** 0.6 : 0.25 + 0.75 * u ** 0.8), rim = (v) => Math.sin(Math.PI * v) ** 0.5, go = (u, v, o) => at(mix(u0(v), u1(v), u), v, o);
    const row = (u, f) => [go(u, 0, -0.05), ...Array.from({ length: nv + 1 }, (_, j) => go(u, j / nv, f(j / nv))), go(u, 1, -0.05)];
    k.drape([...Array.from({ length: nu + 1 }, (_, q) => row(q / nu, (v) => 0.02 + lift(q / nu) * rim(v))), row(1, () => -0.05)], { paint: 'skin', way });
    if (i < n - 1) k.detail(() => thread(k, Array.from({ length: 13 }, (_, j) => { const v = mix(0.07, 0.93, j / 12); return at(u1(v) - 0.05 / n, v, 0.045 + swell * rim(v)); }), w, way));
  }
}
/** His lamp: a caged light that stands up out of his back as he holds the post. */
function lamp(k, [x, y, z], r = 0.2) {
  k.drum([x, 0], [[y - 0.16, r * 1.6, r * 1.6, 'dark'], [y + 0.06, r * 1.4, r * 1.4, 'dark'], [y + 0.06, 0.001, 0.001, 'dark']], { seg: 12, both: false, stand: [0, z] });
  k.move([x, y, z], (s) => ({ slide: [0, 0.4 * s.act, 0] }), () => {
    k.drum([x, 0], [[y - 0.38, r * 0.75, r * 0.75, 'metal'], [y - 0.3, r * 0.75, r * 0.75, 'lamp'], [y + 0.04, r * 0.75, r * 0.75, 'accent'], [y + 0.04, r * 1.1, r * 1.1, 'accent'], [y + 0.12, r * 0.7, r * 0.7, 'accent'], [y + 0.12, 0.001, 0.001, 'accent']], { seg: 12, both: false, stand: [0, z] });
    for (const a of [0.4, 2.5, 4.6]) k.rod([x + Math.sin(a) * r * 0.9, y - 0.32, z + Math.cos(a) * r * 0.9], [x + Math.sin(a) * r * 0.9, y + 0.06, z + Math.cos(a) * r * 0.9], 0.024, { paint: 'dark', seg: 5 });
  });
}
/** His one gun, a great rail driver: two bare rails with the light between them, `long` of it ahead of its breech, its mouth at 0. */
function greatGun(k, long = 1.7) {
  k.move([0, 0, 1], (s) => ({ slide: [0, 0, 0.16 * s.kick] }), () => {
    for (const y of [0.21, -0.21]) k.box([0.24, 0.2, long + 0.1], [0, y, long / 2 + 0.05], { paint: 'metal', both: false, cut: 0.04, nose: [0.8, 0.8] });
    k.box([0.07, 0.13, long], [0, 0, long / 2 + 0.04], { paint: 'lamp', both: false, cut: 0 });
    for (const z of [0.12, 0.62]) k.box([0.36, 0.72, 0.18], [0, 0, z * long + 0.1], { paint: z < 0.5 ? 'accent' : 'dark', both: false, cut: 0.05 });
  });
  k.box([0.56, 0.9, 0.7], [0, 0, long + 0.22], { paint: 'patch', both: false, nose: [0.8, 0.86], cut: 0.1 });
  k.box([0.6, 0.94, 0.14], [0, 0, long + 0.4], { paint: 'accent', both: false, cut: 0.1 });
}
/** The mines he drops behind him, in their rack (the game's own dropper). */
const mines = (k, at, u) => arm(k, { guns: [], secondary: [{ at, u }] }, { primary: null, secondaries: [{ id: 'mines', charges: 3 }] });
/** A row of bolt heads. */
const bolts = (k, places, r = 0.035) => k.detail(() => { for (const p of places) k.box([r * 2, r * 2, r * 2], p, { paint: 'metal', both: p[0] > 0, cut: r * 0.6 }); });

/**
 * A curved plate as one closed shape: `at(u, v)` a point of its middle (`u` along it, `v` across), pushed `off` out along
 * `out(u, v)`, from `r0` to `r1` thick over [u0, u1] by [v0, v1].
 */
function plate(k, at, out, [u0, u1], [v0, v1], [r0, r1], paint, { nu = 6, nv = 10, both = true } = {}) {
  const p = (u, v, r) => { const a = at(u, v), n = out(u, v); return a.map((c, i) => c + n[i] * r); }, vs = Array.from({ length: nv + 1 }, (_, i) => mix(v0, v1, i / nv));
  const row = (u, a, b) => [...vs.map((v) => p(u, v, b)), ...[...vs].reverse().map((v) => p(u, v, a)), p(u, vs[0], b)], mid = (r0 + r1) / 2;
  k.drape([row(u0, mid, mid + 1e-4), ...Array.from({ length: nu + 1 }, (_, i) => row(mix(u0, u1, i / nu), r0, r1)), row(u1, mid, mid + 1e-4)], { paint, both });
}

/** A. The Mantle: a round iron hull under a cloak of armour, two great plates, bent once at the shoulder and hung down his sides like walls, that run forward on their rails to stand round his head. */
function mantle(k, grown) {
  const hull = k.hull([ring(-1.95, 0.4), ring(-1.6, 0.62), ring(-0.5, 0.84), ring(0.9, 0.86), ring(1.75, 0.68)], { section: 'round', smooth: true, ends: ['dark', 'dark'] });
  for (const z of [-1.5, 1.3]) k.plate(hull, [z, z + 0.16], [-8, 8], { rise: 0.035, paint: z < 0 ? 'accent' : 'patch' });
  k.place([0, -0.16, -3.35], 1, () => greatGun(k, 1.4));
  // The cupola: an armoured cap with a slit of glass all round its front.
  const slit = k.hull([[-1.62, 0.26, 0.05, 0.3, 0, 0.62], [-1.3, 0.42, 0.12, 0.3, 0, 0.68], [-0.5, 0.44, 0.12, 0.3, 0, 0.74], [-0.1, 0.3, 0.1, 0.3, 0, 0.74]], { section: 'round', smooth: true, paint: 'glass' });
  const cap = k.hull([[-1.74, 0.26, 0.04, 0.03, 0, 0.76], [-1.3, 0.47, 0.17, 0.03, 0, 0.82], [-0.5, 0.49, 0.18, 0.04, 0, 0.87], [0, 0.34, 0.1, 0.2, 0, 0.82]], { section: 'round', smooth: true, paint: 'body' });
  k.plate(cap, [-1.5, -0.1], [-1.2, 1.2], { rise: 0.025, paint: 'accent' });
  // One great round engine.
  k.bell([0, 0, 2.6], 0.64, 0.64, { both: false, long: 1.2, depth: 0.7 });
  k.drum([0, 0], [[1.62, 0.6, 0.6, 'accent'], [1.62, 0.8, 0.8, 'accent'], [1.82, 0.78, 0.78, 'accent'], [1.82, 0.6, 0.6, 'accent']], { seg: 22, both: false });
  lamp(k, [0, 0.95, 0.42]);
  mines(k, [0, 0.72, 1.12], 0.5);
  // The cloak: `v` from his spine down to its hem, `u` from its front edge back. Its lower corners trail.
  const across = (v) => { const q = Math.max(0, v); return q < 0.42 ? [mix(0.58, 1.72, q / 0.42), mix(1.2, 0.86, q / 0.42)] : [mix(1.72, 2.06, (q - 0.42) / 0.58), mix(0.86, -1.02, (q - 0.42) / 0.58)]; }, Z = (u, v) => mix(-1.05 + 0.5 * Math.max(0, v - 0.7) / 0.3, 1.95 - 0.5 * Math.max(0, v - 0.7) / 0.3, u);
  const at = (u, v) => { const [x, y] = across(v), b = 0.1 * Math.sin(Math.PI * u); return [x + b * 0.6, y + b * 0.6, Z(u, v)]; };
  const out = (u, v) => { const [a, b] = [across(Math.max(0.001, v - 0.02)), across(Math.min(1.1, v + 0.02))], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return [-dy / l, dx / l, 0]; };
  k.box([0.2, 0.2, 3.1], [0.64, 0.66, -0.1], { paint: 'dark', rot: [0, 0, -0.8] });
  const part = {};
  k.move([0.9, 0.9, 0.9], (s) => ({ turn: [0.02 * s.act, 0.07 * s.act + 0.02 * s.yaw, 0], slide: [0, 0.03 * s.act, -1.3 * s.act] }), (on) => {
    part.on = on;
    plate(k, at, out, [0, 1], [0, 1], [-0.07, 0.06], 'body');
    plate(k, at, out, [-0.01, 0.075], [0, 1.01], [-0.1, 0.1], 'accent');
    plate(k, at, out, [0.05, 0.98], [0.93, 1.02], [-0.1, 0.1], 'accent', { nv: 2 });
    plate(k, at, out, [0.95, 1.01], [0, 1.01], [-0.09, 0.09], 'patch');
    plate(k, at, out, [0.06, 0.96], [0.6, 0.68], [0.04, 0.1], 'patch', { nv: 2 });
    plate(k, at, out, [0.52, 0.83], [0.71, 0.9], [0.04, 0.09], 'mark', { nu: 1, nv: 2 });
    plate(k, at, out, [0.14, 0.36], [0.1, 0.34], [0.04, 0.09], 'mark', { nu: 1, nv: 2 });
    bolts(k, [0.13, 0.35, 0.65, 0.88].map((u) => at(u, 0.64).map((c, i) => c + out(u, 0.64)[i] * 0.12)), 0.05);
    k.box([0.3, 0.52, 0.9], [0.77, 0.88, 0.35], { paint: 'metal', rot: [0, 0, -0.3] });
  });
  const over = (u, v, off) => { const a = at(u, v), n = out(u, v); return a.map((c, i) => c + n[i] * (off + 0.06)); };
  k.ride(part.on, true, () => (grown ? growth(k, mirrored((u, v, o) => over(mix(0.1, 0.94, u), mix(0.03, 0.91, v), o)), { n: 3, way: [-0.7, 0.7, 0], seed: 1 }) : scar(k, mirrored(over), [0.14, 0.94], [0.92, 0.16], { way: [-0.8, 0.5, 0], seed: 1 })));
  if (!grown) return;
  growth(k, (u, v, o) => hull.at(mix(-1.75, 1.5, u), mix(-6.4, -1.6, v), o), { n: 3, swell: 0.16, way: [-1, 0.1, 0], seed: 2 });
  growth(k, (u, v, o) => cap.at(mix(-1.6, -0.1, u), mix(-3.6, 0.6, v), o), { n: 2, swell: 0.07, way: [-0.7, 0.7, 0], seed: 2 });
}

/** B. The Shieldwall: he stands behind one tall kite shield, split down its middle for his gun; its halves lie back like a ship's bow, and open into a wall. */
function shieldwall(k, grown) {
  const hull = k.hull([[-1.7, 0.34, 0.5, 0.55], [-1.2, 0.5, 0.74, 0.76], [0.2, 0.58, 0.82, 0.84], [1.5, 0.52, 0.8, 0.78], [2.0, 0.44, 0.7, 0.68]].map((r) => [...r, 0, -0.1]), { section: 'round', smooth: true, ends: ['dark', 'dark'] });
  for (const z of [-0.2, 1.5]) k.plate(hull, [z, z + 0.18], [-8, 8], { rise: 0.03, paint: 'accent' });
  k.place([0, -0.1, -3.55], 1, () => greatGun(k, 1.5));
  // The lantern he sits in: glass all round between heavy posts, under a brass cap, looking out over the shield.
  const glass = k.hull([[-1.5, 0.2, 0.2, 0.3, 0, 0.92], [-1.2, 0.36, 0.42, 0.4, 0, 0.94], [-0.6, 0.38, 0.46, 0.4, 0, 0.94], [-0.1, 0.26, 0.3, 0.4, 0, 0.84]], { section: 'round', smooth: true, paint: 'glass', steps: 4 }), n = glass.n / 2;
  for (const z of [-1.3, -0.82, -0.32]) k.plate(glass, [z, z + 0.1], [-n, n], { rise: 0.03, paint: 'dark' });
  k.plate(glass, [-1.42, -0.12], [-1.1, 1.1], { rise: 0.035, paint: 'accent' });
  for (const y of [0.32, -0.52]) k.bell([0, y, 2.72], 0.4, 0.4, { both: false, long: 1.2, depth: 0.8 });
  k.box([1.0, 1.72, 0.3], [0, -0.1, 2.05], { paint: 'dark', both: false, cut: 0.12 });
  lamp(k, [0, 0.82, 0.3]);
  mines(k, [0, 0.62, 1.05], 0.5);
  // The shield's right half, from its middle edge (`v` 0) out, `u` from its shoulder down to its foot: it curls back as it goes out.
  const HX = 0.36, HZ = -2.15, foot = -2.35, top = (v) => 0.95 + 1.0 * Math.sin(Math.PI * Math.min(1, v * 0.72)) ** 1.3 - 0.42 * v ** 6;
  const wide = (u) => 1.95 * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - 0.3) / 0.7) ** 1.7)) * (0.9 + 0.1 * Math.min(1, u / 0.3)) + 0.03;
  const way = (d) => { let x = HX, z = HZ; const m = 8; for (let i = 0; i < m; i++) { const a = 0.98 - 0.36 * ((i + 0.5) / m) * d; x += (Math.sin(a) * d) / m; z += (Math.cos(a) * d) / m; } return [x, z]; };
  const at = (u, v) => { const [x, z] = way(v * wide(u)); return [x, mix(top(v), foot, u), z]; };
  const out = (u, v) => { const a = 0.98 - 0.36 * v * wide(u) * 1.0; return [Math.cos(a), 0, -Math.sin(a)]; };
  for (const y of [0.42, -0.62]) k.box([0.3, 0.24, 0.75], [0.36, y, -1.72], { paint: 'dark' });
  k.rod([HX, -0.92, -2.02], [HX, 0.72, -2.02], 0.11, { paint: 'metal', both: true });
  const part = {};
  k.move([HX, 0, -2.02], (s) => ({ turn: [0, 0.6 * s.act - 0.08 * s.boost, 0] }), (on) => {
    part.on = on;
    plate(k, at, out, [0, 1], [0, 1], [-0.08, 0.06], 'accent', { nu: 14, nv: 8 });
    plate(k, at, out, [0.045, 0.93], [0.07, 0.92], [-0.11, 0.1], 'body', { nu: 12, nv: 8 });
    plate(k, at, out, [0.36, 0.43], [0.07, 0.92], [0.06, 0.15], 'patch', { nu: 1, nv: 8 });
    plate(k, at, out, [0.045, 0.9], [0.2, 0.32], [0.06, 0.15], 'patch', { nu: 12, nv: 2 });
    plate(k, at, out, [0.5, 0.68], [0.42, 0.8], [0.05, 0.13], 'mark', { nu: 2, nv: 3 });
    plate(k, at, out, [0.12, 0.27], [0.6, 0.9], [0.05, 0.13], 'mark', { nu: 2, nv: 3 });
    bolts(k, [[0.395, 0.45], [0.395, 0.65], [0.395, 0.84], [0.2, 0.26], [0.6, 0.26], [0.78, 0.26]].map(([u, v]) => at(u, v).map((c, i) => c + out(u, v)[i] * 0.16)), 0.05);
    for (const y of [0.42, -0.62]) k.box([0.2, 0.2, 0.3], [HX + 0.1, y, -2.04], { paint: 'dark' });
  });
  const over = (u, v, off) => { const a = at(u, v), q = out(u, v); return a.map((c, i) => c + q[i] * (off + 0.13)); };
  k.ride(part.on, true, () => (grown ? growth(k, mirrored((u, v, o) => over(mix(0.05, 0.9, u), mix(0.02, 0.97, v), o)), { n: 4, way: [-0.7, 0, -0.7], seed: 1 }) : scar(k, mirrored(over), [0.1, 0.42], [0.74, 0.9], { way: [-0.7, 0, -0.7], seed: 1 })));
  if (!grown) return;
  growth(k, (u, v, o) => hull.at(mix(-1.55, 1.8, u), mix(-6.6, -0.9, v), o), { n: 3, swell: 0.18, way: [-1, 0.1, 0], seed: 2 });
  growth(k, (u, v, o) => glass.at(mix(-1.4, -0.2, u), mix(-glass.n / 2, 0.6, v), o), { n: 2, swell: 0.05, way: [-0.7, 0.7, 0], seed: 2 });
}

/** C. The Mended: a gun for his right arm and, where he lost the left, a broad shield the hull grew him, that he brings round ahead. */
function mended(k, grown) {
  const hull = k.hull([ring(-1.55, 0.5), ring(-1.2, 0.66), ring(-0.2, 0.8, 0.76), ring(1.0, 0.78, 0.74), ring(1.95, 0.6, 0.56)], { section: 'round', smooth: true, ends: ['dark', 'dark'] });
  for (const z of [-0.95, 0.95]) k.plate(hull, [z, z + 0.17], [-8, 8], { rise: 0.035, paint: z < 0 ? 'accent' : 'patch' });
  // The round nose he looks out of: thick glass in a heavy frame.
  const glass = k.hull([ring(-2.24, 0.1), ring(-2.1, 0.32), ring(-1.8, 0.48), ring(-1.45, 0.52)], { section: 'round', smooth: true, paint: 'glass', steps: 4 });
  k.plate(glass, [-1.66, -1.46], [-8, 8], { rise: 0.06, paint: 'accent' });
  for (const s of [-6, -4, -2, 0, 2, 4, 6]) k.plate(glass, [-2.2, -1.6], [s - 0.16, s + 0.16], { rise: 0.03, paint: 'dark' });
  for (const [x, y] of [[0.36, -0.2], [0, 0.38]]) k.bell([x, y, 2.55], 0.31, 0.31, { long: 1.2, depth: 0.8 });
  k.box([1.24, 1.0, 0.34], [0, 0.02, 1.98], { paint: 'patch', both: false, cut: 0.2 });
  // His right arm.
  const own = { both: false };
  k.box([1.1, 0.4, 1.3], [1.05, 0, 0.35], { ...own, paint: 'body', nose: [1, 0.7], tail: [1, 0.7], cut: 0.1 });
  k.box([0.2, 0.46, 1.36], [0.92, 0, 0.35], { ...own, paint: 'patch', nose: [1, 0.7], tail: [1, 0.7] });
  k.place([1.72, 0.02, -2.75], 1.12, () => greatGun(k, 1.75));
  k.hull([[-0.35, 0.3, 0.44, 0.44, 1.72, 0.02], [0.1, 0.36, 0.5, 0.5, 1.72, 0.02], [1.2, 0.34, 0.46, 0.46, 1.72, 0.02], [1.85, 0.2, 0.26, 0.26, 1.72, 0.02]], { section: 'block', paint: 'body', ends: ['dark', 'dark'] });
  for (const z of [0.35, 0.6, 0.85]) k.box([0.34, 0.05, 0.12], [1.72, 0.5, z], { ...own, paint: 'lamp', cut: 0 });
  // His left: the old arm's stump, and the shield grown on it.
  k.box([0.52, 0.5, 1.1], [-0.84, 0, 0.35], { ...own, paint: 'dark', cut: 0.1 });
  k.rod([-0.95, 0, 0.35], [-1.3, 0, 0.35], 0.34, { paint: 'accent', seg: 14 });
  k.move([-1.1, 0, 0.35], (s) => ({ turn: [0.3 - 1.4 * s.act - 0.1 * s.pitch - 0.12 * s.roll, -0.62 * s.act, -0.42 * (1 - s.act)] }), () => {
    const spine = [[-1.2, 0, -0.55, 1.25, 0.42], [-1.42, 0.03, -1.2, 1.9, 0.44], [-2.1, 0.08, -1.36, 2.12, 0.42], [-2.75, 0.03, -1.05, 1.72, 0.34], [-3.3, -0.12, -0.45, 1.05, 0.24], [-3.75, -0.3, 0.2, 0.42, 0.1]].reverse();
    const keys = smooth(spine, 3), section = [[0, 0], [0.04, 0.62], [0.09, 0.9], [0.4, 1.05], [0.72, 0.85], [0.92, 0.5], [1, 0.16], [1, -0.16], [0.92, -0.4], [0.72, -0.55], [0.4, -0.7], [0.09, -0.62], [0.04, -0.42], [0, 0]];
    k.wing(keys, { ...own, paint: (i, c) => (c < 0.07 || c > 0.93 ? 'accent' : 'skin'), section });
    // The old wing's own plates, taken up again and lapped into it, a seam of light round each; and the arm he holds it by, strapped across them.
    const top = (x, c, off) => { const [a, b, z] = topOf(keys, section, x, c); return [a, b + off, z]; };
    const sheet = (paint, [x0, x1, c0, c1], grow, lo, hi) => k.drape(Array.from({ length: 4 }, (_, i) => { const x = mix(x0 + grow, x1 - grow, i / 3), cs = Array.from({ length: 7 }, (_, j) => mix(c0 - grow * 0.4, c1 + grow * 0.4, j / 6)), lift = mix(lo, hi, i / 3); return [top(x, cs[0], -0.03), ...cs.map((c) => top(x, c, lift)), top(x, cs[6], -0.03)]; }), { paint, way: [0, 1, 0] });
    for (const [q, paint] of [[[-1.5, -2.04, 0.16, 0.44], 'body'], [[-1.5, -2.04, 0.56, 0.86], 'mark'], [[-2.14, -2.68, 0.17, 0.86], 'body'], [[-2.78, -3.2, 0.2, 0.82], 'body']]) { sheet('fibre', q, 0.03, 0.018, 0.018); sheet(paint, q, 0, 0.04, 0.09); }
    sheet('patch', [-1.22, -2.95, 0.46, 0.54], 0, 0.13, 0.13);
    bolts(k, [-1.6, -2.1, -2.6].map((x) => { const [a, b, z] = top(x, 0.5, 0.15); return [a, b, z]; }), 0.05);
  });
  k.fin([[0, 0], [0.75, 0.6], [0.75, 1.1], [0, 1.0]], 0.12, [0.5, 0.5, 0.85], 0.5, { ...own, paint: 'body' });
  k.fin([[0.55, 0.42], [0.78, 0.6], [0.78, 1.13], [0.55, 1.1]], 0.15, [0.5, 0.5, 0.85], 0.5, { ...own, paint: 'accent' });
  lamp(k, [0, 0.76, 0.15]);
  mines(k, [0, 0.64, 1.02], 0.48);
  if (grown) {
    growth(k, (u, v, o) => hull.at(mix(-1.35, 1.8, u), mix(-6.4, -0.8, v), o), { n: 3, swell: 0.18, way: [-1, 0.1, 0], seed: 2 });
    growth(k, (u, v, o) => glass.at(mix(-2.1, -1.5, u), mix(-6, 0.8, v), o), { n: 2, swell: 0.05, way: [-0.7, 0.7, 0], seed: 2 });
  } else scar(k, (u, v, o) => hull.at(u, v, o), [-0.7, -2.3], [1.75, -4.4], { way: [-1, 0.2, 0], seed: 2, w: 0.2 });
}
/** `keys` with `n` steps between each two, on a smooth curve through them. */
function smooth(keys, n) {
  const m = keys.length - 1;
  return Array.from({ length: m * n + 1 }, (_, q) => { const i = Math.min(m - 1, Math.floor(q / n)), f = q / n - i; return keys[i].map((_, c) => { const p = [i - 1, i, i + 1, i + 2].map((j) => keys[Math.max(0, Math.min(m, j))][c]); return 0.5 * (2 * p[1] + (p[2] - p[0]) * f + (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3]) * f * f + (3 * p[1] - p[0] - 3 * p[2] + p[3]) * f * f * f); }); });
}
/** The upper face of a wing through `keys` (x rising) of `section`, at `x` and `c` of the way back. */
function topOf(keys, section, x, c) {
  const i = Math.max(0, Math.min(keys.length - 2, keys.findIndex((q) => q[0] >= x) - 1)), t = (x - keys[i][0]) / (keys[i + 1][0] - keys[i][0]), [y, lead, trail, thick] = [1, 2, 3, 4].map((j) => mix(keys[i][j], keys[i + 1][j], t));
  const j = Math.max(0, section.findIndex((q) => q[0] >= c) - 1), f = (c - section[j][0]) / (section[j + 1][0] - section[j][0]);
  return [x, y + (mix(section[j][1], section[j + 1][1], f) * thick) / 2, mix(lead, trail, c)];
}

export const LOOKS = { mantle, shieldwall, mended };
