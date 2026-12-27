// The bodies of what lives on the alien, lava and city worlds: a cup on its stalk, the plated beast of the lava lakes, and a city's freight liner, airship and roof banner
// (the last three in what the houses of the land wear, landbodies.js). Four numbers a corner tell their shaders what moves and what is lit.
import { body } from './living.js';
import { LAMP } from './seabodies.js';

const plain = () => [0, 0, 0, 0], tinted = () => [1, 0, 0, 0], lit = () => LAMP;

/** A lit cup on a stalk, 1 high. Limb: how it sways; how far out a petal's corner is, 0 to 1; how much light it gives. */
export function cup() {
  const b = body(), sway = (y) => Math.max(0, y) ** 2, on = (p) => [sway(p.y), 0, 0, 0], skin = 0x24505c, heart = 0xdccaf4;
  b.tube([[0, -0.1, 0], [0.035, 0.24, 0.02], [0.02, 0.5, -0.015], [0, 0.72, 0]], [0.05, 0.026, 0.02, 0.05], { sides: 5, back: [0x1c3a40, 0x2c6066, 0x38747a, skin], belly: 0x33204a, move: on });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), out = [0.045, 0.19, 0.31, 0.4], up = [0.71, 0.76, 0.87, 0.97], wide = [0.03, 0.105, 0.12, 0.012];
    const edge = (e) => out.map((d, k) => [c * d - s * e * wide[k], up[k] + (k === 1 || k === 2 ? 0.02 : 0), s * d + c * e * wide[k]]), rib = out.map((d, k) => [c * d, up[k], s * d]);
    const petal = (p) => { const far = Math.min(1, Math.hypot(p.x, p.z) / 0.38); return [sway(p.y), far, 1 - 0.35 * far, 0]; };
    for (const [one, two] of [[edge(-1), rib], [rib, edge(1)]]) b.sheet(one, two, { back: 0xd6b8ff, under: 0x4a5a9c, edge: 0xd6b8ff, rim: 0x8070c8, move: petal }); // (the light is by the colour: less of it comes through)
  }
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5, c = Math.cos(a) * 0.05, s = Math.sin(a) * 0.05; b.tube([[c * 0.4, 0.72, s * 0.4], [c, 0.84, s], [c * 1.3, 0.92, s * 1.3]], [0.012, 0.014, 0.03], { sides: 4, back: heart, move: (p) => [sway(p.y), 0.35, 0.4, 0] }); }
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 1.6, c = Math.cos(a), s = Math.sin(a), at = (d, y, e) => [c * d - s * e, y, s * d + c * e]; b.sheet([at(0.02, 0.02, -0.05), at(0.17, 0.2, -0.055), at(0.33, 0.13, 0)], [at(0.02, 0.02, 0.05), at(0.17, 0.2, 0.055), at(0.33, 0.13, 0.004)], { back: 0x2f6f5a, under: 0x24324a, rim: 0x24324a, move: plain }); }
  return b.finish();
}

