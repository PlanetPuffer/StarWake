// Every still creature the Bloom has, as it is today, the furthest behind first: close by in the studio, and from the usual distance in the
// game (npm run shot -- still-creatures --gpu). npm run round -- docs/mockups/still-creatures/found.js <out>
import { TODAY } from './today.js';
export const MODELS = TODAY;
const game = (name, label) => ({ label, picture: `docs/mockups/still-creatures/today/${name}.jpg` });
const near = (model, label, eye, at, look = [0, 0, 0], place = 'alien') => ({ label, place, things: [{ model: `today ${model}`, at }], eye, look, fov: 38 });
const space = (model, label, eye) => near(model, label, eye, [0, 0, 0], [0, 0, 0], 'space');
const HOUSE = [-19, 17, -31];
export const ROUND = { place: 'space', sky: ['blue', 0.6], rows: [
  { title: '1. Mimic: wakes as the same stones with a lamp in them    2. Spore: a ball with pins', shots: [space('mimic', 'Mimic, awake', [-13, 7, -22]), game('mimic', 'In the game, 90 off'), space('spore', 'Spore', [-1.9, 1.2, -3.2]), game('spore', 'In the game, 30 off')] },
  { title: '3. Bone spire: cups on a stick, never moves    4. Acid sac: a painted fruit, only its light breathes', shots: [near('spire', 'Bone spire', [-26, 26, -50], [0, 0, 0], [0, 19, 0]), game('spire', 'In the game, 180 off'), near('pod', 'Acid sac', [-8, 7, -14], [0, 0, 0], [0, 3, 0]), game('pod', 'In the game, 85 off')] },
  { title: '5. Hive, broad and tall: plated drums with hull panels on them, more a building than a beast', shots: [near('hive', 'Broad', [-21, 20, -36], [0, 8, 0], [0, 8, 0]), game('broadhive', 'In the game, 210 off'), near('hive', 'Broad, its back', [21, 20, 36], [0, 8, 0], [0, 8, 0]), game('tallhive', 'Tall, in the game, 210 off')] },
  { title: '6. Rooted spitter: a gun on a stand, though it turns and gapes    7. Hatching sac: a lantern of flat plates', shots: [near('spitter', 'Spitter', [-9, 9, -17], [0, 4.9, 0], [0, 4.9, 0]), game('spitter', 'In the game, 110 off'), near('eggsac', 'Hatching sac', HOUSE, [0, 7.6, 0], [0, 7, 0]), game('eggsac', 'In the game, 200 off')] },
  { title: "8. Growths, 9. the Hive-ark's sacs: plain cones and lumps    10. Drifting jelly: good, already redrawn", shots: [{ label: 'Blister, frond and tendril', place: 'alien', things: [{ model: 'today spitter', at: [0, -80, 0] }], eye: [-6, 7, -22], look: [16, 0, 8], fov: 40 }, game('ark-sac', "A sac in the Hive-ark's side"), game('jelly-near', 'Jelly'), game('jelly', 'In the game, 60 off')] },
].map((r) => ({ ...r, height: 258 })) };
