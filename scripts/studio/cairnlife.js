// What moves over Cairn and what stands on its brink, for the model check: node tests/tools/modelcheck.mjs --from scripts/studio/cairnlife.js
import { COATS, ammunition, cart, cutter, fireCart, freight, freighter, gear, hand, hauler, liftCar, pad, parts, party, plane, shuttle, skiff, tug } from '../../src/render/base/craft.js';
import { lift, spout } from '../../src/render/base/cliff.js';

const TWO_SIDED = { kind: 'inside-out', part: 'the hull', why: "the base's skin is drawn and lit from both sides" };
const sunk = (why) => ({ kind: 'loose', part: 'the hull', why }), WHY = { hand: 'arms, legs and hat run into the body', party: 'three people, arms, legs and hats run into the bodies', gear: 'things set down apart on a pad', freight: 'two boxes on one bed', lift: "struts and mast heads end inside what they hold; the masts and the stage at their foot stand clear of the bridge", spout: 'the pool lies on the table under it' };
const models = [
  ...[0, 1, 2].map((k) => ({ name: `skiff ${k}`, soup: skiff(k) })), { name: 'freighter', soup: freighter }, { name: 'freight', soup: freight }, { name: 'ammunition', soup: ammunition }, { name: 'parts', soup: parts }, { name: 'plate', soup: pad(12.5) }, { name: 'hauler', soup: hauler }, { name: 'cutter', soup: cutter }, ...[0, 1, 2].map((k) => ({ name: `shuttle ${k}`, soup: shuttle(k) })),
  ...[0, 1, 2].map((k) => ({ name: `cart ${k}`, soup: cart(k) })), { name: 'fire cart', soup: fireCart }, { name: 'plane', soup: plane }, { name: 'tug', soup: tug },
  { name: 'hand', soup: hand(COATS[0]) }, { name: 'party', soup: party }, { name: 'gear', soup: gear }, { name: 'lift car', soup: liftCar }, { name: 'lift', soup: lift }, { name: 'spout', soup: spout },
];
export const MODELS = models.map((m) => ({ ...m, allow: [...(/skiff|freighter|hauler|cutter|shuttle|plane|parts|^lift$/.test(m.name) ? [TWO_SIDED] : []), ...(WHY[m.name] ? [sunk(WHY[m.name])] : [])] }));
