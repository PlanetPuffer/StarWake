// The city's landmarks drawn with the ship kit (docs/superpowers/specs/2026-12-24-planet-fights-design.md, section 4): the arcology,
// a great tower a town lives in and the tallest thing in the city, a great open bowl and a split tower, lit in a few lines and nobody
// to be seen in any. They stand on the city's own streets (ON_STREETS). Drawn in gen/shipkit/relicscity.js.
import { SINK, TAU, UNIT, about, ball, between, box, euler, layer, onRing, rod, round } from './relickit.js';

/** Where each stands on the streets: the bowl over a crossing, on the four blocks round it; the towers in the middle of a block, off its avenues. */
export const ON_STREETS = Object.freeze({ arcology: 'block', bowl: 'crossing', split: 'block' });

// ---------- the arcology ----------

/**
 * The arcology: a podium ([height, how far out]), three tiers [from, to, how far out] each with a deck at its head `[height, how
 * far out]`, four great buttresses up its corners (`fin`: [how far out, height] up the outer edge), a ring of dwellings on four
 * spokes, decks to land on, a lantern and a mast. `pods` [angle, height, tier's radius]: rooms built out from its flanks.
 */
export const ARC = {
  podium: [[-2, 5.75], [1.4, 5.75], [1.4, 5.3], [3, 5.3]],
  tiers: [[3, 13, 4.2], [13, 23, 3.25], [23, 30, 2.3]],
  decks: [[13, 4.85], [23, 3.85], [30, 2.95]],
  fin: [[5.6, 1], [5.55, 4], [5.0, 8], [4.3, 13], [3.9, 17], [3.45, 20]], finIn: 2.9, thick: 0.6,
  ring: { y: 17.4, r: 5.25, wide: 0.45, high: 0.55 },
  pads: [[Math.PI / 2, 23], [-Math.PI / 2, 23]], pad: { out: 4.65, r: 1.15 },
  crown: { from: 30, to: 34.6, core: 1.35, blades: 8, out: 2.45 },
  mast: [34.6, 39],
  pods: [[0, 4.6, 4.2], [0.3, 6.9, 4.2], [-0.25, 9.6, 4.2], [Math.PI, 5.5, 4.2], [Math.PI + 0.28, 8.3, 4.2], [Math.PI - 0.3, 10.9, 4.2],
    [Math.PI / 2, 4.4, 4.2], [Math.PI / 2 + 0.2, 10.2, 4.2], [-Math.PI / 2, 7.4, 4.2], [-Math.PI / 2 - 0.22, 4.8, 4.2],
    [0.25, 15.2, 3.25], [Math.PI + 0.2, 20.4, 3.25], [Math.PI / 2 - 0.2, 20, 3.25], [-Math.PI / 2 + 0.24, 14.8, 3.25],
    [0, 25.6, 2.3], [Math.PI - 0.1, 27.4, 2.3]],
};
export const FINS = round(4, Math.PI / 4), SPOKES = round(4);

/** Balls in a wall `R` out, from `y0` to `y1`, each reaching a little proud of it. */
function walledRing(y0, y1, R, b = 1) {
  const out = [], rows = Math.max(1, Math.ceil((y1 - y0) / 1.2));
  for (let i = 0; i <= rows; i++) {
    const y = y0 + 0.45 + ((y1 - y0 - 0.9) * i) / rows;
    for (const a of round(Math.ceil((TAU * R) / 1.2), i * 0.4)) out.push(ball(onRing(a, R - b + 0.15, y), b));
  }
  return out;
}
/** Balls under a deck at height `y` from `r0` out to `r1`. */
function deck(y, r0, r1) {
  const out = [];
  for (let r = r1 - 0.55; r > r0 - 0.5; r -= 0.95) for (const a of round(Math.ceil((TAU * r) / 1.05), r)) out.push(ball(onRing(a, r, y - 0.52), 0.66));
  return out;
}

