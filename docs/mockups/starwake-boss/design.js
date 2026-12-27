// The story's last boss, the Gate (docs/superpowers/specs/2026-12-27-starwake-boss-design.md): one ring of the
// Bloom's armour that has swallowed three warships, through its five stages. Its attacks are in attacks.js.
//
//   npm run round -- docs/mockups/starwake-boss/design.js <out folder> [--stills | --film]
import { MODELS as BUILT } from '../starwake-built/design.js';
import { FX } from './fx.js';
import { GATE, HEART_BARE } from './gate.js';
import { SCENES, STAGES, cameraOf, setOf } from './scenes.js';

export const MODELS = [setOf(SCENES), FX, GATE, HEART_BARE, BUILT.find((m) => m.name === 'starwake no side')];

const film = (title, line, scene, seconds, fov = 58) => ({ words: [title, line], model: 'set', seconds, fov, ...cameraOf(SCENES[scene]), keys: [[0, { scene }]] });
const shot = (label, scene, eye, look, fov, at = 1) => ({ label, model: 'set', state: { scene, at }, eye, look, fov });
/** A picture out of the film. */
const from = (label, scene, at, fov = 58) => { const { eye, look } = SCENES[scene](at, [], {}); return shot(label, scene, eye, look, fov, at); };
const S = ['1. Asleep', '2. Awake', '3. Unfolded', '4. Broken', '5. The heart'], FAR = [1.12, 1.24, 1.42, 1.85, 0.84], off = (i) => [380 * FAR[i], 400 * FAR[i], 1800 * FAR[i]];
const LAST = new URL('./last.jpg', import.meta.url), black = (i) => { const { heart, ...state } = STAGES[i]; return { label: '', outline: true, things: [{ model: heart ? 'the heart' : 'Gate', at: [0, 0, 0], yaw: Math.PI, state }], eye: off(i), look: [0, 0, 0], fov: 44 }; };

export const ROUND = {
  place: 'space', sky: ['blue', 2.5],
  rows: [
    { title: 'The Gate: last round, and now', height: 300, shots: [{ label: 'Last round', picture: LAST }, shot('Now', 'whole', [-740, 380, 1430], [0, 0, 0], 60, 1.2)] },
    { title: 'Three great warships sunk in it, awake', height: 640, shots: [shot('A Hegemony ship above, a Compact ship below', 'whole', [540, 480, 1580], [-20, -10, 0], 56, 1.9), shot('The Compact ship: bow, guns and bridge', 'whole', [1180, 510, 1030], [40, 10, 0], 57, 0.7)] },
    { title: 'Its five stages, and their outlines', height: 290, shots: S.map((label, i) => shot(label, 'stage', off(i), [0, 0, 0], 44, i + 1)) },
    { height: 180, shots: S.map((_, i) => black(i)) },
    { title: 'From behind, and from your seat', height: 440, shots: [shot('Three great drives, ribs, the horns\' roots', 'back', [480, 320, 1450], [0, 0, 0], 52, 0.35), from('Awake: the swallowed ships still fire', 'wakes', 3.3)] },
  ],
  scenes: [
    film(S[1], 'Its plates open: the warships it swallowed still have their guns', 'wakes', 5),
    film(S[2], 'Its horns and bows swing out, and each fires down its own length', 'unfolds', 4.8),
    film(S[3], 'Two wheels, one in the other, turning against each other', 'breaks', 5),
    film(S[4], 'The ring drifts dead. The heart grows its own armour, and lunges', 'bare', 4.6),
    film('Then the Starwake itself', 'The small ship at the heart tears free, and fights you', 'duelFree', 4.2),
  ],
};