/** The beast of the lava lakes, 1 long, nose to tail: a broad low back under big separate plates, ash grey over a hide that glows between them, a wedge of a head and a heavy tail. Limb: how far down the tail; 1, what glows. */
export function lavaBeast() {
  const b = body(), hide = 0x3a2a26, ash = 0x9c8e86, dark = 0x54484a, bone = 0xeadfcb, tail = (z) => Math.min(1, Math.max(0, (-0.12 - z) / 0.4)), move = (p) => [tail(p.z), 0, 0, 0], seam = (p) => [tail(p.z), 0, 0, 1];
  const z = [-0.52, -0.44, -0.32, -0.18, -0.03, 0.12, 0.24, 0.31], w = [0.02, 0.042, 0.07, 0.125, 0.168, 0.158, 0.11, 0.075], h = [0.016, 0.034, 0.055, 0.085, 0.11, 0.1, 0.07, 0.055], y = [-0.02, -0.02, -0.015, -0.005, 0, 0, -0.01, -0.015];
  b.tube(z.map((v, i) => [0, y[i], v]), w.map((v, i) => [v, h[i]]), { sides: 14, back: hide, belly: 0x241a18, move: seam });
  const over = (q) => { let i = 0; while (i < z.length - 2 && z[i + 1] < q) i++; const t = (q - z[i]) / (z[i + 1] - z[i]), mix = (a) => a[i] + (a[i + 1] - a[i]) * t; return { y: mix(y), w: mix(w), h: mix(h) }; };
  /** A plate on the skin at `q` along it and `a` round from the top: six sides, `long` by `wide`, rising to a keel that leans back. */
  const plate = (q, a, long, wide, tall) => {
    const o = over(q), s = Math.sin(a), c = Math.cos(a), at = (up, back) => [s * (o.w + up), o.y + c * (o.h + up), q - back], flat = Math.abs(c) > 0.92, r = (k) => (flat ? [wide * k, long * k] : [long * k, wide * k]);
    const ridge = flat ? [wide * 0.1, long * 0.8] : [long * 0.8, wide * 0.1];
    b.tube([at(-0.02, 0), at(0.006, 0), at(0.012, 0.004), at(0.012 + tall, long * 0.3)], [r(1), r(1.04), r(0.94), ridge], { sides: 8, back: [dark, dark, ash, bone], belly: [dark, dark, ash, bone], move });
  };
  for (const [q, tall, long] of [[0.225, 0.034, 0.05], [0.145, 0.066, 0.07], [0.05, 0.094, 0.086], [-0.05, 0.104, 0.09], [-0.15, 0.092, 0.082], [-0.24, 0.07, 0.068], [-0.32, 0.05, 0.054], [-0.39, 0.034, 0.042], [-0.45, 0.022, 0.03]]) { // the shields that stand along its back
    const y0 = over(q).y + over(q).h;
    b.tube([[0, y0 - 0.02, q], [0, y0 + tall * 0.4, q - tall * 0.11], [0, y0 + tall * 0.78, q - tall * 0.24], [0, y0 + tall, q - tall * 0.31]], [[0.017, long * 0.42], [0.016, long * 0.56], [0.009, long * 0.34], [0.002, 0.004]], { sides: 8, back: [dark, ash, bone, bone], belly: [dark, ash, bone, bone], move });
  }
  for (const s of [-1, 1]) for (const [q, a, long, wide, tall] of [[0.17, 0.72, 0.05, 0.05, 0.008], [0.075, 0.74, 0.06, 0.06, 0.012], [-0.03, 0.74, 0.064, 0.062, 0.014], [-0.135, 0.74, 0.06, 0.054, 0.014], [-0.235, 0.8, 0.05, 0.04, 0.012], [0.125, 1.34, 0.052, 0.04, 0.02], [0.022, 1.36, 0.058, 0.044, 0.026], [-0.084, 1.36, 0.056, 0.042, 0.024], [-0.19, 1.3, 0.05, 0.036, 0.018]]) plate(q, s * a, long, wide, tall);
  b.tube([[0, 0, 0.27], [0, 0.026, 0.33], [0, 0.034, 0.39], [0, 0.018, 0.46], [0, 0.004, 0.5]], [[0.07, 0.056], [0.074, 0.056], [0.078, 0.046], [0.052, 0.028], [0.018, 0.01]], { sides: 10, back: [dark, ash, bone, ash, dark], belly: hide, move: plain }); // its head
  for (const s of [-1, 1]) {
    b.tube([[s * 0.05, 0.066, 0.36], [s * 0.088, 0.098, 0.325], [s * 0.1, 0.142, 0.265]], [0.022, 0.015, 0.002], { sides: 5, back: bone, move: plain }); // a brow horn, swept back
    b.tube([[s * 0.056, 0.058, 0.4], [s * 0.069, 0.062, 0.402]], [0.012, 0.007], { sides: 6, back: 0x120c0a, move: plain });
    b.tube([[s * 0.1, -0.045, 0.16], [s * 0.2, -0.05, 0.13], [s * 0.26, -0.07, 0.06]], [[0.06, 0.022], [0.05, 0.014], [0.012, 0.004]], { sides: 7, back: [hide, dark, ash], belly: hide, move: plain }); // a broad paddle of a foot
  }
  return b.finish(2);
}

