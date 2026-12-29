// What moves over Cairn and what stands on its brink, for the model check: node tests/tools/modelcheck.mjs --from scripts/studio/cairnlife.js
import { COATS, ammunition, bulker, cart, cutter, fireCart, freight, freighter, gear, hand, hauler, liftCar, mender, pad, parts, party, plane, shuttle, siren, skiff, trader, tug, weld } from '../../src/render/base/craft.js';
import { lift, spout } from '../../src/render/base/cliff.js';
import { garage, garageLift } from '../../src/render/base/garage.js';
import { gateDoor } from '../../src/render/base/parts.js';
import { GARAGE_GATE } from '../../src/gen/garageplan.js';
import { cranes, port } from '../../src/render/base/port.js';

const TWO_SIDED = { kind: 'inside-out', part: 'the hull', why: "the base's skin is drawn and lit from both sides" };
const sunk = (why) => ({ kind: 'loose', part: 'the hull', why }), WHY = { 'garage lift': 'its ram and its struts end inside the underside of its deck', garage: 'its crane and its lamp by the pad stand on the ground by themselves', hand: 'arms, legs and hat run into the body', party: 'three people, arms, legs and hats run into the bodies', gear: 'things set down apart on a pad', 'port cranes': 'they stand apart, on the port', port: "the light in the lantern at a pier's head", trader: 'the glow in the mouth of each engine', freight: 'two boxes on one bed', lift: "struts and mast heads end inside what they hold; the masts and the stage at their foot stand clear of the bridge", spout: 'the pool lies on the table under it' };
const models = [
  ...[0, 1, 2].map((k) => ({ name: `skiff ${k}`, soup: skiff(k) })), { name: 'freighter', soup: freighter }, { name: 'freight', soup: freight }, { name: 'ammunition', soup: ammunition }, { name: 'parts', soup: parts }, { name: 'plate', soup: pad(12.5) }, { name: 'hauler', soup: hauler }, { name: 'cutter', soup: cutter }, ...[0, 1, 2].map((k) => ({ name: `shuttle ${k}`, soup: shuttle(k) })),
  ...[0, 1, 2].map((k) => ({ name: `cart ${k}`, soup: cart(k) })), { name: 'fire cart', soup: fireCart }, { name: 'plane', soup: plane }, { name: 'tug', soup: tug }, { name: 'siren', soup: siren }, { name: 'mender', soup: mender }, { name: 'weld', soup: weld },
  { name: 'hand', soup: hand(COATS[0]) }, { name: 'party', soup: party }, { name: 'gear', soup: gear }, { name: 'lift car', soup: liftCar }, { name: 'lift', soup: lift }, { name: 'spout', soup: spout },
  ...[0, 1, 2].map((k) => ({ name: `trader ${k}`, soup: trader(k) })), { name: 'bulker', soup: bulker },
  ...[1, 2, 3, 4, 5].flatMap((level) => [false, true].flatMap((broken) => [{ name: `port ${level}${broken ? ' broken' : ''}`, soup: (c) => port(c, { level, broken }) }, { name: `port ${level}${broken ? ' broken' : ''} cranes`, soup: (c) => cranes(c, { level, broken }) }])),
  ...[1, 2, 3].map((level) => ({ name: `garage ${level}`, soup: (c) => garage(c, level, level) })), { name: 'garage lift', soup: (c) => garageLift(c, 3) }, { name: 'garage gate leaf', soup: (c) => gateDoor(c, GARAGE_GATE.side, 1, 2) },
];
export const MODELS = models.map((m) => ({ ...m, allow: [...(/skiff|freighter|hauler|cutter|shuttle|mender|plane|parts|^lift$|trader|bulker|^port|^garage \d/.test(m.name) ? [TWO_SIDED] : []), ...[WHY[m.name.replace(/ (\d|broken)/g, '')] ?? WHY[m.name]].filter(Boolean).map(sunk)] }));
