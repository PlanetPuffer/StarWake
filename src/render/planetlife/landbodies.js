// The houses and mills of the people on land, as large as they are, on a footing that goes into the ground: slate roofs on the rocky planets, long
// low halls half in the snow on the ice, domes and awnings in the desert. Four numbers a corner tell their one shader what it does. Limb: 1, its roof; how far along
// its banner; 1, a house's banner and mast, 2, a mill's sails, turning, 3, the beast in the sand, swaying by the second number, 4, what streams behind an airship; 1, lit.
import { LAMPS, body, living } from './living.js';
import { LAMP, upper } from './seabodies.js';

/** Half a house's width and length and its height, per planet; how far it reaches round its middle; how deep its footing goes; a mill's hub over the ground, and its sails' length. */
export const COTTAGE = Object.freeze({ rocky: { wide: 2.8, long: 4, tall: 7.4, reach: 5.6 }, forest: { wide: 2.9, long: 4.4, tall: 7, reach: 6 }, ice: { wide: 3, long: 5, tall: 6.2, reach: 6.8 }, desert: { wide: 3.6, long: 3.6, tall: 6.4, reach: 6.6 } });
export const FOOTING = 4, MILL = Object.freeze({ hub: 10.5, sail: 5.2, out: 3.3, reach: 6 });
const ROOF = 0xffffff, LOOK = { rocky: { wall: 0xb4a68c, trim: 0xe6dfcc, foot: 0x7c766c, wood: 0x6a5240, sail: 0xf2ead6 }, forest: { wall: 0x8a6846, trim: 0xd8c49c, foot: 0x77725f, wood: 0x5c4636, sail: 0xf0e6cc }, ice: { wall: 0x7a5e4a, trim: 0xd4c2a6, foot: 0xe4eef6, wood: 0x5c4636, sail: 0xe6eef4 }, desert: { wall: 0xc49468, trim: 0xead6b4, foot: 0xae8058, wood: 0x74543c, sail: 0xf4ead4 } };
const CLOTH = 0x2f8f9c, lit = { back: 0xfff6dc, move: () => LAMP };

export const PLACE = /* glsl */ `mat3 turn = standing(); vLamp = limb.w; vec3 local = position, way = normal;
  if (limb.z > 3.5) local.x += limb.y * 0.8 * sin(uLifeTime * 3.0 - limb.y * 6.0);
  else if (limb.z > 2.5) local.x += limb.y * 0.05 * sin(aWay.w - position.z * 5.0);
  else if (limb.z > 1.5) { float a = uLifeTime * 0.55 + aHow.w, c = cos(a), s = sin(a); mat2 spun = mat2(c, s, -s, c); vec2 hub = vec2(0.0, ${MILL.hub.toFixed(1)}); local.xy = spun * (local.xy - hub) + hub; way.xy = spun * way.xy; }
  else if (limb.z > 0.5) { local *= aWay.w; local.z += limb.y * sin(uLifeTime * 3.0 - limb.y * 6.0); }
  vec3 objectNormal = turn * way; vec3 transformed = aAt.xyz + turn * local * aAt.w; if (limb.x > 0.5) vColor.rgb *= aHow.xyz;`;
/** What houses, mills, geysers' mouths, the beast in the sand and a city's airships, liners and banners wear: one shader, so that a planet has one to make. aWay's last: 1, it flies its banner (its size), or how far round its tail's beat is; aHow: its roof's colour, and how far round its sails are. */
export const landMaterial = (shared, fill, uLamps = { value: 0 }) => living(shared, { name: 'land body', fill, uniforms: { uLamps }, place: PLACE, ...LAMPS });

/** A band of `sides` round (x, z) from each [radius, y] to the next. */
const round = (b, x, z, rings, look, sides = 12) => b.tube(rings.map(([, y]) => [x, y, z]), rings.map(([r]) => r), { sides, ...look });

