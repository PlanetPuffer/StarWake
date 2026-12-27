// The Gate's sixteen attacks, each by name, in its stage (docs/superpowers/specs/2026-12-27-starwake-boss-design.md).
//
//   npm run round -- docs/mockups/starwake-boss/attacks.js <out folder> [--stills | --film]
import { ATTACKS } from './attackscenes.js';
import { FX } from './fx.js';
import { GATE, HEART_BARE, LOOSE, LOOSE_HORN } from './gate.js';
import { cameraOf, setOf } from './scenes.js';

export const MODELS = [setOf(ATTACKS), FX, GATE, HEART_BARE, LOOSE, LOOSE_HORN];

const STAGES = ['Asleep', 'Awake', 'Unfolded', 'Broken', 'The heart'];
/** [stage, scene, name, line, seconds, the second its picture on the sheet is of]; the five that are the pictures of their stages run long. */
const LIST = [
  [1, 'wall', 'The wall', 'One slice of it stays open. Fly through', 6.6, 3.7],
  [1, 'pinwheel', 'The pinwheel', 'Six arms of fire. Turn with them', 4.7, 2.3],
  [1, 'lid', 'The lid', 'Fire falls from its rim. Out under it', 5, 2.1],
  [2, 'barrel', 'The barrel', 'Fire all round. Inside it is clear', 5.6, 4.2],
  [2, 'door', 'The door', 'Its face burns. Be through before it shuts', 6.6, 3.5],
  [2, 'oldwar', 'The old war', 'Its swallowed ships fight on. Keep between them', 4.8, 2.6],
  [2, 'slot', 'The slot', 'Flak above, flak below. Fly the slot', 4.8, 3],
  [3, 'cartwheel', 'The cartwheel', 'It rolls over you. Through, between two spokes', 7, 3.1],
  [3, 'twist', 'The rope', 'Six beams twist tight. Out between two', 4.8, 3.2],
  [3, 'scythes', 'The scythes', 'Its horns fly off, and come back', 5, 2.3],
  [4, 'letgo', 'Let go', 'A whole warship, at you. Climb over it', 6.8, 3.75],
  [4, 'millstones', 'The millstones', 'Two wheels, and you between. Out sideways', 4.8, 1.7],
  [4, 'geysers', 'The geysers', 'Plates glow, then burst. Weave between', 5, 2.6],
  [5, 'spring', 'Wreck to wreck', 'The next wreck lights. Off its line', 4.8, 2.5],
  [5, 'flower', 'The flower', 'Fire curls over you. Go in, not away', 4.8, 3.2],
  [5, 'whole', 'Whole again', 'Its dead ring comes home. Get out', 7.6, 5.6],
];
/** The game's own explosions in a scene: [second, place, size]. */
const BLASTS = {
  letgo: [[1.12, [420, -330, -2200], 150]],
  millstones: Array.from({ length: 8 }, (_, i) => [3.06 + 0.05 * i, [560 * Math.cos(i * 2.4), 560 * Math.sin(i * 2.4), 0], 110]),
  spring: [[2.05, [420, -160, 1050], 160], [2.12, [250, 60, 1000], 110], [4.0, [-900, 100, -1450], 160], [4.08, [-700, -60, -1400], 110]],
  whole: [...Array.from({ length: 6 }, (_, i) => [3.6 + 0.04 * i, [410 * Math.cos(i * 1.05), 410 * Math.sin(i * 1.05), -450], 80]), ...Array.from({ length: 14 }, (_, i) => [4.92 + 0.07 * i, [(260 + 60 * i) * Math.cos(i * 2.4), (260 + 60 * i) * Math.sin(i * 2.4), -480], 170])],
};
const FOV = 60;
const picture = ([stage, scene, name, line, , at]) => ({ label: name, model: 'set', state: { scene, at }, fov: FOV, ...Object.fromEntries(Object.entries(cameraOf(ATTACKS[scene])).map(([k, f]) => [k, f(at)])) });
/** Two pictures to a row, `n` attacks of a stage. */
const rows = STAGES.flatMap((title, i) => { const own = LIST.filter(([s]) => s === i + 1); return own.flatMap((_, j) => (j % 2 ? [] : [{ ...(j === 0 && { title: `Stage ${i + 1}. ${title}` }), height: own.length - j === 1 ? 560 : 392, font: 36, shots: own.slice(j, j + 2).map(picture) }])); });

export const ROUND = {
  place: 'space', sky: ['blue', 2.1], rows,
  scenes: LIST.map(([stage, scene, name, line, seconds]) => ({ words: [name, `Stage ${stage}. ${line}`], model: 'set', seconds, fov: FOV, ...cameraOf(ATTACKS[scene]), keys: [[0, { scene }]], blasts: BLASTS[scene] })),
};
