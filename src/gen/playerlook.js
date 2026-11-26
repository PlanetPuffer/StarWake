// The player's ship as it looks: one plan and one livery from the ship's seed, with what it is armed with. The sim
// flies it and the dock shows it, so the two can never disagree.
import { createRng } from '../core/rng.js';
import { planShip } from './shipplan.js';
import { wornPalette } from './palettes.js';

/**
 * `ship` as shipStats gives it (its `id`, `seed` and `side` are read: the livery is its side's) carrying `loadout`
 * (armed): `{ plan, palette }`.
 */
export function playerLook(ship, loadout) {
  const rng = createRng(ship.seed).fork('ship'); // the same ship in every sector: the plan's draws, then the livery's
  const plan = planShip(rng, ship.id, null, loadout);
  return { plan, palette: wornPalette(rng, ship.side) };
}
