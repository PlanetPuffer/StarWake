// What the ships the raiders fly share, drawn with the ships' kit (see raiders.js): bands, mines, girders, engines, turrets.
import { light } from './guns.js';

export const accentBand = (k, h, z, w, s = 9) => k.plate(h, [z, z + w], [-s, s], { rise: 0.014, paint: 'accent' });

/** A ball of radius `r` at `at`. */
export function ball(k, [x, y, z], r, paint = 'dark', { seg = 10, both = x > 0 } = {}) {
  const n = k.fine ? 5 : 3, rows = Array.from({ length: n + 1 }, (_, i) => { const a = (Math.PI * i) / n; return [z - Math.cos(a) * r, Math.max(0.0005, Math.sin(a) * r), Math.max(0.0005, Math.sin(a) * r), paint]; });
  k.drum([x, y], rows, { seg, both });
}
/** A mine: a dark ball belted in the side's colour, a lamp at its pole. */
export function mine(k, [x, y, z], r, { both = x > 0 } = {}) {
  ball(k, [x, y, z], r, 'dark', { both });
  k.drum([x, y], [[z - r * 0.16, r * 0.98, r * 0.98, 'accent'], [z - r * 0.16, r * 1.08, r * 1.08, 'accent'], [z + r * 0.16, r * 1.08, r * 1.08, 'accent'], [z + r * 0.16, r * 0.98, r * 0.98]], { seg: 10, both });
  k.detail(() => k.box([r * 0.4, r * 0.4, r * 0.2], [x, y, z + r], { paint: 'lamp', both, cut: 0 }));
}
/** A hoop round [x, y] from z0 to z1. */
export const hoop = (k, [x, y], z0, z1, r0, r1, paint, o = {}) => k.drum([x, y], [[z0, r0, r0, paint], [z0, r1, r1, paint], [z1, r1, r1, paint], [z1, r0, r0, paint], [z0, r0, r0]], { seg: 18, both: x > 0, ...o });
/** A girder of three long bars and its braces, from z0 to z1 round [x, y]. */
export function truss(k, [x, y], z0, z1, r, { bars = 3, t = r * 0.16, n = 3, both = false, paint = 'metal' } = {}) {
  const at = (i, z) => { const a = (2 * Math.PI * i) / bars + Math.PI / bars; return [x + Math.sin(a) * r, y + Math.cos(a) * r, z]; };
  for (let i = 0; i < bars; i++) {
    k.rod(at(i, z0), at(i, z1), t, { seg: 5, paint, both });
    k.detail(() => { for (let j = 0; j < n; j++) k.rod(at(i, z0 + ((z1 - z0) * j) / n), at(i + 1, z0 + ((z1 - z0) * (j + 1)) / n), t * 0.6, { seg: 4, paint, both }); });
  }
}
/** A girder across, between two points: two bars and the zigzag between them. */
export function spar(k, a, b, w, t, { n = 4, both = false, paint = 'metal' } = {}) {
  const at = (f, s) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f + s * w];
  for (const s of [-1, 1]) k.rod(at(0, s), at(1, s), t, { seg: 5, paint, both });
  k.detail(() => { for (let j = 0; j < n; j++) k.rod(at(j / n, j % 2 ? 1 : -1), at((j + 1) / n, j % 2 ? -1 : 1), t * 0.7, { seg: 4, paint, both }); });
}
export const RINGS = 3; // the most rings of a bounty a rogue wears (sim/sides.js ROGUE_RINGS)
/** The rings of a bounty round a rogue's hull `h`, the first at `z`, `gap` apart: each a part of its own, so a ship shows as many as its bounty has (render/raiderlook.js); far off, where they run together, one. */
export function bounty(k, h, z, gap, { w = 0.09, rise = 0.03 } = {}) {
  for (let i = 0; i < (k.fine ? RINGS : 1); i++) k.move([0, 0, z + i * gap], () => ({}), () => k.plate(h, [z + i * gap, z + i * gap + w], [-9, 9], { rise, paint: 'mark' }), { far: true, name: `bounty${i + 1}` });
}
/** A rogue's engine block: two hazard bars across hull `h`, and its bounty's rings from `z`, `gap` apart. */
export function wanted(k, h, bars, z, gap) {
  for (const [at, w] of bars) accentBand(k, h, at, w);
  bounty(k, h, z, gap);
}
/** An engine: its bell at `at`, and the dark block that seats it, from `from` (inside the hull) to its collar. */
export function engine(k, [x, y, z], w, h, from, o = {}) {
  const l = Math.min(w, h) * (o.long ?? 1.1), square = o.ring === 'square', key = (zz, f) => [zz, w * f, h * f, h * f, x, y];
  k.hull([key(from, 0.95), key(z - l * 1.15, 0.98)], { section: square ? 'block' : 'round', paint: 'dark', both: o.both ?? x > 0 });
  k.bell([x, y, z], w, h, { seg: 14, ...o });
}

/**
 * A turret of twin barrels on a deck (`out` 1) or under a belly (-1): `n` which of the ship's turrets, `u` its size, its
 * muzzles 1.02 u ahead of its axis and 0.2 u either side of it.
 */
export function turret(k, side, [x, y, z], n, { out = 1, u = 1, name = `turret${n}`, paint = 'body' } = {}) {
  const base = y - out * 0.42 * u, lip = base + out * 0.2 * u;
  // Its seat: the deck itself swells up round it to the lip of the well it turns in, so it stands in the hull and not on it.
  const seat = (f, w, z1) => [z + z1 * u, w * u, out > 0 ? f * u : 0.5 * u, out > 0 ? 0.5 * u : f * u, x, base];
  if (side === 'compact') k.hull([seat(0.02, 0.2, -1.7), seat(0.17, 0.8, -0.85), seat(0.2, 1.02, 0), seat(0.17, 0.8, 0.95), seat(0.02, 0.16, 2.1)], { section: 'round', smooth: true, steps: 2, both: false, paint });
  else if (side === 'hegemony') k.hull([seat(0.02, 0.8, -1.35), seat(0.2, 0.95, -1.0), seat(0.2, 1.0, 0.95), seat(0.02, 0.85, 1.4)], { section: 'block', both: false, paint });
  else { k.box([2.0 * u, 0.62 * u, 2.0 * u], [x, base - out * 0.11 * u, z + 0.05 * u], { both: false, paint: 'dark', cut: 0.2 * u }); k.box([0.5 * u, 0.5 * u, 1.3 * u], [x + 0.95 * u, base - out * 0.12 * u, z + 0.2 * u], { both: false, paint: 'patch', cut: 0.08 * u }); }
  k.drum([x, 0], [[-0.02 * u, 0.86 * u, 0.86 * u, 'dark'], [0.03 * u, 0.84 * u, 0.84 * u, 'soot'], [0.03 * u, 0.001, 0.001, 'soot']], { seg: k.fine ? 14 : 8, both: false, stand: [out > 0 ? lip : lip - 0.03 * u, z] });
  light(k, side, [x, y, z], n, { out, u, name, paint });
}
