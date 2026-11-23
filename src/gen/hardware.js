// Your ship's hardware: the parts each equipped item puts on its slot's hardpoint, in the ship's design units (the
// plan scales them with the hull). The hull is planned first and never measured with these, so nothing you equip
// changes its size or its hit area. No rng: the same loadout always builds the same parts.
import { cannon, part } from './parts.js';

/** A primary's guns at one gun hardpoint: pushes their parts, returns the muzzle (mirrored hardpoints: the +x side). */
const PRIMARIES = {
  // Today's ringed barrels, unchanged.
  pulse: (parts, { at, len, r, rings }) => cannon(parts, at, len, r, { rings }),
  // Three short barrels round the axis, out of a broad shroud, with a flared muzzle ring.
  scatter(parts, { at: [x, y, z], len, r }) {
    const o = { mirror: x > 0, material: 'dark' };
    parts.push(part('hw-gun', 'cylinder', [r * 2.6, r * 2.6, len * 0.4], [x, y, z + len * 0.3], o));
    const barrel = len * 0.55, bz = z - len * 0.1, off = r * 1.05;
    for (let k = 0; k < 3; k++) {
      const a = Math.PI / 2 + (k * 2 * Math.PI) / 3;
      parts.push(part('hw-gun', 'cylinder', [r * 0.8, r * 0.8, barrel], [x + off * Math.cos(a), y + off * Math.sin(a), bz], o));
    }
    const front = bz - barrel / 2;
    parts.push(part('hw-gun', 'ring', [r * 3.6, r * 3.6, r * 0.6], [x, y, front + r * 0.3], o));
    return [x, y, front - len * 0.02];
  },
  // One long thin barrel set forward of the shroud, between two glowing rails. It reaches no further from the
  // ship's centre than the pulse barrel does: a gun at the Wayfarer's wingtip sets the ship's size.
  rail(parts, { at: [x, y, z], len, r }) {
    const o = { mirror: x > 0, material: 'dark' };
    parts.push(part('hw-gun', 'cylinder', [r * 2.2, r * 2.2, len * 0.4], [x, y, z + len * 0.3], o));
    const barrel = len * 0.9, bz = z - len * 0.1;
    parts.push(part('hw-gun', 'cylinder', [r * 0.85, r * 0.85, barrel], [x, y, bz], o));
    for (const side of [1, -1]) {
      parts.push(part('hw-gun', 'box', [r * 0.45, r * 0.45, barrel * 0.85], [x, y + side * r * 0.95, bz - barrel * 0.04], { ...o, material: 'glow' }));
    }
    return [x, y, bz - barrel / 2 - len * 0.02];
  },
};

/**
 * The parts `loadout` (an armed loadout, or null for the stock guns alone) puts on `hardpoints`, and the guns'
 * muzzle points in the plan's order (each mirrored hardpoint gives its +x muzzle, then its mirror).
 */
export function hardwareParts(hardpoints, loadout) {
  const parts = [];
  const primary = PRIMARIES[loadout?.primary?.id] ?? PRIMARIES.pulse;
  const guns = hardpoints.guns.flatMap((g) => {
    const [x, y, z] = primary(parts, g);
    return [[x, y, z], [-x, y, z]];
  });
  return { parts, guns };
}
