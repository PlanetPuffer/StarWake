// The kit every ship is built from: a part, a mirrored pair of points, how far a bolted-on part sinks in, and a gun.

/**
 * One part. `shape` is box, cone, cylinder, sphere, chamfer (a bevelled box), plate (a flat
 * `outline` of [x, z] points around the part's centre), ring (a torus around Z: `size` is its outer width,
 * height and tube thickness), disc (a face looking back along +Z) or rock (a lumpy boulder, its shape from
 * `seed`), tube (a round limb or vein along `path`, `girth` thick at its start and `tip` of that at its end: see
 * tube) or shell (a piece of an ellipsoid's skin, `cut` out of it). `taper` [x, y] narrows the part toward its nose end (-Z) to that share of its width and height. A part
 * that `turns` is drawn on the ship's turning head, about its upright axis (a radar's dish on its mast); one that is
 * `hinged` on its lid, which swings about the ship's sideways axis through the plan's `hinge` (a barbshell's valve); one
 * that `swells` on its sac, which the view scales about the plan's `sac` (an ovarch's egg sac); one with a `feed` (k) glows
 * with that light of its own (the veins an ovarch's gland k feeds); one with a `tendril` (k) sways about the plan's
 * `tendrils[k]`; one with a `pivot` (k)
 * turns with that gun mount of the plan's `pivots` (see sim/pivots.js) about its yaw, and, if it also `elevates`, its
 * pitch, sliding back with its kick as it fires (a mount's barrels). A cylinder or cone with `sides` has that many
 * flat faces round its axis (a crystal's facets) in place of a smooth round.
 */
export const part = (kind, shape, size, pos, { rot = [0, 0, 0], mirror = false, material = 'body', taper = null, outline = null, seed = null, turns = false, hinged = false, swells = false, pivot = null, elevates = false, sides = null, feed = null, tendril = null } = {}) => {
  const p = { kind, shape, size, pos, rot, mirror, material };
  if (taper) p.taper = taper;
  if (turns) p.turns = true;
  if (hinged) p.hinged = true;
  if (swells) p.swells = true;
  if (pivot !== null) p.pivot = pivot;
  if (elevates) p.elevates = true;
  if (outline) p.outline = outline;
  if (seed !== null) p.seed = seed;
  if (sides !== null) p.sides = sides;
  if (feed !== null) p.feed = feed;
  if (tendril !== null) p.tendril = tendril;
  return p;
};

/**
 * A tube through `points` (three or more bend it smoothly), `girth` across at the first and `tip` of that at the last:
 * a part placed at the middle of the box its points fill, its `path` given from there.
 */
export function tube(kind, points, girth, tip, opts = {}) {
  const low = [0, 1, 2].map((i) => Math.min(...points.map((p) => p[i]))), high = [0, 1, 2].map((i) => Math.max(...points.map((p) => p[i])));
  const pos = low.map((v, i) => (v + high[i]) / 2);
  return { ...part(kind, 'tube', high.map((v, i) => v - low[i] + girth), pos, opts), path: points.map((p) => p.map((v, i) => v - pos[i])), girth, tip };
}

/**
 * The piece of an ellipsoid `size` (centred at `pos`) within `cut`: [phi from, phi across, theta from, theta across],
 * theta from its rear pole (+Z) to its nose's, phi round its length (PI to 2 PI: its upper half).
 */
export const shell = (kind, size, pos, cut, opts = {}) => ({ ...part(kind, 'shell', size, pos, opts), cut });

/** A point and its mirror image across the ship, each with whatever `rest` it carries (an engine's nozzle width). */
export const pair = (x, y, z, ...rest) => [[x, y, z, ...rest], [-x, y, z, ...rest]];

export const SINK = 0.03; // how far a bolted-on part sits into the surface it is bolted to

/**
 * A gun: a shroud at the back, cooling rings, the barrel and a muzzle, on gun mount `pivot` (elevating with it) if
 * given. Returns the muzzle point.
 */
export function cannon(parts, [x, y, z], len, r, { mirror = x > 0, rings = 3, pivot = null } = {}) {
  const o = { mirror, material: 'dark', ...(pivot !== null && { pivot, elevates: true }) };
  parts.push(part('gun', 'cylinder', [r * 2.2, r * 2.2, len * 0.4], [x, y, z + len * 0.3], o));
  for (let k = 0; k < rings; k++) parts.push(part('gun', 'ring', [r * 2, r * 2, r * 0.45], [x, y, z + len * 0.02 - k * len * 0.12], o));
  parts.push(part('gun', 'cylinder', [r, r, len], [x, y, z], o));
  parts.push(part('gun', 'cylinder', [r * 1.45, r * 1.45, len * 0.08], [x, y, z - len * 0.48], o));
  return [x, y, z - len * 0.52];
}
