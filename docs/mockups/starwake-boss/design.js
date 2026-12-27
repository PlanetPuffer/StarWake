// The story's last boss, a design round (docs/superpowers/specs/2026-12-27-starwake-boss-design.md): three great wrecks to
// choose from, and the Starwake itself after any of them.
//
//   npm run round -- docs/mockups/starwake-boss/design.js <out folder> [--stills | --film]
import { DREADNOUGHTS } from '../../../src/gen/warships/dreadnought.js';
import { MODELS as BUILT } from '../starwake-built/design.js';
import { PAINTS, ship } from './blocks.js';
import { FX } from './fx.js';
import { SCENES, SET, camera } from './scenes.js';
import { CITADEL, GATE, WING } from './wrecks.js';

/** A ship of a wreck, loose. */
const loose = (name, side) => ({ name: `loose ${name}`, origin: true, unit: 10, radius: 30, pieces: { all: { draw: (k) => ship(k, name, [0, 0, 0], [], 1), paints: PAINTS[side] } }, pose() {} });
export const MODELS = [
  SET, FX, WING, CITADEL, GATE, loose('vigil', 'compact'), loose('talon', 'compact'), loose('bombard', 'hegemony'), loose('dreadnought', 'hegemony'), loose('bastion', 'hegemony'),
  { name: 'dreadnought', warship: DREADNOUGHTS[3] }, BUILT.find((m) => m.name === 'starwake no side'),
];

const A = 'A. The Arrowhead', B = 'B. The Citadel', C = 'C. The Gate', D = 'Then the Starwake itself';
const film = (title, line, scene, seconds, fov = 58) => ({ words: [title, line], model: 'set', seconds, fov, ...camera(scene), keys: [[0, { scene }]] });
const shot = (label, scene, eye, look, fov, at = 1) => ({ label, model: 'set', state: { scene, at }, eye, look, fov });
/** A picture out of the film. */
const from = (label, scene, at, fov = 58) => { const { eye, look } = SCENES[scene](at, [], {}); return shot(label, scene, eye, look, fov, at); };

export const ROUND = {
  place: 'space', sky: ['blue', 2.5],
  rows: [
    { title: 'A. The Arrowhead: six warships, every bow to the front', height: 430, shots: [shot('Always flying', 'wingStill', [-620, 1050, 1000], [10, -20, 30], 45), shot('From above: a navy to each side', 'wingAbove', [0, 0, 1700], [0, -20, 0], 45)] },
    { title: 'B. The Citadel: a fortress that comes on end over end', height: 430, shots: [shot('Ships stood round one keep', 'keepStill', [-960, 300, 1420], [0, -10, 0], 47), shot('Its crown open', 'keepWide', [-560, 420, 1700], [0, -10, 0], 45)] },
    { title: 'C. The Gate: a ring of warships with a door in it', height: 430, shots: [shot('Its door open: you can fly through', 'gateStill', [-920, 350, 1440], [0, 0, 0], 47), shot('Its door shutting on the heart', 'gateShut', [540, 230, 1600], [0, 0, 0], 47)] },
    { title: 'All at one scale', height: 400, shots: [shot('A, B and C; on the right the Dreadnought, and you, in the white circle', 'beside', [90, 0, 6400], [90, -10, 0], 25)] },
    { title: 'From your seat', height: 300, shots: [from('A: it comes over you', 'wingPass', 2.75), from('B: its bows come down', 'keepTopple', 4.1), from('C: shells out of small gates', 'gateRoad', 2.2)] },
    { title: 'Then the small ship at its heart fights you: the Starwake', height: 280, shots: [from('It tears free', 'duelFree', 1.9), from('One on one, at its full strength', 'duelStill', 1, 50), from('It stops', 'duelEnd', 3.6)] },
  ],
  scenes: [
    film(A, 'It never stops: it flies at you as a fighter does', 'wingPass', 4.8),
    film(A, 'Whole ships leave its blade and come at you', 'wingShips', 4.6),
    film(A, 'It swings open to its heart, then claps shut', 'wingSplit', 4),
    film(B, 'It comes on end over end: its bows come down on you', 'keepTopple', 4.6),
    film(B, 'Its crown opens, and each bow fires at one of you', 'keepOpen', 4.2),
    film(B, 'It takes in a wreck, and the wound closes', 'keepTakes', 4.2),
    film(C, 'It rolls, and each ship fires as it reaches the top', 'gateGuns', 4.6),
    film(C, 'It goes over you, and its door shuts behind you', 'gateDoor', 4),
    film(C, 'Small gates open round you: its shells come out of them', 'gateRoad', 4.6),
    film(D, 'The wreck breaks open, and the small ship tears free', 'duelFree', 4.2),
    film(D, 'It has all the ship you are about to win has', 'duelWake', 4.6, 62),
    film(D, '"You can come in now." It stops', 'duelEnd', 4.4, 50),
  ],
};
