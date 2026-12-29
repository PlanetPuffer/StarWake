// The base at points of its life, one as it fights, and where to look at it from: for the debug keys, the screenshots and the frame's cost,
// until what you own says how it stands. See render/base.js for what a state is.
import { FREE_START } from '../base.js';
import { LEVEL, LOTS, OUTPOSTS } from '../../gen/baseplan.js';
import { portAt } from '../../gen/baseport.js';
import { GARAGE, garageAt } from '../../gen/garageplan.js';
import { CITY, createOrbit } from './orbit.js';

const ORDER = ['gunnery', 'radar', 'homes', 'power', 'hangar', 'workshop', 'beacon', 'medical', 'builders'];
const lots = (levels) => Object.fromEntries(LOTS.flatMap(({ id }, i) => (levels[ORDER[i]] ? [[id, { id: ORDER[i], level: levels[ORDER[i]] }]] : [])));
const walls = (levels) => Object.fromEntries(levels.flatMap((level, i) => (level ? [[i + 1, { level }]] : [])));
const zone = (letter, ids) => Object.fromEntries(ids.flatMap((id, i) => (id ? [[`${letter}${i + 1}`, { id, level: 1 }]] : [])));
const spots = (inside, wall, outside, strip) => ({ ...zone('i', inside), ...zone('w', wall), ...zone('o', outside), ...zone('s', strip) });

/** `n` of the base's own ships, every kind and level among them, those at `broken` burnt. */
const fleet = (n, ...broken) => Array.from({ length: n }, (_, i) => ({ ship: KINDS[i % KINDS.length], level: 1 + (i * 2) % 3, look: i, i, berth: i, ...(broken.includes(i) && { broken: true }) }));
const KINDS = ['interceptor', 'gunship', 'wayfarer', 'mattock', 'nightjar', 'shepherd', 'tendership', 'ironclad', 'switchblade'];
const FULL = {
  ships: fleet(16),
  lots: lots(Object.fromEntries(ORDER.map((id) => [id, 3]))), walls: walls([3, 3, 3, 3, 3, 3, 3, 3]), tower: { level: 3 },
  spots: spots(['generator', 'flakbattery', 'mortar', 'battery', 'smokegun', 'mortar', 'repairrig', 'battery'], ['beamtower', 'flak', 'pointdef', 'beamtower', 'flak', 'pointdef', 'flak', 'beamtower'], ['popup', 'rocketcarrier', 'mortar', 'popup', 'rocketcarrier', 'repairrig'], ['flak', 'pointdef', 'flak', 'popup']),
};
const hurt = (list, how) => Object.fromEntries(Object.entries(list).map(([key, thing]) => [key, { ...thing, ...(how[key] ?? {}) }]));
const lotOf = (id) => LOTS[ORDER.indexOf(id)].id, broken = { broken: true };

/** The four outposts at `level`, some of them as `how` has it. */
const posts = (how = {}, level = 1) => hurt(Object.fromEntries(OUTPOSTS.map(({ id }) => [id, { level }])), how);
const worksAt = (level) => hurt(FULL.lots, Object.fromEntries(['builders', 'gunnery', 'beacon'].map((id) => [lotOf(id), { level }])));

/** `full` with the Garage at `level`, its bay at `bay`, and `of` in it: [kind, make, share of its hull left (0: a wreck)] each, all ready but the wrecks. */
const garage = (level, bay, of = [], lot = {}) => ({ ...FULL, lots: { ...FULL.lots, [GARAGE.id]: { id: 'garage', level, bay, ...lot } }, vehicles: of.map(([id, make, hull = 1]) => ({ id, make, level: 1 + (id.length % 3), ready: hull > 0, ...(hull <= 0 ? { broken: true } : hull < 1 && { hull }) })) });
const FULL_GARAGE = [['shield', 'compact'], ['tank', 'compact'], ['flaktank', 'compact'], ['rack', 'compact'], ['tank', 'compact']];

