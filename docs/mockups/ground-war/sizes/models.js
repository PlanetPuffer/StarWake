// The vehicles of the ground war as the battle has them (section 7d of docs/superpowers/specs/2026-12-26-ground-war-design.md), both navies', each kind near by, before and behind, packed and out, all of one sheet at one scale:
//
//   npm run round -- docs/mockups/ground-war/sizes/models.js <out folder>
import { VEHICLE_PAINTS } from '../../../../src/gen/palettes.js';
import { ATTACKERS, onField } from '../../../../src/gen/shipkit/vehicles.js';

const KINDS = [['flaktank', 'Flak tank'], ['tank', 'Tank'], ['rack', 'Rocket rack'], ['siegegun', 'Siege gun'], ['shield', 'Shield vehicle'], ['greatrockets', 'Great rockets'], ['arcgun', 'Arc gun']];
const NAVIES = [['hegemony', 'Hegemony'], ['compact', 'Compact']];
export const MODELS = NAVIES.flatMap(([side]) => KINDS.map(([kind]) => { const name = `${side} ${onField(side, kind)}`; return { name, draw: ATTACKERS[name].draw, ground: 0, palette: VEHICLE_PAINTS[side], look: name }; }));
const row = (side, title, kinds, out, eye) => ({ title, height: 440, shots: kinds.map(([kind, label]) => ({ label, model: `${side} ${onField(side, kind)}`, state: { act: out, charge: out }, eye, look: [0, 4, 0], fov: 32 })) });
export const ROUND = {
  place: 'desert', wide: 2000,
  rows: NAVIES.flatMap(([side, navy]) => [[KINDS.slice(0, 4), 'the smaller'], [KINDS.slice(4), 'the heavy ones']].flatMap(([kinds, which]) => [
    row(side, `${navy}: ${which}, driving`, kinds, 0, [34, 30, -46]), row(side, `${navy}: ${which}, as they fire`, kinds, 1, [-30, 34, 50]),
  ])),
};
