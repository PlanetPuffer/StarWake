// The second chapter's living hull and its repair drone (src/gen/shipkit/livinghull.js) for the studio.
//
//   node scripts/studio/draw.mjs docs/mockups/living-hull/design.js <out folder>
import { hullPalette } from '../../../src/gen/palettes.js';
import { HULL_REACH } from '../../../src/gen/hullplan.js';
import { drawDrone, drawHullSeams, drawLivingHull } from '../../../src/gen/shipkit/livinghull.js';

export const MODELS = [
  { name: 'living hull', palette: hullPalette(), radius: HULL_REACH, flame: 1, draw(k) { drawLivingHull(k); drawHullSeams(k); }, poses: { 'Half closed': { act: 0.5 }, Whole: { act: 1 } }, travel: { act: [0, 1] } },
  { name: 'repair drone', palette: hullPalette(), radius: 2, flame: 1, draw: drawDrone },
];