export const BASE_STATES = Object.freeze({
  start: FREE_START,
  middle: {
    lots: lots({ homes: 2, power: 1, hangar: 1, workshop: 2, radar: 1, builders: 1 }), walls: walls([2, 1, 1, 0, 0, 0, 0, 1]), tower: {}, ships: fleet(4),
    spots: spots([null, 'battery', 'mortar', null, 'repairrig'], ['flak', 'pointdef', null, null, null, null, null, 'flak'], ['popup', null, null, null, null, 'rocketcarrier'], ['flak', null, 'flak', null]),
  },
  full: { ...FULL, shields: true },
  broken: {
    ...FULL, ships: fleet(16, 1, 2, 5, 8, 9, 11, 13), tower: { hurt: true }, walls: hurt(FULL.walls, { 2: broken, 8: broken }), spots: hurt(FULL.spots, { s3: broken, o1: broken, i2: broken }),
    lots: hurt(FULL.lots, { [lotOf('workshop')]: broken, [lotOf('homes')]: { broken: true, mending: true }, [lotOf('beacon')]: broken }),
  },
  // In feast for an attack won: as you first come back to it, and two sectors on, with something still broken.
  feast: { ...FULL, port: { level: 4 }, feast: 3 },
  feastport: { ...FULL, shields: true, port: { level: 5 }, feast: 3 }, // `fullport` with it, for what it costs to draw
  feastlast: { ...FULL, port: { level: 4 }, feast: 1, lots: hurt(FULL.lots, { [lotOf('workshop')]: broken }), spots: hurt(FULL.spots, { o1: broken }) },
  yard3: { ...FULL, spots: {} },
  // Its yard, school and Beacon at level I with the tower bare, and all four at II (III is `full`); and what the yard mends next.
  works1: { ...FULL, lots: worksAt(1), tower: {} }, works2: { ...FULL, lots: worksAt(2), tower: { level: 2 } },
  mending: {
    ...FULL, ships: fleet(8, 2).map((s, i) => (i === 2 ? { ...s, mending: true } : s)), walls: hurt(FULL.walls, { 2: broken, 8: { ...broken, mending: true } }), spots: hurt(FULL.spots, { o1: broken, i2: { ...broken, mending: true } }),
    lots: hurt(FULL.lots, { [lotOf('workshop')]: { ...broken, mending: true }, [lotOf('beacon')]: broken }),
  },
  // The trade port on its cliff, at each of its levels, and with that broken.
  ...Object.fromEntries([1, 2, 3, 4, 5].flatMap((level) => [[`port${level}`, { ...FULL, port: { level } }], [`port${level}broken`, { ...FULL, port: { level, broken: true } }]])),
  fullport: { ...FULL, shields: true, port: { level: 5 } }, // `full` with it, for what it costs to draw
  // Its outposts on their hills: all four, and one of them hit, or being mended; and with all there is, for what it costs to draw.
  outposts: { ...FULL, port: { level: 3 }, posts: posts() }, outpostburnt: { ...FULL, port: { level: 3 }, posts: posts({ west: broken }) }, outpostmended: { ...FULL, port: { level: 3 }, posts: posts({ west: { broken: true, mending: true } }) },
  ...Object.fromEntries([2, 3, 4].flatMap((level) => [['', {}], ['burnt', { west: broken }]].map(([hit, how]) => [`outposts${level}${hit}`, { ...FULL, port: { level: 3 }, posts: posts(how, level) }]))),
  fullposts: { ...FULL, shields: true, port: { level: 5 }, posts: posts({}, 4) },
  // The Garage by its west gate: at each of its levels with what it holds, some of it hurt, hit itself, and being mended; and with all there is, for what it costs to draw.
  garage1: garage(1, 1, [['tank', 'compact'], ['flaktank', 'compact']]), garage2: garage(2, 2, [['greatrockets', 'hegemony'], ['tank', 'hegemony'], ['rack', 'hegemony']]), garage3: garage(3, 3, FULL_GARAGE),
  garageempty: garage(3, 1), garagehurt: garage(3, 2, [...FULL_GARAGE.slice(0, 3), ['rack', 'compact', 0.2], ['siegegun', 'compact', 0]]), garageheavy: garage(3, 3, [['arcgun', 'hegemony'], ['greatrockets', 'hegemony'], ['shield', 'hegemony']]),
  garagebroken: garage(3, 3, FULL_GARAGE, broken), garagemended: garage(3, 3, FULL_GARAGE, { ...broken, mending: true }),
  fullgarage: { ...garage(3, 3, FULL_GARAGE.concat([['siegegun', 'compact', 0.5]])), shields: true, port: { level: 5 }, posts: posts({}, 4) },
  // Its ships: none, eight on the pads, sixteen (`full`), and some of them broken.
  ships0: { ...FULL, ships: [] }, ships8: { ...FULL, ships: fleet(8) }, shipsburnt: { ...FULL, ships: fleet(16, 1, 4, 11) },
  // Attacked (sim/basefight.js), with what a pilot some ten runs in has bought: `fight`, its defences the fight's own to draw.
  fight: {
    store: [], ships: [],
    lots: lots({ homes: 2, power: 1, hangar: 1, workshop: 2, radar: 1, builders: 1 }), walls: walls([2, 2, 2, 2, 2, 2, 2, 2]), tower: {}, fight: true,
    spots: spots(['generator', 'smokegun', 'mortar', null, 'battery', 'repairrig', 'flakbattery'], ['flak', 'fieldgun', 'pointdef', 'fieldgun', 'beamtower', null, 'fieldgun', 'flak'], ['popup', null, 'rocketcarrier', null, 'fieldgun'], ['flak', 'flak', 'flak', null]),
  },
});