const HULL = 0xd8dcd6, KEEL = 0x5e7078, TRIM = 0x2f8f9c, PANE = 0xfff6dc, CARGO = [0x4c8f8a, 0xd8cfae, 0x5f7f9c, 0xf0eee4, 0x7c8f5c, 0x9a94b4];
/** Half its length and width, its height over its middle and depth under it, as it is drawn. */
export const LINER = Object.freeze({ long: 31, wide: 9.5, up: 8.5, down: 6 }), AIRSHIP = Object.freeze({ long: 17, wide: 6.6, up: 7, down: 8 });
/** A freight liner: a round-nosed hull with its cargo stacked on deck, a glazed bridge forward, two big quiet engines on short arms, a tail with its line's colour. */
export function liner() {
  const b = body(), z = [-29, -26, -18, 8, 20, 27, 30, 31], r = [[2.2, 1.6], [3.8, 2.8], [4.9, 3.6], [4.9, 3.6], [4.7, 3.5], [3.9, 3], [2.6, 2], [0.9, 0.7]];
  b.tube(z.map((v, i) => [0, [0.8, 0.4, 0, 0, 0, -0.3, -0.8, -1][i], v]), r, { sides: 14, back: HULL, belly: KEEL });
  for (const s of [-1, 1]) {
    b.box([s * 4.75, 0.2, -4], [0.5, 1, 30], { back: 0xffffff, move: tinted }); // its line's stripe
    for (let k = 0; k < 9; k++) b.box([s * 5, 0.25, -17 + k * 3.2], [0.16, 0.42, 1.1], { back: PANE, move: lit });
    b.box([s * 5.4, -1.2, -17], [4.4, 0.9, 5], { back: KEEL });
    b.tube([[s * 7.5, -1.2, -24.5], [s * 7.5, -1.2, -23.5], [s * 7.5, -1.2, -17], [s * 7.5, -1.2, -11.5], [s * 7.5, -1.2, -10.6], [s * 7.5, -1.2, -11.2]], [1.15, 1.6, 2, 1.95, 1.6, 0.9], { sides: 12, back: [KEEL, HULL, HULL, TRIM, TRIM, 0x24343a], belly: [KEEL, KEEL, KEEL, TRIM, TRIM, 0x24343a] });
    b.tube([[s * 7.5, -1.2, -24.4], [s * 7.5, -1.2, -25.2]], [0.95, 0.5], { sides: 10, back: 0xd6ecff, move: () => [0, 0, 0, 0.45] });
  }
  for (let row = 0; row < 7; row++) for (const s of [-1, 1]) { // the cargo, some of it two high
    const two = (row * 5 + (s > 0 ? 3 : 0)) % 4 !== 0, at = -15.6 + row * 3.9;
    b.box([s * 1.75, 4.1, at], [3.2, 2.4, 3.5], { back: CARGO[(row * 2 + (s > 0 ? 1 : 0)) % 6], belly: CARGO[(row * 2 + (s > 0 ? 1 : 0)) % 6] });
    if (two) b.box([s * 1.75, 6.55, at], [3.2, 2.4, 3.5], { back: CARGO[(row * 3 + (s > 0 ? 4 : 2)) % 6], belly: CARGO[(row * 3 + (s > 0 ? 4 : 2)) % 6] });
  }
  b.tube([[0, 3.2, 14.4], [0, 4.6, 14.8], [0, 6, 15.2], [0, 6.6, 15.4]], [[3, 4], [2.9, 3.7], [2.5, 3], [1.5, 1.8]], { sides: 10, back: HULL });
  b.tube([[0, 4.7, 14.9], [0, 5.6, 15.15]], [[3, 3.8], [2.72, 3.4]], { sides: 10, back: PANE, move: lit });
  b.tube([[0, 2, -25], [0, 5.4, -26.8], [0, 8.4, -28.2]], [[0.45, 2.6], [0.35, 2], [0.2, 1.3]], { sides: 8, back: 0xffffff, move: tinted });
  b.box([0, 7.6, -28], [8.4, 0.4, 2.2], { back: HULL, belly: KEEL });
  return b.finish();
}
/** An airship for the view: a ribbed envelope in its owner's colour, a long glazed cabin under it, four round fins, two fans and ribbons behind. */
export function airship() {
  const b = body(), z = [-17, -15.4, -12, -7, 0, 7, 12, 15.4, 17], r = [0.3, 1.7, 3.5, 5, 5.6, 5.2, 4, 2.1, 0.3];
  b.tube(z.map((v) => [0, 1.4, v]), r, { sides: 16, back: 0xffffff, belly: 0xf2efe6, move: (p) => [Math.abs(p.z) < 12.5 ? 1 : 0, 0, 0, 0] });
  for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); b.tube(z.slice(1, -1).map((v, i) => [c * (r[i + 1] + 0.02), 1.4 + s * (r[i + 1] + 0.02), v]), z.slice(1, -1).map(() => 0.14), { sides: 4, back: HULL }); }
  b.tube([[0, -5.2, -5.6], [0, -5, -4.6], [0, -5, 4.4], [0, -4.8, 6.4]], [[0.7, 0.6], [1.5, 1.15], [1.5, 1.15], [0.5, 0.4]], { sides: 10, back: HULL, belly: KEEL });
  for (const s of [-1, 1]) {
    for (let k = 0; k < 6; k++) b.box([s * 1.5, -4.8, -3.8 + k * 1.5], [0.16, 0.7, 1], { back: PANE, move: lit });
    b.tube([[s * 0.8, -4.2, 0], [s * 0.9, -3.4, 0]], [0.2, 0.2], { sides: 5, back: KEEL });
    b.box([s * 2.9, -4.9, -2], [3, 0.24, 0.6], { back: KEEL });
    b.tube([[s * 4.6, -4.9, -3.2], [s * 4.6, -4.9, -2.6], [s * 4.6, -4.9, -0.9], [s * 4.6, -4.9, -0.6]], [0.7, 1.15, 1.15, 0.5], { sides: 10, back: TRIM });
  }
  for (const z2 of [-3, 3]) b.tube([[0, -4.4, z2], [0, -3, z2]], [0.24, 0.2], { sides: 5, back: KEEL });
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a), at = (d, q) => [c * d, 1.4 + s * d, q];
    b.sheet([at(3, -10.6), at(1.5, -14.6)], [at(6.2, -12.8), at(6, -16.4)], { back: HULL, edge: TRIM });
    const run = [0, 2, 4, 6, 8], fly = (p) => [1, Math.max(0, -16.4 - p.z) / 8, 4, 0];
    b.sheet(run.map((d) => at(6, -16.4 - d)), run.map((d) => at(6 - 0.9 * (1 - d / 10), -16.4 - d)), { back: 0xffffff, move: fly });
  }
  return b.finish();
}
/** A long banner on a mast, for a roof. */
export function banner() {
  const b = body(), on = () => [0, 0, 1, 0], z = [0.08, 2.6, 5, 7.4, 9.8], fly = (p) => [1, Math.max(0, p.x - 0.08) / 9.7, 1, 0], half = [1.7, 1.55, 1.4, 1.25, 1.1];
  b.tube([[0, -1.5, 0], [0, 12, 0]], [0.3, 0.14], { sides: 5, back: HULL, move: on });
  b.tube([[0, 11.9, 0], [0, 12.4, 0], [0, 12.9, 0]], [0.12, 0.42, 0.05], { sides: 6, back: HULL, move: on });
  b.sheet(z.map((x, i) => [x, 9.8 + half[i], 0]), z.map((x) => [x, 9.8, 0]), { back: 0xffffff, move: fly });
  b.sheet(z.map((x, i) => [x - (i === 4 ? 2 : 0), 9.8, 0]), z.map((x, i) => [x, 9.8 - half[i], 0]), { back: HULL, move: (p) => [0, ...fly(p).slice(1)] });
  return b.finish();
}
