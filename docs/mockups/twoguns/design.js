import { MODELS as KIT } from '../../../scripts/studio/kitmodels.js';
import { starwakePalette } from '../../../src/gen/palettes.js';
import { compactHalf, hegemonyHalf } from './halves.js';
import { compactHawk, hegemonyHawk } from './hawks.js';
import { compactRevolver, hegemonyRevolver } from './revolvers.js';

export const SIDES = ['compact', 'hegemony'];
const paint = { compact: { ...starwakePalette('compact') }, hegemony: { ...starwakePalette('hegemony'), body: 0x8b929d, accent: 0xdd8a2a, patch: 0x5f6773, dark: 0x2b3038, engine: 0xffd49a, glow: 0xffc873 } };
const PAIRS = { halves: { compact: compactHalf, hegemony: hegemonyHalf }, hawks: { compact: compactHawk, hegemony: hegemonyHawk }, revolvers: { compact: compactRevolver, hegemony: hegemonyRevolver } };
export const UNIT = 0.62;
const guns = Object.entries(PAIRS).flatMap(([id, draw]) => SIDES.map((side, i) => ({ name: `${id} ${side}`, origin: true, palette: paint[side], unit: UNIT, radius: 2, flame: 0.75, draw: (k) => draw[side](k, i ? 1 : -1), base: { act: 1 }, travel: { act: [0, 1], kick: [0, 1], charge: [0, 1] } })));
const stock = (name) => ({ ...KIT.find((m) => m.name === name), origin: true });
export const MODELS = [...guns, ...['starwake', 'gunship', 'wayfarer'].map(stock)];
