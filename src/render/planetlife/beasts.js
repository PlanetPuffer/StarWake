// The bodies of what lives on the planets: grazing beasts, the alien world's giants, birds and drifting bells, each 1 long (a bird and a
// bell 1 across), its head to +z. What moves in them is their shaders' (herds.js, flocks.js), by the four numbers of a corner's limb.
import { body } from './living.js';

/** A grazing beast, `L` long in the back and `H` high at the shoulder: `leg` how much of that is leg, `neck` how long and `rise` how high it holds it. Limb: a leg's turn in the step, how far down the leg; how far it nods. */
function beast({ L, H, leg, girth, hump = 0, neck, rise, coat, belly, face, horns, sail = 0, shag = 0, rump = coat }) {
  const b = body(), hip = H * leg, mid = hip + girth * 0.8, k = girth, nod = (p) => [0, 0, Math.max(0, p.z - L * 0.3) / L, 0];
  b.tube([[0, mid - girth * 0.1, -L * 0.5], [0, mid + girth * 0.1, -L * 0.42], [0, mid, -L * 0.2], [0, mid + hump * 0.3, L * 0.08], [0, mid + hump * 0.5, L * 0.28], [0, mid + hump * 0.2, L * 0.42]],
    [[girth * 0.2, girth * 0.25], [girth * 0.62, girth * 0.75], [girth * 0.8, girth * 0.88], [girth * 0.88, girth + hump * 0.4], [girth * 0.78, girth + hump * 0.55], [girth * 0.45, girth * 0.6]], { sides: 10, back: [rump, rump, coat, coat, coat, coat], belly });
  if (shag) for (const s of [-1, 1]) { const zs = [-0.42, -0.2, 0.1, 0.36]; b.sheet(zs.map((z) => [s * girth * 0.72, mid, z * L]), zs.map((z, i) => [s * girth * 0.95, mid - girth - shag * (i % 2 ? 1 : 0.75), z * L]), { back: coat, edge: belly }); }
  const root = [0, mid + hump * 0.35, L * 0.36], head = [0, mid + rise, L * 0.36 + neck], y = head[1] - k * 0.05, z = head[2];
  b.tube([root, [0, mid + rise * 0.55, L * 0.36 + neck * 0.55], head], [[k * 0.5, k * 0.66], [k * 0.34, k * 0.46], [k * 0.27, k * 0.36]], { back: coat, belly, move: nod });
  b.tube([[0, y + k * 0.12, z - k * 0.3], [0, y + k * 0.1, z + k * 0.15], [0, y - k * 0.2, z + k * 0.75], [0, y - k * 0.38, z + k * 1.15]], [[k * 0.24, k * 0.24], [k * 0.36, k * 0.4], [k * 0.26, k * 0.28], [k * 0.14, k * 0.15]], { back: face, belly: face, move: nod });
  if (horns) for (const s of [-1, 1]) b.tube(horns.map(([hx, hy, hz]) => [s * hx * k, y + hy * k, z + hz * k]), horns.map((_, i) => k * 0.15 * (1 - i / horns.length) + 0.03), { sides: 5, back: 0xe6dcc4, belly: 0xb8a888, move: nod });
  if (sail) { const zs = [-0.38, -0.2, 0, 0.2, 0.36]; b.sheet(zs.map((v) => [0, mid + girth * 0.7, v * L]), zs.map((v, i) => [0, mid + girth * 0.8 + sail * [0.25, 0.8, 1, 0.85, 0.3][i], v * L - 0.6]), { back: coat, edge: face }); }
  b.tube([[0, mid + girth * 0.2, -L * 0.48], [0, mid - girth * 0.2, -L * 0.58], [0, mid - girth * 1.1, -L * 0.62]], [k * 0.12, k * 0.08, k * 0.03], { sides: 5, back: coat });
  for (const [x, at, turn] of [[-1, 0.3, 0], [1, 0.3, 0.9], [-1, -0.36, 3.4], [1, -0.36, 4.2]]) { // in a gallop's order
    const X = x * girth * 0.5, Z = at * L, fore = at > 0 ? 1 : -1, move = (p) => [turn, Math.min(1, Math.max(0, 1 - p.y / hip)), 0, 0];
    b.tube([[X * 0.9, hip + girth * 0.35, Z], [X, hip * 0.98, Z], [X, hip * 0.5, Z + 0.05 * hip * fore], [X, hip * 0.12, Z - 0.03 * hip], [X, 0, Z + 0.04 * hip]], [[girth * 0.3, girth * 0.42], [girth * 0.24, girth * 0.34], [girth * 0.13, girth * 0.16], girth * 0.1, girth * 0.14], { sides: 6, back: coat, belly: face, move });
  }
  return b.finish(2);
}
const SWEPT = [[0.16, 0.3, 0], [0.75, 0.75, -0.3], [1.15, 1.45, -0.1], [1.05, 2.2, 0.35]], CURLED = [[0.2, 0.25, 0], [0.95, 0.2, -0.1], [1.35, 0.55, 0.4], [1.2, 1.05, 0.8]];