const DRAWS = {
  rocky(b, size, { wall, trim, foot }) {
    const { wide: w, long: l, tall } = size;
    upper(b, size, { wall, trim });
    b.tube([[0, -FOOTING, 0], [0, 0.1, 0], [0, 0.55, 0]], [[w * 1.5, l * 1.42], [w * 1.44, l * 1.38], [w * 1.36, l * 1.32]], { sides: 12, back: foot });
    b.tube([[w * 0.45, tall * 0.5, -l * 0.55], [w * 0.45, tall * 1.12, -l * 0.55], [w * 0.45, tall * 1.2, -l * 0.55]], [0.62, 0.5, 0.62], { sides: 6, back: foot });
  },
  forest(b, size, { wall, trim, foot, wood }) { // logs laid on each other, their ends crossed at the corners, a stack of firewood against the wall
    const { wide: w, long: l, tall } = size;
    upper(b, size, { wall, trim });
    b.tube([[0, -FOOTING, 0], [0, 0.1, 0], [0, 0.5, 0]], [[w * 1.5, l * 1.36], [w * 1.44, l * 1.32], [w * 1.36, l * 1.26]], { sides: 12, back: foot });
    for (const s of [-1, 1]) for (const y of [0.8, 1.6, 2.4]) { b.tube([[s * w * 1.02, y, -l * 1.12], [s * w * 1.02, y, l * 1.12]], [0.24, 0.24], { sides: 5, back: wood }); b.tube([[-w * 1.18, y + 0.4, s * l * 1.01], [w * 1.18, y + 0.4, s * l * 1.01]], [0.22, 0.22], { sides: 5, back: wood }); }
    b.box([-w * 0.5, tall * 0.62, -l * 0.6], [1.2, tall * 1.2, 1.2], { back: foot });
    b.box([w * 1.24, 1.2, l * 0.2], [0.9, 1.6, l * 0.9], { back: 0xb8946a });
  },
  ice(b, size, { wall, trim, foot, wood }) {
    const { wide: w, long: l, tall } = size;
    upper(b, size, { wall, trim, out: 1.62, low: 0.14 });
    b.tube([[0, -FOOTING, 0], [0, -0.2, 0], [0, 0.7, 0]], [[w * 2, l * 1.55], [w * 1.85, l * 1.45], [w * 1.2, l * 1.12]], { sides: 14, back: foot }); // the snow banked against it
    for (const s of [-1, 1]) for (const e of [-1, 1]) b.tube([[e * w * 0.5, tall * 0.62, s * l * 1.21], [0, tall * 1.16, s * l * 1.24], [-e * w * 0.34, tall * 1.42, s * l * 1.28]], [0.16, 0.16, 0.05], { sides: 5, back: wood }); // the crossed boards of its gables
    b.tube([[0, tall * 0.8, -l * 0.3], [0, tall * 1.24, -l * 0.3]], [0.5, 0.42], { sides: 6, back: wood });
  },
  desert(b, { wide: w, tall }, { wall, trim, foot, wood }) {
    const dome = (x, z, r, h, up) => round(b, x, z, [[r * 1.1, -FOOTING], [r, up], [r * 1.07, up + 0.1], [r * 1.05, up + 0.45], [r * 0.95, up + 0.5], [r * 0.84, up + h * 0.5], [r * 0.52, up + h * 0.84], [r * 0.12, up + h], [0.09, up + h + 0.9], [0.03, up + h + 1.4]], { back: [foot, wall, trim, trim, 0xffffff, 0xffffff, 0xffffff, 0xffffff, trim, trim], belly: [foot, wall, trim, trim, 0xf4ecdc, 0xf4ecdc, 0xf4ecdc, 0xf4ecdc, trim, trim] }, 14);
    dome(0, 0, w, tall * 0.42, tall * 0.36);
    dome(-w * 1.02, w * 0.62, w * 0.56, tall * 0.26, tall * 0.24);
    for (const k of [0, 3, 9, 11]) { const a = ((k + 0.5) / 14) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), r = w * 1.006, at = (q, y) => [c * r - s * q, y, s * r + c * q]; // (on the flats of its wall)
      b.sheet([at(-0.4, 1.75), at(0.4, 1.75)], [at(-0.4, 0.75), at(0.4, 0.75)], lit); }
    const poles = [[w * 1.75, 1], [w * 1.75, -1]].map(([x, s]) => [x, 1.9, s * 1.9]); // an awning before the door
    for (const [x, y, z] of poles) b.tube([[x, -2, z], [x, y + 0.15, z]], [0.1, 0.08], { sides: 5, back: wood });
    b.sheet([[w * 0.95, tall * 0.34, -1.3], [w * 0.98, tall * 0.36, 0], [w * 0.95, tall * 0.34, 1.3]], [[poles[1][0], 1.9, -1.9], [poles[0][0] - 0.2, 1.7, 0], [poles[0][0], 1.9, 1.9]], { back: CLOTH, under: 0x226a74, edge: 0xd8efe8 });
  },
};
/** A house of `biome`'s people. */
export function cottage(biome) {
  const b = body(), look = LOOK[biome], { wide, long } = COTTAGE[biome], x = biome === 'desert' ? 0 : wide * 0.9, z = biome === 'desert' ? -wide * 0.92 : long * 0.9;
  DRAWS[biome](b, COTTAGE[biome], look);
  const xs = [0, 1.6, 3.2, 4.6], on = () => [0, 0, 1, 0], fly = (p) => [0, Math.max(0, p.x - x) / 4.6, 1, 0];
  b.tube([[x, -1, z], [x, 11.5, z]], [0.16, 0.08], { sides: 5, back: look.trim, move: on }); // (only the largest flies one: landfolk.js)
  b.sheet(xs.map((q) => [x + q, 11.2, z]), xs.map((q) => [x + q, 9 + q * 0.28, z]), { back: 0x3a9cc4, move: fly });
  return b.finish();
}
/** A mill: a tapered tower under a cap, four sails on its face, turning about its hub. */
export function mill(biome) {
  const b = body(), { wall, trim, foot, wood, sail } = LOOK[biome], { hub, sail: long, out } = MILL, spin = () => [0, 0, 2, 0];
  round(b, 0, 0, [[3, -FOOTING], [2.9, 0.4], [2.4, 4], [1.95, hub - 0.6]], { back: [foot, foot, wall, trim] }, 10);
  round(b, 0, 0, [[2.35, hub - 0.7], [2.2, hub + 0.4], [1.3, hub + 1.7], [0.1, hub + 2.7]], { back: ROOF, move: () => [1, 0, 0, 0] }, 10);
  b.tube([[0, hub, 1.2], [0, hub, out + 0.4]], [0.3, 0.26], { sides: 6, back: wood, move: spin });
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), at = (r, q, d = 0) => [c * r - s * q, hub + s * r + c * q, out + d];
    b.tube([at(0, 0), at(long, 0)], [0.13, 0.07], { sides: 4, back: wood, move: spin });
    b.sheet([at(1.1, 0.05), at(long * 0.6, 0.05), at(long * 0.96, 0.05)], [at(1.1, 1.15, 0.35), at(long * 0.6, 1.5, 0.45), at(long * 0.96, 1.25, 0.35)], { back: sail, edge: i % 2 ? sail : CLOTH, move: spin });
  }
  for (const y of [2.2, 5.4]) for (const s of [-1, 1]) { const r = 2.92 - y * 0.11; b.sheet([[s * r, y + 0.5, -0.35], [s * r, y + 0.5, 0.35]], [[s * r, y - 0.4, -0.35], [s * r, y - 0.4, 0.35]], lit); }
  return b.finish();
}
/** The mouth of a geyser: terraces of ice round a pool. */
export function vent() {
  const b = body(), ice = 0xd6e8f2, step = 0xf2f8fc, pool = 0x4f9fb4;
  round(b, 0, 0, [[6.6, -3], [6.1, 0.1], [5.2, 0.7], [4.7, 0.8], [4.3, 1.5], [3.5, 1.7], [3.1, 2.5], [2.5, 2.6], [2, 2], [1.9, 1.9], [0.2, 1.85]], { back: [ice, ice, step, ice, step, ice, step, step, pool, pool, pool] }, 16);
  for (const [a, d, r, h] of [[0.5, 5.6, 0.9, 1.7], [2.4, 5.9, 1.2, 1.3], [4.4, 5.5, 0.8, 2.1]]) round(b, Math.cos(a) * d, Math.sin(a) * d, [[r * 1.3, -2], [r, h * 0.5], [r * 0.5, h], [r * 0.1, h * 1.2]], { back: step }, 7);
  return b.finish();
}
/** The beast under the sand, 1 long: a high humped back under a long sail held up by its spines, as a lizard's is, broad flippers and flukes. */
export function sandBeast() {
  const b = body(), hide = 0x5e463e, dapple = 0x765a4c, dark = 0x33241f, pale = 0xf2e8d2, move = (p) => [0, Math.min(1, Math.max(0, 0.05 - p.z) / 0.55), 3, 0];
  const z = [-0.5, -0.42, -0.33, -0.22, -0.1, 0.03, 0.15, 0.26, 0.36, 0.44, 0.5], w = [0.01, 0.024, 0.045, 0.078, 0.112, 0.132, 0.13, 0.11, 0.086, 0.06, 0.014], h = [0.01, 0.024, 0.042, 0.072, 0.108, 0.13, 0.126, 0.1, 0.072, 0.046, 0.012], y = [-0.02, -0.018, -0.014, -0.008, 0, 0, -0.004, -0.014, -0.026, -0.036, -0.042];
  b.tube(z.map((v, i) => [0, y[i], v]), w.map((v, i) => [v, h[i]]), { sides: 18, back: z.map((_, i) => (i % 2 ? hide : dapple)), belly: pale, move });
  const over = (q) => { let i = 0; while (i < z.length - 2 && z[i + 1] < q) i++; const t = (q - z[i]) / (z[i + 1] - z[i]), mix = (a) => a[i] + (a[i + 1] - a[i]) * t; return { y: mix(y) + mix(h), h: mix(h), w: mix(w), m: mix(y) }; };
  const spines = 12, foot = [], half = [], edge = [];
  for (let i = 0; i <= 2 * spines; i++) { // each spine stands over the skin between it and the next
    const t = i / (2 * spines), q = -0.36 + 0.62 * t, tall = 0.15 * Math.sin(Math.PI * t ** 0.85) ** 0.75 * (i % 2 ? 0.8 : 1), from = over(q).y - 0.012, back = 0.045 + 0.05 * (1 - t);
    foot.push([0, from, q]);
    half.push([0, from + 0.012 + tall * 0.5, q - back * 0.35]);
    edge.push([0, from + 0.012 + tall, q - back]);
    if (i % 2 === 0 && i > 0 && i < 2 * spines) b.tube([foot[i], half[i], [0, edge[i][1] + 0.014, edge[i][2] - 0.01]], [0.007, 0.005, 0.0015], { sides: 5, back: dark, move });
  }
  b.sheet(foot, half, { back: hide, under: hide, edge: 0xc8a898, move });
  b.sheet(half, edge, { back: 0xc8a898, under: 0xc8a898, edge: pale, move });
  for (const s of [-1, 1]) {
    for (const [q, up, r] of [[0.22, 0.62, 0.013], [0.12, 0.7, 0.018], [0.0, 0.72, 0.019], [-0.11, 0.7, 0.015], [-0.21, 0.66, 0.011]]) { const o = over(q), a = Math.asin(up); b.tube([[s * o.w * Math.cos(a) * 0.96, o.m + o.h * up * 0.96, q + 0.02], [s * (o.w * Math.cos(a) + r), o.m + o.h * up + r, q - 0.012], [s * (o.w * Math.cos(a) + r * 0.7), o.m + o.h * up + r * 1.3, q - 0.045]], [r, r * 0.75, r * 0.12], { sides: 6, back: dark, belly: hide, move }); } // knobs down its shoulders
    const skin = (lead, trail) => b.sheet(...(s > 0 ? [lead, trail] : [trail, lead]).map((l) => l.map(([x, v, q]) => [s * x, v, q])), { back: hide, under: pale, edge: dapple, move });
    skin([[0.11, -0.03, 0.19], [0.19, -0.05, 0.14], [0.25, -0.07, 0.05], [0.27, -0.08, -0.02]], [[0.11, -0.03, 0.05], [0.17, -0.05, 0.02], [0.22, -0.07, -0.02], [0.26, -0.08, -0.04]]);
    skin([[0, -0.012, -0.45], [0.06, -0.01, -0.5], [0.11, -0.008, -0.56]], [[0, -0.012, -0.5], [0.05, -0.01, -0.55], [0.11, -0.008, -0.58]]);
  }
  return b.finish(2);
}
