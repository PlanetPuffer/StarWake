// The trade port on Cairn's cliff, laid out by level (the port's design, 2026-12-26, §3): a harbour cut into the rock's face, and from level III
// curved piers with round pads, out over the drop on either side of it and lower. The scene draws it from this (render/base/port.js), its ships
// go by its berths (traffic.js) and a fight stands it as solid (sim/basestands.js). Broken, its top level is a ruin and what is under it works on.
// Its own frame: x along the cliff, y over the plateau's level, z out over the drop.
import { CLIFF, LEVEL, brink } from './baseplan.js';

const OUT = brink(CLIFF.port);
export const PORT_YAW = Math.PI / 2 - CLIFF.port, PORT_ORIGIN = Object.freeze([Math.cos(CLIFF.port) * OUT, LEVEL, Math.sin(CLIFF.port) * OUT]);
const COS = Math.cos(PORT_YAW), SIN = Math.sin(PORT_YAW);
/** A place of the port's frame in the world. */
export const portAt = ([x, y, z]) => [PORT_ORIGIN[0] + x * COS + z * SIN, LEVEL + y, PORT_ORIGIN[2] - x * SIN + z * COS];
/** How far out the brink lies at `x` along the cliff. */
export function rim(x) {
  let z = 40;
  for (let k = 0; k < 90; k++, z--) { const [a, , b] = portAt([x, 0, z]); if (Math.hypot(a, b) <= brink(Math.atan2(b, a))) break; }
  return z;
}
/** How much the harbour's face leans out going down. */
export const LEAN = 0.1;
const EDGE = Math.max(...[-90, -60, -30, 0, 30, 60, 90].map(rim)), UP = -2, LOW = UP - 38; // the brink at its furthest before it; the tops of its two rows of bays
export const DECK = UP + 2.4; // its terrace

const mix = (a, b, t) => a + (b - a) * t, ease = (t) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
/** A bay: `at` its middle along the face, `y` its top, `across` and `high`; `kind`: who calls there; `dark`: its level is the one broken. */
const bay = (at, y, kind, across, high, by = 1) => ({ x0: at - across / 2, x1: at + across / 2, y0: y - high, y1: y, kind, by });
const BAYS = [
  [bay(0, UP, 'skiff', 42, 34)],
  [bay(-21, UP, 'skiff', 42, 36), bay(21, UP, 'skiff', 42, 36, 2)],
  [bay(-44, UP, 'skiff', 40, 38), bay(6, UP, 'trader', 60, 38), bay(56, UP, 'skiff', 40, 38, 3)],
  [bay(-70, UP, 'skiff', 40, 38), bay(-20, UP, 'trader', 60, 38), bay(40, UP, 'trader', 60, 38), bay(-70, LOW, 'skiff', 40, 36, 4), bay(-20, LOW, 'skiff', 60, 36, 4), bay(40, LOW, 'skiff', 60, 36, 4)],
  [bay(0, UP + 10, 'bulker', 92, 88, 5), bay(-72, UP, 'trader', 52, 38), bay(72, UP, 'trader', 52, 38), bay(-72, LOW, 'skiff', 52, 38), bay(72, LOW, 'skiff', 52, 38), bay(-114, UP, 'skiff', 32, 36), bay(114, UP, 'skiff', 32, 36, 5)],
];
/** On its terrace: vaulted halls ([x, w, h, l]), stacks of freight ([x, how many along, how high]), the harbour master's tower ([x, y over the terrace, high, wide]) and cranes by their x. */
const TOPS = [
  { halls: [[0, 16, 9, 14]], stacks: [], cranes: [13] },
  { halls: [[-24, 22, 13, 20]], stacks: [[6, 4, 1.8]], cranes: [-6, 34] },
  { halls: [[-46, 26, 15, 22]], stacks: [[-20, 5, 2.2]], tower: [56, 0, 40, 4.4], cranes: [-24, 30, -60] },
  { halls: [[-72, 30, 18, 24], [20, 26, 15, 22]], stacks: [[-46, 6, 2.6]], tower: [54, 0, 56, 5], cranes: [-48, 4, 66, -86] },
  { halls: [[-74, 34, 21, 26], [74, 34, 21, 26]], stacks: [[-122, 4, 2.6], [102, 4, 2.6]], tower: [0, 0, 78, 6.4], cranes: [-94, -50, 50, 94] },
];
/** Its piers: on side `e`, down from y0 to y1, `wide` to the side and `reach` out, `pads` [share, kind], `cranes` by their share, `carts` that drive on it; `inner`: its pads are on the harbour's side, out from under the pier over it. The one a hit breaks off first. */
const great = (e, more) => ({ e, y0: DECK, z0: -22, ...more }), PIERS = [[], [],
  [great(-1, { y1: -22, wide: 34, reach: 74, half: 5, pads: [[0.6, 'skiff'], [0.95, 'trader']], cranes: [0.76], carts: 3 })],
  [1, -1].map((e) => great(e, { y1: -30, wide: 38, reach: 88, half: 5.6, pads: [[0.56, 'skiff'], [0.92, 'trader']], cranes: [0.76], carts: 4 })),
  [1, -1].flatMap((e) => [
    great(e, { y1: -36, wide: 46, reach: 124, half: 7.4, pads: [[0.52, 'trader'], [0.96, 'trader']], cranes: [0.64, 0.8], carts: 6 }),
    { e, y0: -66, y1: -72, z0: -8, wide: 6, reach: 98, half: 4.4, inner: true, pads: [[0.66, 'skiff'], [0.93, 'skiff']], cranes: [], carts: 0 },
  ]),
];
const SNAPPED = 0.5; // how much of a pier is left where it is broken off
const PAD = { skiff: 10, trader: 16 };
/** How far out its face stands past the brink, by level. */
const FACE = [48, 48, 48, 56, 64];
/** How far a bay goes back, no further than the cliff's ledges come out behind it, and how far its floor runs out before it, by who calls there and whether it is in the lower row. */
const DEEP = (kind, low, level) => (kind === 'bulker' ? 25 : low && level === 4 ? 16 : 27), LIP = (kind, low) => (kind === 'bulker' ? 34 : kind === 'trader' ? 24 : low ? 22 : 15);
const OUTSIDE = { bulker: 34, trader: 9, skiff: 5 }; // how far before its mouth who calls there lies