const arcology = (() => {
  const out = [];
  const [[y0, r0], [y1], [, r2], [y3]] = ARC.podium;
  out.push(...walledRing(y0 + 0.6, y1, r0), ...walledRing(y1 - 0.3, y3, r2), ...deck(y1, r2, r0), ...deck(y3, ARC.tiers[0][2], r2));
  // Each tier's wall, and its heart: balls up the middle, ending at the tier's head and foot.
  for (const [from, to, R] of ARC.tiers) {
    out.push(...walledRing(from, to, R));
    // They reach a little into the tier above and the one under, or the podium, so that no pinch is left between.
    const q = R - 0.9, low = from + q - 1.2, high = to - q + 0.9, n = Math.max(1, Math.ceil((high - low) / 1.1));
    for (let i = 0; i <= n; i++) out.push(ball([0, low + ((high - low) * i) / n, 0], q));
  }
  out.push(ball([0, 3, 0], 3.2), ball([0, 0.4, 0], 2.6), ...round(7).map((a) => ball(onRing(a, 2.6, 0.4), 2.5))); // the podium's
  ARC.decks.forEach(([y, r], i) => out.push(...deck(y, ARC.tiers[i + 1]?.[2] ?? 0.4, r)));
  for (const a of FINS) {
    // Rods laid from inside the tower out to the buttress's edge, close enough that nothing passes between.
    for (let y = ARC.fin[0][1] + 0.3; y < ARC.fin.at(-1)[1]; y += 0.62) {
      const edge = between(ARC.fin.map(([r, h]) => [h, r]), y)[0];
      out.push(rod(onRing(a, ARC.finIn, y), onRing(a, edge - 0.25, y), 0.45));
    }
  }
  const { y, r, wide, high } = ARC.ring;
  for (const dy of [-high / 2, high / 2]) for (const a of round(Math.ceil((TAU * r) / 0.75), dy)) out.push(ball(onRing(a, r, y + dy), wide + 0.1));
  for (const a of SPOKES) out.push(rod(onRing(a, 3, y), onRing(a, r, y), 0.32));
  for (const [a, h] of ARC.pads) {
    const c = onRing(a, ARC.pad.out, h - 0.2);
    out.push(rod(onRing(a, 2.8, h - 0.25), c, 0.28), ball([c[0], h - 0.55, c[2]], 0.65));
    for (const q of round(8)) out.push(ball([c[0] + Math.cos(q) * (ARC.pad.r - 0.4), h - 0.3, c[2] + Math.sin(q) * (ARC.pad.r - 0.4)], 0.45));
  }
  const { from, to, core, blades, out: far } = ARC.crown;
  out.push(...walledRing(from, to - 1.2, core, 0.8), ...deck(to - 1.2, 0.3, core), ball([0, to - 0.9, 0], 0.8));
  for (const a of round(blades, TAU / blades / 2)) for (const [p, q] of [[[far, from], [far + 0.15, to - 2]], [[far + 0.15, to - 2], [far - 0.55, to]]]) out.push(rod(onRing(a, p[0] - 0.2, p[1]), onRing(a, q[0] - 0.2, q[1]), 0.34));
  out.push(rod([0, to - 0.6, 0], [0, ARC.mast[1], 0], 0.32, 0.3));
  for (const [a, h, R] of ARC.pods) out.push(box(onRing(a, R + 0.12, h), [0.34, 0.45, 0.68], { turn: about.y(-a) }));
  return out;
})();

// ---------- the bowl ----------

/** The bowl: its floor `floor` round, its foot `foot`, its plinth's steps [height, how far out]; `tiers` of them, `fins` round it; the roof over its high side. */
export const BOWL = { floor: 5.2, foot: 8.3, deep: 2.6, plinth: [[0, 9.7], [-0.4, 10.1], [-0.8, 10.5]], tiers: 7, fins: 36, roof: { half: 1.75, wide: 3.1 } };
/** How far round it `a` is from its low front (-Z), 0 to 1 at its high back. */
const backOf = (a) => { const t = (1 + Math.sin(a)) / 2; return t * t * (3 - 2 * t); };
export const rimAt = (a) => { const t = backOf(a); return { high: 5 + 7.2 * t, out: 11.2 + 1.3 * t }; };
/** Its outside, `t` of the way up to the rim at `a`: [height, how far out]. */
export const wallAt = (a, t) => { const { high, out } = rimAt(a); return [high * t, BOWL.foot + (out - BOWL.foot) * t ** 0.62]; };
/** The edge of tier `i` (0 the lowest, `tiers` the rim's inner edge) at `a`: [height, how far out]. */
export const tierAt = (a, i) => { const { high, out } = rimAt(a), t = i / BOWL.tiers; return [0.55 + (high - 0.55) * t ** 1.3, BOWL.floor + (out - 0.75 - BOWL.floor) * t]; };
/** Its roof at `a`: null off the high side, else [height at the rim, how far in it reaches, how much its inner edge rises]. */
export const roofAt = (a) => { const off = Math.abs(Math.atan2(Math.cos(a), Math.sin(a))) / BOWL.roof.half; return off >= 1 ? null : { up: rimAt(a).high + 0.7 + 0.9 * Math.cos((off * Math.PI) / 2), wide: 0.5 + BOWL.roof.wide * Math.cos((off * Math.PI) / 2), rise: 0.7 }; };
/** The gates in its foot: dark, shut, one to each avenue. */
export const GATES = round(4);