/** View city's camera as far off and as high as it goes: its dearest to draw. */
function cityFar() {
  const orbit = createOrbit({ eye: [0, 0, 0], look: [0, 0, 0], fov: CITY.fov }, { calm: true });
  orbit.zoom(Infinity);
  orbit.drag(0, Infinity);
  return orbit.view;
}

/** A view of the Garage, `eye` and `look` in its own frame over the plateau. */
const garageView = (eye, look, fov) => { const at = ([a, y, b]) => { const [x, z] = garageAt([a, b]); return [x, LEVEL + y, z]; }; return { eye: at(eye), look: at(look), fov }; };

/** Views of it, as base.js's own is; none is its own. */
export const BASE_VIEWS = Object.freeze({
  wide: { eye: [436, 366, 606], look: [2, 230, 46], fov: 37 },
  tower: { eye: [150, LEVEL + 165, 190], look: [0, LEVEL + 112, 0], fov: 50 },
  wall: { eye: [330, LEVEL + 70, 190], look: [40, LEVEL + 30, 0], fov: 62 },
  // …and as it is flown over (sim/takeoff.js): in the yard between the buildings and the wall, and from out over the drop.
  low: { eye: [190, LEVEL + 24, 70], look: [120, LEVEL + 34, -60], fov: 70 },
  drop: { eye: [560, 300, 430], look: [0, 250, 60], fov: 70 },
  pads: { eye: [38, LEVEL + 24, 372], look: [-40, LEVEL - 14, 310], fov: 48 }, // the ships that stand by the strip
  halls: { eye: [34, LEVEL + 9, 316], look: [-14, LEVEL - 4, 250], fov: 56 }, // …and those in the Hangar's halls
  port: { eye: portAt([-70, 26, 330]), look: portAt([0, -30, 20]), fov: 50 },
  sky: { eye: [-120, LEVEL + 26, 372], look: [110, LEVEL + 230, -300], fov: 62 }, // up past the tower from the strip, at the satellite
  garage: garageView([-30, 34, 92], [6, 9, 0], 46), garagegate: garageView([-104, 58, 60], [4, 10, 2], 42), garagestreet: garageView([4, 6, 52], [6, 12, 0], 64), garagelift: garageView([66, 14, 40], [36, 9, 2], 52), garageover: garageView([-150, 120, 46], [0, 6, 0], 50),
  cityfar: cityFar(),
  ...Object.fromEntries(LOTS.map(({ x, z, yaw }, i) => [ORDER[i], { eye: [x + Math.sin(yaw + 0.3) * 78, LEVEL + 45, z + Math.cos(yaw + 0.3) * 78], look: [x, LEVEL + 17, z], fov: 48 }])),
});
