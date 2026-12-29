// The navies' six satellites as the game draws them: `npm run round -- docs/mockups/satellite/theirs-built.js <out>`.
import { DRAW_RIVAL_SAT } from '../../../src/gen/shipkit/theirsatellites.js';

const EYE = [-0.42, 0.32, -0.85], SIZES = ['Small', 'Middling', 'Great'], FAR = { ironstar: [200, 300, 480], lensstation: [200, 330, 560] };
export const MODELS = Object.keys(DRAW_RIVAL_SAT).map((id) => ({ name: id, show: { kind: 'cruiser', id } }));
export const ROUND = {
  place: 'space', sky: ['blue', 1], wide: 1600,
  rows: [['The Hegemony: an iron star', 'ironstar'], ['The Compact: a lens station', 'lensstation']].map(([title, design]) => ({
    title, height: 560, font: 32, shots: SIZES.map((label, i) => ({ label, model: `${design}${i + 1}`, eye: EYE.map((v) => v * FAR[design][i]), look: [0, 0, 0], fov: 40, state: {} })),
  })),
};