const bowl = (() => {
  const out = [];
  for (const y of [0.15, 1.25]) { const r = wallAt(-Math.PI / 2, y / 5)[1]; for (const a of round(Math.ceil((TAU * r) / 1.25), y)) out.push(ball(onRing(a, r - 0.5, y), 1)); }
  for (const [y, r] of BOWL.plinth) for (const a of round(Math.ceil((TAU * r) / 1.5), y)) out.push(ball(onRing(a, r - 0.95, y - 0.85), 1.12));
  for (const r of [1.2, 3.3, 5.2]) for (const a of round(Math.ceil((TAU * r) / 1.9), r)) out.push(ball(onRing(a, r, -0.95), 1.4)); // its floor
  // Its outer face, then its tiers, ring by ring.
  for (const a of round(62)) { const { high } = rimAt(a), n = Math.round(high / 1.15); for (let i = 1; i <= n; i++) { const [y, r] = wallAt(a, i / n); if (y > 1.9) out.push(ball(onRing(a, r - 0.42, y - 0.5), 0.91)); } }
  for (let i = 0; i < BOWL.tiers; i++) { const [, r] = tierAt(0, i + 0.5); for (const a of round(Math.ceil((TAU * r) / 1.25), i * 0.3)) for (const t of rimAt(a).high > 9 ? [0.25, 0.75] : [0.5]) { const [y, q] = tierAt(a, i + t); out.push(ball(onRing(a, q + 0.25, y - 0.62), 0.92)); } }
  for (const a of round(80)) { const roof = roofAt(a); if (!roof) continue; const { out: o } = rimAt(a), n = Math.max(1, Math.round(roof.wide / 0.8)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; out.push(ball(onRing(a, o + 0.35 - roof.wide * t, roof.up + roof.rise * t), 0.64)); } }
  for (const a of round(BOWL.fins, TAU / BOWL.fins / 2)) { const roof = roofAt(a), { high, out: o } = rimAt(a); out.push(rod(onRing(a, o + 0.1, high - 0.3), onRing(a, o + 0.25, (roof ? roof.up : high) + 0.35), 0.34)); }
  for (const a of round(6)) out.push(ball(onRing(a, 0.95, -0.35), 0.9));
  for (const a of GATES) out.push(box([Math.cos(a) * 8.75, 1.15, Math.sin(a) * 8.75], [0.95, 1.25, 1.8], { turn: about.y(-a) }));
  return out;
})();

// ---------- the split tower ----------

/**
 * The split tower: two blades back to back on one foot, the cut between them; `turn` how far they twist to the top. Each is
 * `rows` [height, half its width along the cut, how deep it is, how far its cut face stands off the middle].
 */
export const SPLIT = {
  turn: 0.3, top: 27.6,
  blades: [
    { side: 1, top: 27, rows: [[-2, 4.5, 3.4, 0], [4.6, 4.35, 3.3, 0], [5.2, 4.3, 3.0, 0.8], [9, 4.1, 2.6, 1.6], [15, 3.6, 2.2, 2.2], [21, 2.9, 1.8, 2.4], [25, 2.0, 1.35, 2.2], [27, 0.7, 0.5, 1.9]] },
    { side: -1, top: 22, rows: [[-2, 4.5, 3.4, 0], [4.6, 4.35, 3.3, 0], [5.2, 4.3, 3.0, 0.8], [9, 4.0, 2.55, 1.6], [14, 3.3, 2.05, 2.15], [18.5, 2.5, 1.6, 2.3], [21, 1.5, 1.05, 2.15], [22, 0.6, 0.45, 1.95]] },
  ],
  bridges: [[8.6, 0.9], [13.4, -0.6], [18.0, 0.3]], // how high, and how far along the cut
  podium: [[-2, 5.6], [1.1, 5.6], [1.1, 5.1], [2.2, 5.1]],
};
/** Turned about its middle as far as it is at height `y`: [x, y, z]. */
export const twist = ([x, y, z]) => { const a = SPLIT.turn * Math.max(0, y / SPLIT.top), c = Math.cos(a), s = Math.sin(a); return [c * x + s * z, y, c * z - s * x]; };
/** Half round a blade from the middle of its back to the middle of its cut: [share of its half width, share of its depth]. */
export const BLADE = [[0, 1], [0.34, 0.95], [0.64, 0.79], [0.87, 0.5], [1, 0.14], [0.97, 0], [0, 0]];
/** How deep a blade is `u` of the way out along its width, a share of its depth. */
const depthAt = (u) => { const i = Math.max(1, BLADE.findIndex(([x]) => x >= u)), [a, b] = [BLADE[i - 1], BLADE[i]]; return a[1] + ((b[1] - a[1]) * (u - a[0])) / (b[0] - a[0]); };

