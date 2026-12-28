// The second chapter's living hull and its repair drone (src/gen/shipkit/livinghull.js, repairdrone.js) for the studio.
//
//   node scripts/studio/draw.mjs docs/mockups/living-hull/design.js <out folder>
import { dronePalette, hullPalette } from '../../../src/gen/palettes.js';
import { HULL_REACH } from '../../../src/gen/hullplan.js';
import { drawHullSeams, drawLivingHull } from '../../../src/gen/shipkit/livinghull.js';
import { drawDrone } from '../../../src/gen/shipkit/repairdrone.js';

export const MODELS = [
  { name: 'living hull', palette: hullPalette(), radius: HULL_REACH, flame: 1, draw(k) { drawLivingHull(k); drawHullSeams(k); }, poses: { 'Half closed': { act: 0.5 }, Whole: { act: 1 } }, travel: { act: [0, 1] } },
  { name: 'repair drone', palette: dronePalette(), radius: 2, flame: 1, draw: drawDrone, poses: { 'Braking, its arm folded': { brake: 1, act: 1 } }, travel: { act: [0, 1], brake: [0, 1] } },
];
