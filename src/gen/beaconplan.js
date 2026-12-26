// The measures of the first chapter's two machines (the story design, "The great moment, in 1"), which the sim plans by
// (sim/beacon.js) and the kit draws to (shipkit/beacon.js): the gate beacon, and the tender that lights it.
import { part } from './parts.js';

/** How tall a beacon is, and how many rings of lights climb it. */
export const BEACON_TALL = 90, BEACON_RINGS = 9;
/** The middle of a docked tender is this far short of the beacon's axis, and this far under its middle. */
export const BERTH = Object.freeze({ short: 26, under: 14 });
/** The tender's reach: its radius in the world. */
export const TENDER_REACH = 17;

/** The tender to the sim: its collar, house, core, tanks and engines as plain solids, in the world's units; the kit draws it (shipkit/beacon.js). */
export function beaconTenderDesign() {
  const parts = [
    part('collar', 'chamfer', [6, 6, 7], [0, 0, -13]),
    part('hull', 'chamfer', [7.8, 6.4, 8.4], [0, 0, -6.4]), part('cab', 'chamfer', [4, 2.4, 4.4], [0, 3.7, -6.5]),
    part('core', 'chamfer', [10, 9.6, 10.4], [0, 0, 3]), part('tank', 'chamfer', [3.5, 3.5, 10], [6.85, -1.5, 2.4], { mirror: true, material: 'patch' }),
    part('engine', 'chamfer', [7.4, 6.2, 5.2], [0, 0, 10.2], { material: 'dark' }),
  ];
  return { design: 'beacon-tender', parts, engines: [[0, 0, 15.6, 2.1], [3.1, -1.1, 14.4, 1.1], [-3.1, -1.1, 14.4, 1.1]], guns: [], reach: TENDER_REACH };
}
