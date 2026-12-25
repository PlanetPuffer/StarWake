// The studio's proof, and the shortest design there is: the Arsenal's sheet drawn over (docs/mockups/arsenal-ghost), and
// two films. A new design needs only as much:  node scripts/studio/draw.mjs docs/mockups/studio-proof/design.js <out dir>
import { ARSENAL } from '../../../src/gen/warships/arsenal.js';
import { MODELS as SHIPPED } from '../../../scripts/studio/kitmodels.js';

export const MODELS = [{
  name: 'arsenal', title: 'The Arsenal', warship: ARSENAL,
  poses: { 'Bays open': { open: 1 }, 'Fittings shot off': { gone: true } },
  // What the check finds that is meant, as declared for the game's own.
  allow: SHIPPED.find((m) => m.warship === ARSENAL).allow,
}];

export const FILMS = [
  { name: 'arsenal from your seat', model: 'arsenal', seconds: 6, from: 'seat', away: 450, yaw: () => 2.3, state: (t) => ({ open: Math.min(1, Math.max(0, t - 1) / 2) }), captions: [[0, 'It comes on'], [1, 'Its bays open'], [4, 'Loaded']] },
  { name: 'arsenal from outside', model: 'arsenal', seconds: 4, from: (t) => [Math.cos(t * 0.5), 0.35, Math.sin(t * 0.5)], captions: [[0, 'All the way round']] },
];
