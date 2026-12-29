// The navies' satellites over planets you attack, drawn into the ship kit (their measures and what breaks on them gen/rivalsatplan.js; the design
// docs/superpowers/specs/2026-12-28-satellite-design.md §7). The Hegemony's iron star: wedges of stepped iron round a keep, a slab of listening cells over it, the great one's gun
// straight down through it. The Compact's lens station: a long-waisted hull in crescents, vanes swept up past its neck, a dish over it, the great one's burning lens in three claws.
// What turns or can be shot off is a moving part, named as the plan names it. `load(0, 0)`: what is inside, bare only once it has come apart (render/cruiser.js).
import { GUN_FOOT, LENS, RIVAL_SATS, STAR, swell } from '../rivalsatplan.js';
import { TAU, beam, block, faces, ngon, pipe, plate, run, solid, stack } from './groundparts.js';
import { hash } from './growparts.js';
import { band, berth, createRig, dish, drum, pane, polar, rack, tiles, turret } from './satparts.js';

const around = (n, off, draw) => { for (let i = 0; i < n; i++) draw(((i + off) / n) * TAU, i); };
const still = () => ({});
/** `draw()` as the part `name`, which can be shot off. */
const named = (r, name, draw) => (name ? r.k.move([0, 0, 0], still, draw, { far: true, name }) : draw());

/** What is inside where it breaks: floors torn off at their own lengths, and frames round them, `w` out either side of the middle at each of `breaks` (its own units), `floors` high. */
function insides(r, breaks, w, floors) {
  const { k } = r;
  if (!k.fine) return;
  k.load(0, 0, () => {
    for (const z of breaks) {
      floors.forEach((y, i) => { for (let j = 0; j < 5; j++) { const x = -w + ((j + 0.5) * 2 * w) / 5; block(k, [(2 * w) / 5 - 0.05, 0.08, 1.6 + 1.4 * hash(i * 7 + j, z)], [x, y, z + (hash(j, i + z) - 0.5) * 0.8], { paint: j % 2 ? 'dark' : 'metal' }); } });
      for (const x of [-0.7, 0.05, 0.66]) pipe(k, [x * w, floors[0] - 0.3, z - 1.2 - hash(x, z)], [x * w, floors.at(-1) + 0.3, z + 1.1 + hash(z, x)], 0.08, { n: 5, paint: 'metal' });
    }
  });
}