/** The giant of the alien world: a great shelled back on six long legs, its feelers down in the growth. */
function giant() {
  const b = body(), feel = (p) => [0, 0, Math.max(0, 9 - p.y) / 9, 0];
  b.tube([[0, 11.4, -8.5], [0, 12.4, -7], [0, 13.4, -3], [0, 13.8, 1], [0, 13, 5], [0, 11.6, 7.4], [0, 11, 8.4]], [[0.5, 0.3], [3.2, 1.6], [4.9, 2.9], [5.3, 3.3], [4.4, 2.7], [2.2, 1.6], [0.8, 0.8]], { sides: 14, back: 0x3f7f74, belly: 0x6a3f78 });
  for (let i = 0; i < 6; i++) { const z = -5.5 + i * 2.1, h = 16.2 + 0.9 * Math.sin(i * 1.1); b.tube([[0, h - 1.2, z], [0, h + 1.1, z - 0.7], [0, h + 1.9, z - 1.8]], [[0.8, 0.9], [0.4, 0.5], [0.08, 0.1]], { sides: 6, back: 0x9adcc4, belly: 0x3f7f74 }); }
  b.tube([[0, 11.6, 7], [0, 11.2, 9.6], [0, 9.8, 11.8], [0, 8.6, 12.8]], [[1.5, 1.4], [1.2, 1.2], [1.0, 0.9], [0.4, 0.4]], { back: 0x5a4a7c, belly: 0x8a6a9c, move: feel });
  for (const [x, z] of [[-0.6, 12.4], [0, 12.7], [0.6, 12.4]]) b.tube([[x, 9, z], [x * 1.8, 5, z + 1], [x * 2.6, 0.8, z + 0.6]], [0.3, 0.2, 0.06], { sides: 5, back: 0x9adcc4, move: feel });
  for (const x of [-1, 1]) for (let i = 0; i < 3; i++) {
    const Z = -5 + i * 4.8, move = (p) => [i * 2.1 + (x > 0 ? Math.PI : 0), Math.min(1, Math.max(0, 1 - p.y / 11)), 0, 0];
    b.tube([[x * 3.4, 11.6, Z], [x * 6.2, 13, Z + 0.4], [x * 7, 6.4, Z + 0.2], [x * 6.6, 1, Z], [x * 6.7, 0, Z + 0.3]], [[0.9, 0.9], [0.66, 0.7], [0.4, 0.44], [0.3, 0.3], [0.7, 0.5]], { sides: 7, back: 0x4a6a7c, belly: 0x3a2a4c, move });
  }
  return b.finish(2);
}

