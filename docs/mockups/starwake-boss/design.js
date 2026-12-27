// The story's last boss, the Gate, second round (docs/superpowers/specs/2026-12-27-starwake-boss-design.md): one ring fused
// out of both navies' warships and the Bloom, two versions (C1, C2), and C2 through its five stages.
//
//   npm run round -- docs/mockups/starwake-boss/design.js <out folder> [--stills | --film]
import { MODELS as BUILT } from '../starwake-built/design.js';
import { BEFORE } from './before.js';
import { FX } from './fx.js';
import { C1, C2, HEART_BARE, LOOSE, SMALL } from './gate.js';
import { SCENES, SET, camera } from './scenes.js';

export const MODELS = [SET, FX, C1, C2, HEART_BARE, SMALL, LOOSE.compact, BEFORE, BUILT.find((m) => m.name === 'starwake no side')];

const film = (title, line, scene, seconds, fov = 58) => ({ words: [title, line], model: 'set', seconds, fov, ...camera(scene), keys: [[0, { scene }]] });
const shot = (label, scene, eye, look, fov, at = 1) => ({ label, model: 'set', state: { scene, at }, eye, look, fov });
/** A picture out of the film. */
const from = (label, scene, at, fov = 58) => { const { eye, look } = SCENES[scene](at, [], {}); return shot(label, scene, eye, look, fov, at); };
const S = ['1. Asleep', '2. Awake', '3. Unfolded', '4. Broken', '5. The heart'], SIDE = [-900, 350, 1450];

export const ROUND = {
  place: 'space', sky: ['blue', 2.5],
  rows: [
    { title: 'C, fused: one ring that has swallowed the warships', height: 330, shots: [shot('Last round', 'first', SIDE, [0, 0, 0], 47), shot('C1: half metal, half Bloom', 'half', SIDE, [0, 0, 0], 45), shot('C2: nearly all Bloom (my pick)', 'nearly', SIDE, [0, 0, 0], 45)] },
    { title: 'C2, awake, from two sides', height: 560, shots: [shot('A warship in each shell, its guns come up through the plates', 'whole', [-740, 380, 1430], [0, 0, 0], 50), shot('From behind: its engines and its door, open', 'back', [-620, 400, 1430], [0, 0, 0], 50)] },
    { title: 'Its five stages', height: 300, shots: [['stage1', 1], ['stage2', 1.12], ['stage3', 1.35], ['stage4', 1.6], ['stage5', 0.9]].map(([scene, far], i) => shot(S[i], scene, [-560 * far, 260 * far, 1900 * far], [0, 0, 0], 40)) },
    { title: 'From your seat', height: 420, shots: [from('Awake: both navies\' guns, still firing', 'wakes', 3.3), from('It rolls through on its edge, its horns for spokes', 'cartwheel', 2.1)] },
    { title: 'Six of its sixteen attacks', height: 300, shots: [from('Six grown guns, one closing ring', 'sleeps', 2.95), from('It comes over you, and the door shuts', 'doorShuts', 1.5), from('Shells out of small gates', 'road', 2.7)] },
    { height: 300, shots: [from('Horns and bows fire down their length', 'unfolds', 3.6), from('An arc comes at you as a ship', 'letGo', 2.4), from('Its petals fly out and come home', 'petals', 1.9)] },
  ],
  scenes: [
    film(S[0], 'One shut ring. Six guns wake in its rim', 'sleeps', 4.8),
    film(S[0], 'Its engines swing out: a sheet of fire round the rim', 'pinwheel', 4.4),
    film(S[1], 'Its plates open: the warships it swallowed still have their guns', 'wakes', 5),
    film(S[1], 'Small gates grow round you, and its shells come out of them', 'road', 4.8),
    film(S[1], 'It comes over you. Be through before the door shuts', 'doorShuts', 4),
    film(S[2], 'Its horns and bows swing out, and each fires down its own length', 'unfolds', 4.8),
    film(S[2], 'On its edge, it rolls through where you are', 'cartwheel', 4.8),
    film(S[3], 'Two wheels, one in the other, turning against each other', 'breaks', 5),
    film(S[3], 'One arc lets go and comes at you as a ship', 'letGo', 4.8),
    film(S[4], 'The ring drifts dead. The heart grows its own armour, and lunges', 'bare', 4.6),
    film(S[4], 'Its petals fly out in a star, and come home', 'petals', 4.4),
    film('Then the Starwake itself', 'The small ship at the heart tears free, and fights you', 'duelFree', 4.2),
  ],
};