const split = (() => {
  const out = [];
  for (const { side, rows, top } of SPLIT.blades) {
    for (let y = -1; y < top;) {
      const [w, d, off] = between(rows, y), n = Math.max(1, Math.round((2 * w) / 1.9)), step = Math.min(1.5, 0.45 + d * 0.4);
      for (let i = 0; i < n; i++) { const u = n > 1 ? -1 + (2 * (i + 0.5)) / n : 0, deep = d * depthAt(Math.abs(u)), r = Math.max(0.6, Math.min(1.9, deep / 2 + 0.39)); out.push(ball(twist([u * w, y, side * (off + deep / 2)]), r)); if (deep > 3) out.push(ball(twist([u * w, y, side * (off + deep - 1.2)]), 1.4)); }
      y += step;
    }
  }
  for (const [y, u] of SPLIT.bridges) out.push(rod(twist([u, y, -2.3]), twist([u, y, 2.3]), 0.62));
  for (const [y, q] of [[-1.1, 4.8], [0.2, 4.8], [1.5, 4.35]]) for (const a of round(24)) out.push(ball(onRing(a, q, y), 1.15));
  out.push(rod(twist([0.2, 26, 2.3]), twist([0.2, 28.2, 2.3]), 0.12));
  return out;
})();

export const CITY = { arcology, bowl, split };
const lay = layer(CITY);

// ---------- the landmarks ----------

/** The lowest and the highest of the ground in `rings` round a landmark's middle, in the world's units. */
function groundUnder(floor, rings) {
  const hs = [floor(0, 0), ...rings.flatMap((r) => round(16).map((a) => floor(Math.cos(a) * r, Math.sin(a) * r)))];
  return [Math.min(...hs), Math.max(...hs)];
}

export const CITY_RELICS = {
  /** The arcology, square to the streets in one block. */
  arcology(r, { P, floor, leg, face }) {
    const [low, high] = groundUnder(floor, [30, 57]), y = high + 1;
    if (y - low > 20 - SINK) return null;
    const pieces = [{ shape: 'arcology', at: P(0, y, 0), turn: face(euler(0)) }];
    return { pieces, legs: round(4).map((a) => leg(Math.cos(a) * 48, Math.sin(a) * 48)), lay: () => lay(pieces), about: 58 };
  },
  /** A great open bowl over four blocks, low in front and high behind, a roof over its high side. */
  bowl(r, { P, floor, leg, face }) {
    const [low, high] = groundUnder(floor, [25, 52, 80, 105]), y = high + 2;
    if (y - low > BOWL.deep * UNIT - SINK) return null; // its plinth would end in the air
    const pieces = [{ shape: 'bowl', at: P(0, y, 0), turn: face(euler(0)) }];
    return { pieces, legs: round(8).map((a) => leg(Math.cos(a) * 95, Math.sin(a) * 95)), lay: () => lay(pieces), about: 135 };
  },
  /** A tower split from its top to its foot, bridged across. */
  split(r, { P, floor, leg, face }) {
    const [low, high] = groundUnder(floor, [30, 56]), y = high + 1;
    if (y - low > 20 - SINK) return null;
    const pieces = [{ shape: 'split', at: P(0, y, 0), turn: face(about.y(r.pick([0, Math.PI / 2]) + 0.4)) }];
    return { pieces, legs: round(4).map((a) => leg(Math.cos(a) * 48, Math.sin(a) * 48)), lay: () => lay(pieces), about: 58 };
  },
};
