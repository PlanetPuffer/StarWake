// The city's landmarks drawn with the ship kit (docs/superpowers/specs/2026-12-24-planet-fights-design.md, section 4): a great open
// bowl and a split tower, lit in a few long lines and nobody in either. They stand on the city's own streets (ON_STREETS). Drawn
// in gen/shipkit/relicscity.js.
import { SINK, TAU, UNIT, about, ball, between, box, euler, layer, onRing, rod, round } from './relickit.js';

/** Where each stands on the streets: the bowl over a crossing, on the four blocks round it; the tower in the middle of a block, off its avenues. */
export const ON_STREETS = Object.freeze({ bowl: 'crossing', split: 'block' });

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

export const CITY = { bowl, split };
const lay = layer(CITY);

// ---------- the landmarks ----------

/** The lowest and the highest of the ground in `rings` round a landmark's middle, in the world's units. */
function groundUnder(floor, rings) {
  const hs = [floor(0, 0), ...rings.flatMap((r) => round(16).map((a) => floor(Math.cos(a) * r, Math.sin(a) * r)))];
  return [Math.min(...hs), Math.max(...hs)];
}

export const CITY_RELICS = {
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