/** A bird, its sizes shares of its span. Limb: how far out on the wing. */
function bird({ back, belly, tip, long = 0.42, broad = 0.2, tail = 0.16, neck = 0.1 }) {
  const b = body(), L = long, out = (p) => [Math.abs(p.x) * 2, 0, 0, 0], xs = [0.03, 0.17, 0.33, 0.5], lead = [0.07, 0.12, 0.09, -0.08], wide = [broad, broad * 0.85, broad * 0.6, 0.02];
  b.tube([[0, 0, -L * 0.5], [0, 0, -L * 0.2], [0, 0, L * 0.12], [0, L * 0.03, L * 0.12 + neck], [0, 0, L * 0.12 + neck * 2.1]], [[0.012, 0.01], [0.045, 0.04], [0.055, 0.05], [0.035, 0.035], [0.006, 0.006]], { sides: 6, back, belly });
  for (const s of [-1, 1]) b.sheet(xs.map((x, i) => [s * x, 0, lead[i]]), xs.map((x, i) => [s * x, 0, lead[i] - wide[i]]), { back, under: belly, edge: tip, move: out });
  b.sheet([[-0.012, 0, -L * 0.4], [0.012, 0, -L * 0.4]], [[-tail * 0.5, 0, -L * 0.5 - tail], [tail * 0.5, 0, -L * 0.5 - tail]], { back, under: belly, edge: tip });
  return b.finish(0);
}
/** A drifting bell with its feelers. Limb: how far down the bell (it closes and opens), how far down a feeler. */
function bell() {
  const b = body(), rim = (p) => [0, Math.max(0, Math.min(1, (0.4 - p.y) / 0.4)), 0, 0], hang = (p) => [0, 0, Math.max(0, -p.y), 0];
  b.tube([[0, 0.44, 0], [0, 0.4, 0], [0, 0.28, 0], [0, 0.1, 0], [0, -0.02, 0], [0, 0.04, 0]], [0.06, 0.2, 0.38, 0.48, 0.5, 0.36], { sides: 16, back: 0xb8f4e4, belly: 0x9a6ac8, move: rim });
  for (let i = 0; i < 9; i++) { const a = i * 0.698, r = i % 3 ? 0.34 : 0.12, x = Math.cos(a) * r, z = Math.sin(a) * r, l = i % 3 ? 0.9 : 1.5; b.tube([[x, 0.05, z], [x * 0.9, -l * 0.35, z * 0.9], [x * 0.7, -l * 0.7, z * 0.7], [x * 0.6, -l, z * 0.6]], [0.035, 0.03, 0.02, 0.004], { sides: 4, back: 0x8ae8d0, belly: 0x8ae8d0, move: hang }); }
  return b.finish(0);
}

/** Per planet, what grazes there and what flies. */
export const GRAZERS = Object.freeze({
  rocky: () => beast({ L: 11, H: 9, leg: 0.52, girth: 2.3, hump: 1.7, neck: 3.4, rise: 1.6, coat: 0x7d5c3e, belly: 0xd8c49c, face: 0x3a281e, rump: 0xf4ecd8, horns: SWEPT }),
  forest: () => beast({ L: 11, H: 11, leg: 0.58, girth: 2.1, hump: 1.2, neck: 4, rise: 2.4, coat: 0x8a4f2c, belly: 0xe6d2ae, face: 0x4a2c1c, rump: 0xf2e6cc, horns: SWEPT }),
  ice: () => beast({ L: 12, H: 9, leg: 0.42, girth: 3.0, hump: 2.2, neck: 2.4, rise: -0.2, coat: 0x86644a, belly: 0x3a2820, face: 0x2a1e1a, rump: 0xc8b8a4, horns: CURLED, shag: 1.6 }),
  desert: () => beast({ L: 13, H: 17, leg: 0.66, girth: 2.5, hump: 0.6, neck: 5.5, rise: 9, coat: 0x8a4e30, belly: 0xe8cfa4, face: 0x5a3020, sail: 4.6 }),
  lava: () => beast({ L: 12, H: 6, leg: 0.4, girth: 2.4, hump: 0.4, neck: 2.6, rise: -0.4, coat: 0xcabcae, belly: 0x7a6860, face: 0x4a3c38, rump: 0xe4d8cc, sail: 3.2 }),
  alien: giant,
});
export const FLIERS = Object.freeze({
  forest: () => bird({ back: 0x4a3626, belly: 0xe8dcc6, tip: 0x1c1612 }),
  rocky: () => bird({ back: 0x2c2a30, belly: 0xf2ede0, tip: 0x14141a }),
  ocean: () => bird({ back: 0xf4f6f8, belly: 0xffffff, tip: 0x3a4450, long: 0.4, broad: 0.15 }),
  desert: () => bird({ back: 0x3a241a, belly: 0xe8d0a8, tip: 0x1a1210, long: 0.36, broad: 0.24 }),
  ice: () => bird({ back: 0x1c2430, belly: 0xffffff, tip: 0x0c1018, long: 0.5 }),
  lava: () => bird({ back: 0xb09a8c, belly: 0x2a1e1c, tip: 0xe8d4bc, long: 0.5, broad: 0.27, tail: 0.24 }),
  city: () => bird({ back: 0xe8ecf0, belly: 0xffffff, tip: 0x5a6470 }),
  alien: bell,
});