/** A point of pier `p` at share `t` of it, `aside` off its middle, square to the way it runs and outwards, `up` over its deck. One off the terrace is level till it is past the rock beside the harbour. */
export function onPier({ e, x0, y0, y1, z0, wide, reach }, t, aside = 0, up = 0) {
  const a = t * 1.75, dx = wide * Math.cos(a), dz = (reach * Math.sin(a)) / 1.178, l = Math.hypot(dx, dz);
  return [x0 + e * (wide * Math.sin(a) + (aside * dz) / l), mix(y0, y1, y0 === DECK ? ease((t - 0.22) / 0.72) : ease(t * 1.12)) + up, z0 + (reach * (1 - Math.cos(a))) / 1.178 - (aside * dx) / l];
}

/**
 * The port at `level`, its top level a ruin with `broken`: `Z` how far out its face stands, `x0` to `x1`; `bays` (each with `Z` its own face, `deep`, `lip`, `dark`, `freight`: stacked at its back where there is room), `halls`,
 * `stacks`, `tower`, `cranes`, `piers` (`to`: the share of it that stands) and `berths`, where its ships lie: { kind, at, yaw, mouth: in a bay's, its bow inwards; else on a pad },
 * all in its own frame.
 */
export function portPlan(level, broken = false) {
  const Z = EDGE + FACE[level - 1], dark = ({ by }) => broken && by === level;
  const bays = BAYS[level - 1].map((b) => { const low = b.y1 < -30; return { ...b, low, Z: low ? Z + (UP - b.y1) * LEAN : Z, deep: DEEP(b.kind, low, level), lip: LIP(b.kind, low), dark: dark(b), freight: !dark(b) && b.kind !== 'bulker' && !(low && level === 4) }; });
  const x0 = Math.min(...bays.map((b) => b.x0)), x1 = Math.max(...bays.map((b) => b.x1));
  const piers = PIERS[level - 1].map((p, i) => ({ ...p, x0: (p.e < 0 ? x0 : x1) - p.e * 4, z0: Z + p.z0, to: broken && i === 0 ? SNAPPED : 1 }));
  const berths = bays.filter((b) => !b.dark).map((b) => {
    const m = (b.x0 + b.x1) / 2, floor = b.y0 + 2.4;
    return { kind: b.kind, at: [m, floor + (b.kind === 'bulker' ? 2 : 0.4), b.Z + (b.y1 - floor) * LEAN + OUTSIDE[b.kind]], yaw: Math.PI, mouth: true };
  });
  for (const p of piers) p.pads.forEach(([t, kind]) => { if (t < p.to) { const [x, y, z] = padAt(p, t, kind); berths.push({ kind, at: [x, y + 0.4, z], yaw: kind === 'skiff' && !p.inner ? p.e * 1.57 + Math.PI : p.e * 0.25, mouth: false }); } });
  return { level, broken, Z, x0, x1, bays, piers, berths, ...TOPS[level - 1] };
}
/** The middle of the pad for `kind` at share `t` of pier `p`, clear of the carts on its deck; and of a crane's stand, across from it. */
export const padAt = (p, t, kind) => beside(p, t, (p.inner ? -1 : 1) * (p.half + PAD[kind] + (p.carts ? 1.5 : 0)));
export const standAt = (p, t) => beside(p, t, -p.half - 7);
function beside(p, t, off) { // straight out to its side, `off` from the line it runs in where carts need the room
  const [x, y, z] = onPier(p, t, 0, 0.4), [a] = onPier(p, t, 1);
  return [x + p.e * off / (p.carts ? Math.max(0.6, Math.abs(a - x)) : 1), y, z];
}
/** How wide a pad for `kind` is, its middle to its rim. */
export const padWide = (kind) => PAD[kind];