// ---------- the Hegemony ----------
/** An iron terrace: a drum of `n` sides with heavy plates, `lit` its slot of windows. */
const terrace = (r, n, rows, { lit = [], salt = 0, nu = 2 } = {}) => drum(r, rows, { n, lit, salt, nu, tile: 1.1 });
/** Wedge `i` of the star out at `a`, by the measures `m`: a blunt iron spearhead, bronze along its flanks, armoured above and below, a gun house on its back. */
function wedge(r, a, i, m) {
  const { k } = r, { r0, r1, w, up, down, gun } = m, long = r1 - r0;
  r.stand([0, 0, 0], [0, -a, 0], () => {
    const plan = (q, lean) => [[-w * q, -r0 + 0.3], [-w * 0.92 * q, -(r0 + long * 0.55)], [-w * 0.24 * q, -(r1 - lean)], [w * 0.24 * q, -(r1 - lean)], [w * 0.92 * q, -(r0 + long * 0.55)], [w * q, -r0 + 0.3]];
    const at = (y, q, lean) => plan(q, lean).map(([x, z]) => [x, y, z]);
    const edge = 0.42 * Math.min(1.6, w / 1.5), b = solid(k, [at(-down, 0.62, long * 0.3), at(-edge, 1, 0), at(edge, 1, 0), at(up, 0.72, long * 0.16)], { ends: ['dark', 'body'], paint: (q) => (q === 1 ? 'accent' : 'body') });
    const nu = r1 > 9 ? 3 : 2;
    for (const j of [0, 1, 3, 4]) {
      tiles(r, b.face(2, j), nu, 1, { salt: j + r1 + i }); tiles(r, b.face(0, j), nu, 2, { salt: j * 3 + r1 + i });
      if (k.fine) for (let q = 0; q < nu + 1; q++) plate(k, b.face(1, j), [(q + 0.08) / (nu + 1), (q + 0.92) / (nu + 1)], [0.12, 0.88], { rise: 0.06, paint: hash(q, j + i) > 0.8 ? 'dark' : 'accent' });
    }
    if (!k.fine) return;
    plate(k, b.face(1, 2), [0.15, 0.85], [0.2, 0.8], { rise: 0.08, paint: 'dark' }); // its nose, and a lamp on it
    block(k, [0.3 * w, 0.16, 0.12], [0, -0.08, -r1 - 0.06], { paint: 'lamp' });
    for (const e of [-1, 1]) {
      run(k, [[e * w * 0.5, up + 0.04, -(r0 + 0.5)], [e * w * 0.5, up + 0.04, -(r0 + long * 0.28)]], 0.07, { paint: 'metal' });
      block(k, [0.16, 0.14, 0.4], [e * w * 0.56, up, -(r0 + long * 0.66)], { paint: 'metal' });
    }
    // Its foot: a heavy rib under it from the keep, and louvres that breathe out its heat.
    beam(k, [[0, -down * 0.72, -r0 * 0.8], [0, -down - 0.12, -(r0 + long * 0.3)], [0, -down * 0.8, -(r0 + long * 0.62)]], [[w * 0.5, 0.4], [w * 0.4, 0.34], [w * 0.2, 0.2]], { paint: 'dark', side: [1, 0, 0] });
  });
  const foot = polar(a, r0 + long * 0.5, up + GUN_FOOT);
  r.stand(foot, [0, 0, 0], () => stack(k, [[-GUN_FOOT - 0.1, ngon(10, 1.3 * gun)], [-0.08 * gun, ngon(10, 1.2 * gun)]], { paint: 'patch', ends: [null, 'dark'] }));
  turret(r, i, foot, [0, 0, 0], gun, { up: 0, name: `gun-${i + 1}` });
}
/** The Hegemony's ear: one slab of iron faced with listening cells in a bronze frame on a stout post, leaning back; the cells light as it calls. It turns whole, and comes off whole. */
function ear(r, { at, w, h }) {
  const { k } = r;
  r.hinge(at, [0, 1, 0], (s) => s.dish, () => r.stand(at, [0, 0, 0], () => {
    stack(k, [[-0.9, ngon(8, w * 0.15)], [-0.2, ngon(8, w * 0.15)], [0.1, ngon(8, w * 0.11)], [h * 0.4, ngon(8, w * 0.1)]], { paint: (b) => (b === 1 ? 'accent' : 'dark'), ends: ['dark', 'dark'] });
    if (k.fine) for (const e of [-1, 1]) pipe(k, [e * w * 0.12, 0, 0.1], [e * w * 0.3, h * 0.42, 0.52], 0.11, { n: 5, paint: 'metal' });
    r.stand([0, 0.1, 0], [-0.24, 0, 0], () => {
      solid(k, [[0.5, 0.88], [0.1, 1], [-0.14, 1]].map(([z, q]) => [[-0.5, 0.14], [-0.38, 0], [0.38, 0], [0.5, 0.14], [0.5, 0.86], [0.38, 1], [-0.38, 1], [-0.5, 0.86]].map(([x, y]) => [x * w * q, (y - 0.5) * h * q + h / 2, z])), { paint: (b) => (b ? 'accent' : 'body'), ends: ['dark', 'patch'] });
      const nx = 6, ny = 4;
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        const x = (i / nx - 0.44) * w * 0.94, y = h * (0.1 + j * 0.205), a = w * 0.115, b = h * 0.16, z = -0.17;
        faces(k, [[[x + a, y, z], [x, y, z], [x, y + b, z], [x + a, y + b, z]]], (i * 2 + j) % 3 ? 'dark' : 'heat');
        if (k.fine) for (const [p, s] of [[[x + a / 2, y - h * 0.02, z - 0.03], [a * 1.1, 0.06, 0.1]], [[x - w * 0.02, y, z - 0.03], [0.06, b, 0.1]]]) block(k, s, p, { paint: 'accent' });
      }
      if (!k.fine) return;
      for (const y of [0.24, 0.5, 0.76]) beam(k, [[-w * 0.4, h * y, 0.52], [w * 0.4, h * y, 0.52]], [[0.18, 0.16]], { paint: 'metal', side: [0, 1, 0] }); // the ribs of its back
      for (const x of [-0.3, 0, 0.3]) beam(k, [[x * w, h * 0.12, 0.6], [x * w, h * 0.88, 0.6]], [[0.16, 0.14]], { paint: 'dark', side: [1, 0, 0] });
      for (const e of [-1, 1]) { pipe(k, [e * w * 0.36, h * 0.98, 0.1], [e * w * 0.36, h * 1.26, 0.1], 0.05, { n: 4, paint: 'metal' }); block(k, [0.14, 0.12, 0.14], [e * w * 0.36, h * 1.24, 0.1], { paint: 'lamp' }); }
    });
  }), { name: 'dish' });
}
/** The gun straight down through the great one: a casing, coils between iron collars and a bronze mouth with fire in it. */
function shaft(r, { y0, y1, r: q }) {
  const { k } = r, long = y0 - y1, N = k.fine ? 14 : 8, at = (t) => y1 + long * t;
  named(r, 'gun', () => {
    stack(k, [[at(0.1), ngon(N, q * 0.62)], [y0 + 0.4, ngon(N, q * 0.76)]], { paint: 'dark', ends: ['dark', 'dark'] });
    for (const t of [0.28, 0.46, 0.64, 0.82]) {
      const c = stack(k, [[at(t) - 0.42, ngon(N, q * 0.78)], [at(t) - 0.26, ngon(N, q)], [at(t) + 0.26, ngon(N, q)], [at(t) + 0.42, ngon(N, q * 0.78)]], { paint: (b) => (b === 1 ? 'accent' : 'dark'), ends: ['dark', 'dark'] });
      if (k.fine) for (let i = 0; i < N; i += 2) plate(k, c.face(1, i), [0.12, 0.88], [0.15, 0.85], { rise: 0.1, paint: t > 0.5 ? 'patch' : 'body' });
      if (k.fine) stack(k, [[at(t) - 0.98, ngon(N, q * 0.7)], [at(t) - 0.92, ngon(N, q * 0.8)], [at(t) - 0.74, ngon(N, q * 0.8)], [at(t) - 0.68, ngon(N, q * 0.7)]], { paint: 'vein', ends: ['dark', 'dark'] });
    }
    around(3, 0.5, (a) => pipe(k, polar(a, q * 0.98, at(0.16)), polar(a, q * 1.02, y0 - 0.1), 0.24, { n: 6, paint: 'patch' }));
    stack(k, [[y1 + 0.9, ngon(N, q * 0.62)], [y1, ngon(N, q * 0.6)], [y1, ngon(N, q * 0.95)], [at(0.14), ngon(N, q)], [at(0.17), ngon(N, q * 0.7)]], { turned: true, paint: (b) => (b === 0 ? 'soot' : 'accent'), ends: ['fire', 'dark'] });
    if (k.fine) around(6, 0, (a) => r.stand(polar(a, q * 0.97, y1 + 0.75), [0, -a, 0], () => block(k, [0.5, 0.9, 0.24], [0, -0.45, 0], { paint: 'dark' })));
  });
}
/** Store `i`: a great armoured block between two wedges, its hatches barred, its lamps red. */
function store(r, name, a, q, y) {
  const { k } = r;
  named(r, name, () => r.stand(polar(a, q, y), [0, -a, 0], () => {
    const b = solid(k, [[-0.9, 0.86], [-0.4, 1], [1.5, 1], [2.3, 0.7]].map(([h, s]) => [[-1.6, 1.2], [-1.6, -0.9], [-1.1, -1.4], [1.1, -1.4], [1.6, -0.9], [1.6, 1.2]].map(([x, z]) => [x * s, h, z * s])), { paint: 'body', ends: ['dark', 'patch'] });
    for (const j of [0, 1, 2, 3, 4]) { tiles(r, b.face(1, j), j === 0 || j === 4 ? 2 : 1, 2, { salt: j + a }); tiles(r, b.face(2, j), 1, 1, { salt: j * 2 + a, accent: () => true }); }
    if (!k.fine) return;
    for (const e of [-0.55, 0.55]) { block(k, [0.8, 0.18, 1.1], [e, 2.28, -0.1], { paint: 'dark' }); block(k, [0.12, 0.24, 1.0], [e, 2.32, -0.1], { paint: 'metal' }); }
    for (const e of [-1, 1]) block(k, [0.14, 0.5, 0.14], [e * 0.95, 0.3, -1.42], { paint: 'lamp' });
  }));
}
function ironstar(k, i) {
  const m = STAR[i], r = createRig(k);
  if (i === 0) { // a watch post: a bunker with three wedges
    terrace(r, 6, [[-2.4, 0.7], [-1.5, 1.5], [-0.4, 2.1], [0.9, 2.1], [1.4, 1.7]]);
    terrace(r, 6, [[1.3, 1.35], [1.85, 1.35], [2.5, 1.0]], { lit: [0] });
    if (k.fine) band(k, 0.98, 2.0, 0.22, 0.12, { n: 6, paint: 'metal' });
  } else if (i === 1) { // an armed keep: two terraces, a rack at the root of each wedge
    terrace(r, 8, [[-4.4, 0.9], [-3.0, 2.0], [-0.6, 3.2], [1.2, 3.2], [1.8, 2.7]]);
    terrace(r, 8, [[1.7, 2.2], [2.4, 2.2], [3.9, 1.7], [4.4, 1.3]], { lit: [0] });
    if (k.fine) { band(k, 1.24, 3.1, 0.24, 0.14, { paint: 'metal' }); band(k, 3.86, 1.68, 0.26, 0.12, { paint: 'accent' }); }
    around(4, 0.5, (a) => rack(r, polar(a, 2.75, 1.72), [0, -a, 0], 0.8, 3));
  } else { // an iron fortress: three terraces
    terrace(r, 12, [[-3.4, 3.0], [-1.0, 5.0], [1.6, 5.0], [2.4, 4.3]]);
    terrace(r, 12, [[2.3, 3.7], [3.2, 3.7], [5.2, 3.0], [5.7, 2.5]], { lit: [0], nu: 1 });
    terrace(r, 8, [[5.6, 2.0], [6.4, 2.0], [8.0, 1.5], [8.5, 1.1]], { lit: [0] });
    if (k.fine) { band(k, 5.16, 3.0, 0.28, 0.14, { n: 12, paint: 'accent' }); band(k, 7.96, 1.48, 0.26, 0.12, { paint: 'accent' }); around(4, 0.5, (a) => { pipe(k, polar(a, 2.6, 5.5), polar(a, 2.6, 7.6 + (a % 1)), 0.07, { r1: 0.03, n: 5, paint: 'metal' }); }); }
    around(6, 0.5, (a) => {
      rack(r, polar(a, 4.35, 2.35), [0, -a, 0], 0.95, 3);
      const side = [Math.cos(a), 0, Math.sin(a)];
      beam(k, [polar(a, 2.6, -2.0), polar(a, 3.1, -3.6), polar(a, 2.35, -6.4)], [[1.1, 1.2], [0.9, 1.1], [0.6, 0.5]], { paint: 'body', side });
    });
    shaft(r, m.shaft);
    m.stores.forEach(([a, q], j) => store(r, `store-${j + 1}`, a, q, m.up + 0.75));
  }
  around(m.n, m.off, (a, j) => wedge(r, a, j, m));
  ear(r, m.ear);
  m.berths.forEach(([a, from, y, long, s], j) => berth(r, j, polar(a, from, y), [0, -a, 0], long, s));
  const { breaks } = RIVAL_SATS.hegemony[i];
  insides(r, breaks.map((z) => z / 10), m.r0 * 0.9, [-0.6, 0.1, 0.8].map((y) => y * m.up));
}

