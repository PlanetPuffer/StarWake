// Small vector helpers for the generators, on plain [x, y, z] arrays (the
// generators stay free of Three.js so plans are plain, comparable data).

export const len = (p) => Math.hypot(p[0], p[1], p[2]);
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const scale = (v, k) => [v[0] * k, v[1] * k, v[2] * k];
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const toV = (p) => ({ x: p[0], y: p[1], z: p[2] });

export function normalize(v) {
  const l = len(v);
  return [v[0] / l, v[1] / l, v[2] / l];
}

export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** A direction drawn uniformly from the sphere. */
export function unitVector(r) {
  const z = r.range(-1, 1), a = r.range(0, Math.PI * 2), s = Math.sqrt(1 - z * z);
  return normalize([s * Math.cos(a), s * Math.sin(a), z]);
}

export function gaussian(r) {
  return Math.sqrt(-2 * Math.log(1 - r.next())) * Math.cos(2 * Math.PI * r.next());
}

/** Two unit vectors perpendicular to the unit vector `n` and to each other. */
export function basis(n) {
  const u = normalize(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
  return [u, cross(n, u)];
}

/** A chain's spheres reach this share of its local radius out: √(1 + 1/4), so the circles halfway between two are the chain's own. */
export const CHAIN_COVER = Math.sqrt(1.25);

/**
 * Where along a chain `length` long, `radius(t)` round at `t`, its spheres sit (each to reach CHAIN_COVER of its
 * radius out): each its local radius on from the last, the first and last half a radius in from the ends, so its
 * end faces are theirs too.
 */
export function chainSteps(length, radius) {
  const out = [];
  for (let t = radius(0) / 2; ; t += radius(t)) {
    const last = t + radius(t) / 2 >= length;
    out.push(last ? length - radius(length) / 2 : t);
    if (last) return out;
  }
}
