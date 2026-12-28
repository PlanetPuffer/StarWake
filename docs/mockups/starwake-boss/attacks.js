// The Gate's sixteen attacks, each by name, in its stage (docs/superpowers/specs/2026-12-27-starwake-boss-design.md).
//
//   npm run round -- docs/mockups/starwake-boss/attacks.js <out folder> [--stills | --film]
import { ATTACKS } from './attackscenes.js';
import { FX } from './fx.js';
import { GATE, HEART_BARE, LOOSE } from './gate.js';
import { filmOf, pictureOf, setOf } from './scenes.js';

export const MODELS = [setOf(ATTACKS), FX, GATE, HEART_BARE, LOOSE];

const STAGES = ['Asleep', 'Awake', 'Unfolded', 'Broken', 'The heart'];
/** [stage, scene, name, line, the seconds of it that are filmed, the second its picture on the sheet is of, or its pictures by name]; the five that are the pictures of their stages run long. */
const LIST = [
  [1, 'wall', 'The wall', 'One slice of it stays open. Fly through', [0.5, 5.5], 3.7],
  [1, 'pinwheel', 'The pinwheel', 'Six arms of fire. Turn with them', [0.4, 4.4], 2.3],
  [1, 'lid', 'The lid', 'Fire falls from its rim. Out under it', [0.5, 4.7], 2.1],
  [2, 'barrel', 'The barrel', 'Hollow: stay inside. Then its eye fills: get out', [0.5, 7.4], { 'The barrel, hollow': 2.9, 'The barrel, filled': 6 }],
  [2, 'door', 'The door', 'Its face burns. Be through before it shuts', [0.5, 5.9], 3.3],
  [2, 'oldwar', 'The old war', 'Its swallowed ships fight on. Keep between them', [0.4, 4.4], 2.6],
  [2, 'slot', 'The slot', 'Flak above, flak below. Fly the slot', [0.4, 4.6], 3],
  [3, 'cartwheel', 'The cartwheel', 'It rolls over you. Through, between two spokes', [0.4, 5.8], 3.1],
  [3, 'twist', 'The rope', 'Six beams twist tight. Out between two', [0.5, 4.6], 3.2],
  [3, 'cuts', 'The cuts', 'Its horns slash. The cuts burn on. Weave between', [0, 5.6], 2.65],
  [3, 'cutsAside', 'The cuts, from the side', 'Three horns, three cuts', [0.5, 4.9], 3.35],
  [4, 'letgo', 'Let go', 'A whole warship, at you. She does not come back', [0.5, 6.8], 3.75],
  [4, 'millstones', 'The millstones', 'Two wheels, and you between. Out sideways', [0.4, 4.6], 1.7],
  [4, 'geysers', 'The geysers', 'Plates glow, then burst. Weave between', [0.5, 4.6], 2.6],
  [5, 'spring', 'Wreck to wreck', 'The next wreck lights. Off its line', [0.4, 4.7], 2.5],
  [5, 'flower', 'The flower', 'Fire curls over you. Go in, not away', [0.5, 4.6], 3.2],
  [5, 'whole', 'Whole again', 'Its dead ring comes home. Get out', [0.4, 6.6], 5.5],
];
/** The game's own explosions in a scene: [second, place, size]. */
const BLASTS = {
  letgo: [[1.12, [420, -330, -2200], 40], [4.95, [40, -170, 440], 36], [5.5, [90, -210, 640], 40], [6.05, [70, -230, 820], 60]],
  millstones: Array.from({ length: 6 }, (_, i) => [3.06 + 0.06 * i, [560 * Math.cos(i * 2.4), 560 * Math.sin(i * 2.4), 0], 24]),
  spring: [[2.05, [420, -160, 1050], 34], [4.0, [-900, 100, -1450], 34]],
  whole: Array.from({ length: 6 }, (_, i) => [3.6 + 0.04 * i, [410 * Math.cos(i * 1.05), 410 * Math.sin(i * 1.05), -450], 14]),
};
const pictures = ([, scene, name, , , at]) => Object.entries(typeof at === 'number' ? { [name]: at } : at).map(([label, when]) => ({ label, ...pictureOf(ATTACKS, scene, when) }));
/** Two pictures to a row, `n` attacks of a stage. */
const rows = STAGES.flatMap((title, i) => { const own = LIST.filter(([s]) => s === i + 1).flatMap(pictures); return own.flatMap((_, j) => (j % 2 ? [] : [{ ...(j === 0 && { title: `Stage ${i + 1}. ${title}` }), height: own.length - j === 1 ? 560 : 392, font: 36, shots: own.slice(j, j + 2) }])); });

export const ROUND = {
  place: 'space', sky: ['blue', 2.1], rows,
  scenes: LIST.map(([stage, scene, name, line, [from, to]]) => filmOf(ATTACKS, scene, { from, seconds: to - from, words: [name, `Stage ${stage}. ${line}`], events: (BLASTS[scene] ?? []).map(([when, at, size]) => [when - from, { do: 'explosion', at, size }]) })),
};
