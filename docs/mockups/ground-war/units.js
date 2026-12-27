// All the ground war's models: the first rounds' (design.js), the second round of units (compact.js) and the lifters (lifter.js).
import { MODELS as FIRST } from './design.js';
import { COMPACT } from './compact.js';
import { CRAWLERS } from './crawlers.js';
import { MODELS as LIFT } from './lifter.js';

/** One of the new shape burnt out: the same black as design.js's wrecks. */
const wreck = { ...COMPACT.find(({ name }) => name === 'pale cannon'), name: 'burnt pale', palette: FIRST.find(({ name }) => name.startsWith('burnt ')).palette, paints: { vein: 0x0a0908 } };
export const MODELS = [...FIRST, ...COMPACT, ...CRAWLERS, wreck, ...LIFT];
