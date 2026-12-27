// The old guard's ship: the design round (docs/superpowers/specs/2026-12-27-old-guard-design.md).
//   npm run round -- docs/mockups/old-guard/old-guard.js <out folder> [--stills | --film]
import { tenderPalette } from '../../../src/gen/palettes.js';
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { LOOKS } from './guard.js';

// The beacons' own paint, their tender's, gone yellow and mended with whatever plate there was: no navy's. In the hull's hold what grew on him is the Bloom's plum with its cold
// light; come in, it has gone quiet: a pale scar with his lamp's light in it.
const { rim, ...ROAD } = { ...tenderPalette(), body: 0xc6bb9f, accent: 0x9c6f2c, mark: 0x8b7358 };
const HELD = { skin: 0x74499a, fibre: 0x46b8a4, body: 0xb0a68d }, IN = { skin: 0x7f6f86, fibre: 0xffc980 };
/** Each drawing's size in the game, so that the three are of one weight, about your own ship's. */
const SIZE = { mantle: 1, shieldwall: 1, mended: 1.12 };
/** His shield's axle runs on into its root. */
const AXLE = [{ kind: 'cuts', part: 'moving part 4 (hinge -1.1, 0, 0.35)', into: 'the hull', why: 'the shield turns on an axle that runs into its root' }];
const guard = (id, grown) => ({ name: `${id} ${grown ? 'held' : 'in'}`, palette: { ...ROAD, patch: 0x747a84 }, paints: { ...(grown ? HELD : IN), ...(id === 'mended' && { ...(grown && { skin: 0x986cc0 }), body: 0xe0d4b8, patch: 0xa4aab4, metal: 0x8f96a0 }) }, radius: 3.4, flame: 1.35, unit: SIZE[id], allow: id === 'mended' ? AXLE : [], draw: (k) => LOOKS[id](k, grown) });
const IDS = ['mantle', 'shieldwall', 'mended'];
const FLYABLE = ['wayfarer', 'interceptor', 'ironclad', 'gunship', 'nightjar', 'mattock', 'tendership', 'shepherd', 'grafter', 'switchblade', 'starwake'];
const theirs = FLYABLE.map((name) => ALL.find((m) => m.name === name));
export const MODELS = [...IDS.flatMap((id) => [guard(id, true), guard(id, false)]), ...theirs];

const FLY = { speed: 0.5, burn: 12 }, POST = { ...FLY, act: 1 };
const NAMES = { mantle: 'A. The Mantle', shieldwall: 'B. The Shieldwall', mended: 'C. The Mended' };
const big = (label, model, state, eye, look = [0, 0, 0]) => ({ label, model, state, eye, look, fov: model.startsWith('mended') ? 30 : 23.5 });
/** Where each is seen from, and what is in the middle: flying, and holding the post. */
const view = { mantle: [[-10, 4.6, -11], [-0.2, 0.05, -0.2]], shieldwall: [[-7.6, 4.2, -13], [0, -0.1, -0.2]], mended: [[-9.5, 9.5, -11], [-0.7, 0, -0.2]] };
const post = { mantle: [[-7, 3.6, -13.4], [-0.2, 0.05, -0.2]], shieldwall: [[-7, 3.6, -13.4], [0, -0.1, -0.2]], mended: [[-6, 4.4, -15], [0, 0, -0.6]] };
/** `names` stood in a row at one scale, [name, how far on from the last]. */
const line = (label, names, wide) => {
  let x = 0; const at = names.map(([, gap]) => (x += gap)), mid = (at[0] + at.at(-1)) / 2;
  return { label, things: names.map(([model], i) => ({ model, at: [at[i] - mid, 0, 0], yaw: 0.35 })), state: { ...FLY, burn: 6 }, eye: [0, 26, 34], look: [0, 0, 1.2], fov: wide };
};
// From the seat: your own ship before you, him flying ahead of it on your left, as he comes to help.
const seat = (id) => ({ label: `${NAMES[id]}, beside you`, things: [{ model: 'wayfarer', at: [0, 0, 0] }, { model: `${id} in`, at: [-7.4, 1.5, -6.5], yaw: 0.08 }], state: FLY, eye: [0, 3.2, 11], look: [-2.6, 0.7, -8], fov: 48 });
export const ROUND = {
  place: 'space', sky: ['blue', 1],
  rows: [
    ...IDS.map((id) => ({ title: NAMES[id], height: 460, shots: [
      big('Half grown over, as you duel him', `${id} held`, FLY, ...view[id]),
      big('Come in, as he helps you', `${id} in`, FLY, ...view[id]),
      big('Holding the post', `${id} in`, POST, ...post[id]),
    ] })),
    { title: 'From your seat', height: 330, shots: IDS.map(seat) },
    { title: 'Beside every ship you can fly, at one scale', height: 230, shots: [line('A, B, C, then the Wayfarer and the Interceptor', [['mantle in', 0], ['shieldwall in', 6], ['mended in', 6.5], ['wayfarer', 7.5], ['interceptor', 6.5]], 29)] },
    { height: 230, shots: [line('Ironclad, Gunship, Nightjar, Mattock, Tender', [['ironclad', 0], ['gunship', 7.5], ['nightjar', 7], ['mattock', 6.5], ['tendership', 6.5]], 29)] },
    { height: 300, shots: [line('Shepherd, Grafter, Switchblade, Starwake', [['shepherd', 0], ['grafter', 6], ['switchblade', 6.5], ['starwake', 10.5]], 29)] },
  ],
  scenes: [
    { words: ['The old guard', 'three looks for his ship'], things: [['mantle in', 8], ['shieldwall in', 0], ['mended in', -8.5]].map(([model, x]) => ({ model, at: [x, 0, 0], yaw: 0.15 })), seconds: 5, eye: [[-13, 6, -19], [-4, 7, -22]], look: [0, 0, 0], fov: 38, keys: [[0, FLY], [2.2, FLY], [3, POST], [5, POST]] },
    ...IDS.flatMap((id) => [
      { words: [NAMES[id], 'half grown over, as you duel him'], model: `${id} held`, seconds: 3.6, eye: [[-9, 5, -12], [-12.5, 6, -4]], look: view[id][1], fov: 28, keys: [[0, FLY], [3.6, FLY]] },
      { words: [NAMES[id], 'come in: cleaned up, the scars left'], model: `${id} in`, seconds: 3.6, eye: [[-12.5, 6, -4], [-8, 5.5, 11]], look: view[id][1], fov: 28, keys: [[0, FLY], [3.6, FLY]] },
      { words: ['Hold the post', 'his shield comes round, his lamp stands up, and his gun goes on firing'], model: `${id} in`, seconds: 4.6, eye: [[-6, 4.4, -14], [-3, 4, -15]], look: view[id][1], fov: 28, keys: [[0, FLY], [0.7, FLY], [1.3, POST], ...[1.9, 2.6, 3.3].flatMap((at) => [[at, POST], [at + 0.05, { ...POST, kick: 1 }], [at + 0.35, POST]]), [4, POST], [4.6, FLY]] },
      { words: ['From your seat', 'he flies beside you'], things: [{ model: 'wayfarer', at: [0, 0, 0], state: { act: 0, kick: 0 } }, { model: `${id} in`, at: [-7.4, 1.5, -6.5], yaw: 0.08 }], seconds: 2.6, eye: [[1.4, 3.4, 12.4], [0, 3.2, 11]], look: [-2.6, 0.7, -8], fov: 48, keys: [[0, { ...FLY, boost: 0.6, burn: 26 }], [2.6, FLY]] },
    ]),
  ],
};
