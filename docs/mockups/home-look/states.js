// The base as it stands at four points of its life: what is owned, on which spots, and what an attack has broken.
import { BUILT } from './places.js';

const none = { inside: [], outside: [], strip: [] };
const FULL = {
  lots: Object.fromEntries(BUILT.map((k) => [k, 3])), wall: [3, 3, 3, 3, 3, 3, 3, 3], wallGuns: ['beamtower', 'flak', 'pointdef', 'beamtower', 'flak', 'pointdef', 'flak', 'beamtower'],
  spots: { inside: ['generator', 'flakbattery', 'mortar', 'battery', 'smokegun', 'mortar', 'repairrig', 'battery'], outside: ['popup', 'rocketcarrier', 'mortar', 'popup', 'rocketcarrier', 'repairrig'], strip: ['flak', 'pointdef', 'flak', 'popup'] },
};
/** Every lot at one level and no defences, for the pictures of the buildings alone. */
const yard = (level) => ({ ...FULL, spots: none, wallGuns: [], lots: Object.fromEntries(BUILT.map((k) => [k, level])), pads: 4 });
/** `pads`: how many of the four pads by the strip have a ship on them; at the start they are empty, their ships still to buy. */
export const STATES = {
  yard1: yard(1), yard3: yard(3),
  start: { title: 'The start: free', lots: {}, pads: 0, wall: [0, 0, 0, 0, 0, 0, 0, 0], wallGuns: [], spots: { ...none, strip: ['flak', null, 'flak', null] } },
  middle: {
    title: 'A middle base', lots: { homes: 2, power: 1, hangar: 1, workshop: 2, radar: 1, builders: 1 }, pads: 3, wall: [2, 1, 1, 0, 0, 0, 0, 1], wallGuns: ['flak', 'pointdef', null, null, null, null, null, 'flak'],
    spots: { inside: [null, 'battery', 'mortar', null, 'repairrig'], outside: ['popup', null, null, null, null, 'rocketcarrier'], strip: ['flak', null, 'flak', null] },
  },
  full: { title: 'The full base, a shield dome up', ...FULL, pads: 4, dome: true },
  broken: { title: 'After an attack', ...FULL, pads: 2, broken: { lots: { workshop: true, homes: 'mending', beacon: true }, wall: [1, 7], spots: ['strip2', 'outside0', 'inside1'], tower: true, dark: 0.72 } },
};
