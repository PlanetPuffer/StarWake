// The base at four points of its life, and where to look at it from: for the debug key, the screenshots and the frame's cost,
// until what you own says how it stands. See render/base.js for what a state is.
import { FREE_START } from '../base.js';
import { LEVEL, LOTS } from '../../gen/baseplan.js';

const ORDER = ['gunnery', 'radar', 'homes', 'power', 'hangar', 'workshop', 'beacon', 'medical', 'builders'];
const lots = (levels) => Object.fromEntries(LOTS.flatMap(({ id }, i) => (levels[ORDER[i]] ? [[id, { id: ORDER[i], level: levels[ORDER[i]] }]] : [])));
const walls = (levels) => Object.fromEntries(levels.flatMap((level, i) => (level ? [[i + 1, { level }]] : [])));
const zone = (letter, ids) => Object.fromEntries(ids.flatMap((id, i) => (id ? [[`${letter}${i + 1}`, { id, level: 1 }]] : [])));
const spots = (inside, wall, outside, strip) => ({ ...zone('i', inside), ...zone('w', wall), ...zone('o', outside), ...zone('s', strip) });
const every = (level) => lots(Object.fromEntries(ORDER.map((id) => [id, level])));

const FULL = {
  lots: every(3), walls: walls([3, 3, 3, 3, 3, 3, 3, 3]), tower: {}, pads: 4,
  spots: spots(['generator', 'flakbattery', 'mortar', 'battery', 'smokegun', 'mortar', 'repairrig', 'battery'], ['beamtower', 'flak', 'pointdef', 'beamtower', 'flak', 'pointdef', 'flak', 'beamtower'], ['popup', 'rocketcarrier', 'mortar', 'popup', 'rocketcarrier', 'repairrig'], ['flak', 'pointdef', 'flak', 'popup']),
};
const hurt = (list, how) => Object.fromEntries(Object.entries(list).map(([key, thing]) => [key, { ...thing, ...(how[key] ?? {}) }]));
const lotOf = (id) => LOTS[ORDER.indexOf(id)].id, broken = { broken: true };

export const BASE_STATES = Object.freeze({
  start: FREE_START,
  middle: {
    lots: lots({ homes: 2, power: 1, hangar: 1, workshop: 2, radar: 1, builders: 1 }), walls: walls([2, 1, 1, 0, 0, 0, 0, 1]), tower: {}, pads: 3,
    spots: spots([null, 'battery', 'mortar', null, 'repairrig'], ['flak', 'pointdef', null, null, null, null, null, 'flak'], ['popup', null, null, null, null, 'rocketcarrier'], ['flak', null, 'flak', null]),
  },
  full: { ...FULL, shields: true },
  broken: {
    ...FULL, pads: 2, dark: 0.72, tower: { hurt: true }, walls: hurt(FULL.walls, { 2: broken, 8: broken }), spots: hurt(FULL.spots, { s3: broken, o1: broken, i2: broken }),
    lots: hurt(FULL.lots, { [lotOf('workshop')]: broken, [lotOf('homes')]: { broken: true, mending: true }, [lotOf('beacon')]: broken }),
  },
  yard1: { ...FULL, lots: every(1), spots: {} },
  yard3: { ...FULL, spots: {} },
});

/** Views of it, as base.js's own is; none is its own. */
export const BASE_VIEWS = Object.freeze({
  wide: { eye: [436, 366, 606], look: [2, 230, 46], fov: 37 },
  wall: { eye: [330, LEVEL + 70, 190], look: [40, LEVEL + 30, 0], fov: 62 },
  ...Object.fromEntries(LOTS.map(({ x, z, yaw }, i) => [ORDER[i], { eye: [x + Math.sin(yaw + 0.3) * 78, LEVEL + 45, z + Math.cos(yaw + 0.3) * 78], look: [x, LEVEL + 17, z], fov: 48 }])),
});