// ---------- the Compact ----------
/** A crescent round the hull (rivalsatplan.js `LENS.horns`): thick at its waist and drawn to blades at its horns, blue at their ends and in bands, ivory plate over it, windows along its inner side. */
function crescent(r, { name, r: q, open, w, h, turn }, { n = 24 } = {}) {
  const { k } = r, N = k.fine ? n : 12;
  named(r, name, () => r.stand([0, 0, 0], turn, () => {
    const at = (i) => open + ((TAU - 2 * open) * i) / N;
    const b = solid(k, Array.from({ length: N + 1 }, (_, i) => {
      const t = swell(i / N), W = w * t, H = h * (0.35 + 0.65 * t);
      return [[-W * 0.5, 0], [-W * 0.25, -H / 2], [W * 0.2, -H / 2], [W * 0.5, -H * 0.14], [W * 0.5, H * 0.14], [W * 0.2, H / 2], [-W * 0.25, H / 2]].map(([o, y]) => polar(at(i), q + o, y));
    }), { ends: ['accent', 'accent'], paint: 'body' });
    for (let i = 0; i < N; i++) {
      const end = i < N / 11 || i >= N - N / 11;
      plate(k, b.face(i, 3), [0.03, 0.97], [0.05, 0.95], { rise: 0.06, paint: end || i % 8 === 4 ? 'accent' : 'patch' });
      if (!k.fine) continue;
      for (const j of [2, 4, 1, 5]) { if (end) plate(k, b.face(i, j), [0.04, 0.96], [0.1, 0.9], { rise: 0.04, paint: 'accent' }); else tiles(r, b.face(i, j), 1, 1, { salt: i * 1.7 + j, rise: 0.06 }); }
      if (!end && i % 2) for (const j of [0, 6]) pane(k, b.face(i, j), [0.2, 0.8], [0.38, 0.66], 'lamp');
      else if (!end) for (const j of [0, 6]) plate(k, b.face(i, j), [0.1, 0.9], [0.12, 0.88], { rise: 0.04, paint: 'metal' });
    }
  }));
}
/** The hull in the middle: a smooth lantern with a row of windows, seams of blue, a lens under it. */
function vessel(r, s, { up, down }, small) {
  const { k } = r;
  drum(r, [[-down * s, 0.75 * s], [-down * 0.8 * s, 1.15 * s], [-0.7 * s, 1.5 * s], [-0.35 * s, 1.62 * s], [0.1 * s, 1.62 * s], [1.1 * s, 1.35 * s], [up * 0.75 * s, 0.8 * s], [up * s, 0.45 * s]], { n: 12, nu: 1, tile: 1.5, lit: [3], accent: (b, i) => (b === 4 && i % 6 === 0) || b === 1, salt: s });
  if (small) stack(k, [[-(down + 0.5) * s, ngon(12, 0.3 * s)], [-(down + 0.32) * s, ngon(12, 0.62 * s)], [-(down - 0.1) * s, ngon(12, 0.72 * s)]], { paint: 'lamp', ends: ['lamp', null] });
  if (!k.fine) return;
  band(k, 0.12 * s, 1.6 * s, 0.16 * s, 0.05 * s, { n: 12, paint: 'accent' });
  band(k, up * 0.75 * s, 0.79 * s, 0.14 * s, 0.05 * s, { n: 12, paint: 'metal' });
  around(6, 0.25, (a) => run(k, [polar(a, 1.53 * s, -0.75 * s), polar(a, 1.2 * s, -down * 0.8 * s), polar(a, 0.8 * s, -down * 0.98 * s)], 0.05 * s, { paint: 'metal' }));
}
/** Vanes that sweep up off the hull past its neck, blue at their tips. */
function vanes(r, s, [n, q, y]) {
  const { k } = r;
  around(n, 0, (a, i) => {
    const side = [Math.cos(a), 0, Math.sin(a)];
    const v = beam(k, [polar(a, 1.25 * s, -0.2 * s), polar(a, q * 0.72, y * 0.3), polar(a, q, y * 0.66), polar(a, q * 0.86, y)], [[0.5 * s, 1.5 * s], [0.42 * s, 1.3 * s], [0.3 * s, 0.9 * s], [0.12 * s, 0.2 * s]], { paint: 'body', side, ends: ['dark', 'accent'] });
    for (const b of [0, 1, 2]) for (const j of [0, 1, 2, 3]) if (b === 2) plate(k, v.face(b, j), [0.08, 0.92], [0.06, 0.94], { rise: 0.05, paint: 'accent' }); else tiles(r, v.face(b, j), 1, k.fine ? 2 : 1, { salt: b * 5 + j + i, rise: 0.05 });
    if (k.fine) block(k, [0.1 * s, 0.22 * s, 0.1 * s], polar(a, q * 0.86, y - 0.06 * s), { paint: 'lamp' });
  });
}
/** The curved arms that hold the first crescent. */
const spokes = (r, n, r0, r1, w) => around(n, 0.5, (a, i) => {
  const { k } = r, b = beam(k, [polar(a, r0, 0.16), polar(a, (r0 + r1) / 2, 0.08), polar(a, r1, 0)], [[w * 1.3, 0.5], [w * 0.8, 0.4], [w, 0.5]], { paint: 'body', side: [Math.cos(a), 0, Math.sin(a)] });
  if (k.fine) for (const q of [0, 1]) for (const j of [0, 1, 2, 3]) tiles(r, b.face(q, j), 1, 1, { salt: i * 3 + q + j, rise: 0.05 });
});
/** A lamp gun on the crescent: a bead on a blue collar, a lens for its mouth; gun `i` of the state's `guns`. */
function bead(r, i, at, s) {
  const { k } = r, n = k.fine ? 12 : 8, mine = (st) => st.guns[i];
  const [x, y, z] = at, lift = [x, y + 0.55 * s, z];
  stack(k, [[-0.45 * s, ngon(n, 0.45 * s)], [-0.02 * s, ngon(n, 0.78 * s)]].map(([h, l]) => [h + y, l.map(([a, b]) => [a + x, b + z])]), { paint: 'accent', ends: ['dark', 'dark'] });
  r.hinge(at, [0, 1, 0], (st) => mine(st).yaw, () => {
    stack(k, [[0.0, ngon(n, 0.7 * s)], [0.14 * s, ngon(n, 0.88 * s)], [0.7 * s, ngon(n, 0.8 * s)], [1.0 * s, ngon(n, 0.45 * s)]].map(([h, l]) => [h + y, l.map(([a, b]) => [a + x, b + z])]), { paint: 'body', ends: ['dark', 'accent'] });
    if (k.fine) for (const e of [-1, 1]) block(k, [0.08 * s, 0.2 * s, 0.34 * s], [x + e * 0.86 * s, y + 0.32 * s, z], { paint: 'lamp' });
    r.hinge(lift, [1, 0, 0], (st) => mine(st).pitch, () => {
      const p = (d) => [lift[0], lift[1], lift[2] + d * s];
      pipe(k, p(0.2), p(-1.7), 0.34 * s, { r1: 0.26 * s, n: 9, paint: 'metal', ends: [true, true] });
      if (k.fine) for (const d of [-1.05, -1.3]) pipe(k, p(d), p(d - 0.1), 0.36 * s, { n: 9, paint: 'dark', ends: [true, true] });
      pipe(k, p(-1.6), p(-2.0), 0.36 * s, { n: 9, paint: 'accent', ends: [true, true], cap: 'lamp' });
    }, { along: [0, 0, 1], back: (st) => 0.35 * s * mine(st).kick });
  }, { name: `gun-${i + 1}` });
}
/** The burning lens under the great one: blue-rimmed glass in three claws, the light it gathers over it. */
function burningLens(r, { y0, y1, r: q }) {
  const { k } = r, n = k.fine ? 16 : 10;
  named(r, 'lens', () => {
    around(3, 0.5, (a) => {
      const side = [Math.cos(a), 0, Math.sin(a)], c = beam(k, [polar(a, 2.2, -4.4), polar(a, q * 1.5, -7.0), polar(a, q * 1.0, -11.4)], [[1.2, 0.8], [1.0, 0.8], [0.5, 0.4]], { paint: 'body', side });
      for (const b of [0, 1]) for (const j of [0, 1, 2, 3]) tiles(r, c.face(b, j), 1, 2, { salt: a + b * 4 + j, rise: 0.05, accent: (_, v) => b === 1 && v === 1 });
      beam(k, [polar(a, q * 0.92, -8.9), polar(a, q * 1.42, -8.6)], [[0.5, 0.4]], { paint: 'metal', side });
    });
    stack(k, [[y1, ngon(n, q * 0.32)], [y1 + 0.8, ngon(n, q * 0.8)], [y1 + 1.45, ngon(n, q * 0.94)]], { paint: 'lamp', ends: ['lamp', 'dark'] });
    stack(k, [[y1 + 1.4, ngon(n, q * 0.94)], [y1 + 1.5, ngon(n, q)], [y1 + 2.1, ngon(n, q)], [y1 + 2.2, ngon(n, q * 0.94)]], { paint: 'accent', ends: ['dark', 'dark'] });
    stack(k, [[y1 + 2.1, ngon(n, q * 0.92)], [y0, ngon(n, q * 0.45)]], { paint: 'lamp', ends: ['dark', 'dark'] });
    pipe(k, [0, y0 - 0.3, 0], [0, -5.4, 0], 0.7, { n: 10, paint: 'metal', ends: [true, true] });
    if (k.fine) for (const y of [-6.0, -6.5, -7.0]) stack(k, [[y - 0.12, ngon(10, 1.0)], [y + 0.12, ngon(10, 1.0)]], { paint: 'accent', ends: ['dark', 'dark'] });
  });
}
function lensstation(k, i) {
  const m = LENS[i], r = createRig(k), { s } = m, [first, ...others] = m.horns;
  vessel(r, s, m, !m.lens);
  vanes(r, s, m.vanes);
  crescent(r, first);
  for (const h of others) {
    crescent(r, h);
  }
  spokes(r, m.spokes, 1.4 * s, first.r - first.w * 0.3, [0.9, 1.2, 1.7][i]);
  const [y, q] = m.dish;
  pipe(k, [0, m.up * s - 0.3, 0], [0, y - 0.3 * q, 0], 0.16 * q, { n: 8, paint: 'metal' });
  dish(r, [0, y, 0], [-0.75, 0, 0], q, { name: 'dish', ring: 'heat' });
  m.guns.forEach((a, j) => bead(r, j, polar(a, m.gun[0], m.gun[1]), m.gun[2]));
  if (m.lens) burningLens(r, m.lens);
  m.berths.forEach(([a, from, h, long, size], j) => berth(r, j, polar(a, from, h), [0, -a, 0], long, size));
  insides(r, RIVAL_SATS.compact[i].breaks.map((z) => z / 10), s * 1.3, [-0.7, 0, 0.7].map((h) => h * s));
}

/** Each drawn into a kit, by its plan's design. */
export const DRAW_RIVAL_SAT = Object.freeze(Object.fromEntries(Object.entries({ hegemony: ironstar, compact: lensstation }).flatMap(([side, draw]) => RIVAL_SATS[side].map((p, i) => [p.design, (k) => draw(k, i)]))));
