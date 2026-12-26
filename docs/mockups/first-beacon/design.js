// The first chapter's two machines (src/gen/shipkit/beacon.js) for the studio: the beacon tender, and the gate beacon,
// dead and lit.
//
//   node scripts/studio/draw.mjs docs/mockups/first-beacon/design.js <out folder>
import { tenderPalette } from '../../../src/gen/palettes.js';
import { TENDER_REACH } from '../../../src/gen/beaconplan.js';
import { drawBeacon, drawBeaconLights, drawTender } from '../../../src/gen/shipkit/beacon.js';

const beaconPaint = (glow) => ({ ...tenderPalette(), rim: null, glow });
const beacon = (name, glow) => ({ name, palette: beaconPaint(glow), radius: 86, flame: 1, draw(k) { drawBeacon(k); drawBeaconLights(k); } });

export const MODELS = [
  { name: 'beacon tender', palette: tenderPalette(), radius: TENDER_REACH, flame: 1.7, draw: drawTender, poses: { 'Claws open': { act: 1 } }, travel: { act: [0, 1] } },
  beacon('gate beacon dead', 0x17140f),
  beacon('gate beacon lit', 0xffd9a0),
];
