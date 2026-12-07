// The player's ship as it looks: one plan and one livery from the ship's seed, with what it is armed with. The sim
// flies it and the dock shows it, so the two can never disagree. A side's Colonel (see sim/ranks.js) flies in the
// side's dress paint with a personal marking: a look, nothing more. Flying for the Bloom, it wears the fusion look
// over its own hull (the creature expansion, §5; see fusion.js overgrow), from a draw of its own.
import { createRng } from '../core/rng.js';
import { halfAt, planShip } from './shipplan.js';
import { part } from './parts.js';
import { wornPalette } from './palettes.js';
import { overgrow } from './fusion.js';

/**
 * A personal marking on `plan`'s hull, drawn by `rng` (the ship seed's own fork, so no other draw shifts): one or two
 * bands round the hull in the marking paint, each a little way either side of its middle and of its own width, so
 * every pilot's reads as theirs (a Colonel's, and each squadron mate's: see world.js addWingman). The plan is changed;
 * its size is not (the bands sit on the hull).
 */
export function markHull(plan, rng) {
  const hull = plan.parts.find((p) => p.kind === 'hull');
  const [, y, z] = hull.pos, L = hull.size[2];
  const bands = rng.int(1, 2), at = z + L * rng.range(-0.08, 0.08), gap = L * rng.range(0.05, 0.08), width = rng.range(0.12, 0.22);
  for (let k = 0; k < bands; k++) {
    const bz = at + k * gap, [hw, hh] = halfAt(hull, bz), t = Math.min(hw, hh) * width;
    plan.parts.push(part('stripe', 'ring', [2 * hw + t, 2 * hh + t, t], [0, y, bz], { material: 'mark' }));
  }
}

/**
 * `ship` as shipStats gives it (its `id`, `seed`, `side` and rank `perks` are read: the livery is its side's)
 * carrying `loadout` (armed): `{ plan, palette }`.
 */
export function playerLook(ship, loadout) {
  const rng = createRng(ship.seed).fork('ship'); // the same ship in every sector: the plan's draws, then the livery's
  const built = planShip(rng, ship.id, null, loadout);
  const { dress } = ship.perks;
  if (dress) markHull(built, createRng(ship.seed).fork('marking'));
  const plan = ship.side === 'bloom' ? overgrow(built, createRng(ship.seed).fork('overgrowth')) : built;
  return { plan, palette: wornPalette(rng, ship.side, false, dress) };
}
