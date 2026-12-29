// Cairn's satellite as the game draws it, and this round's of the navies and the Bloom, as models in their paints.
import { DEFENCE_PAINTS } from '../../../src/gen/palettes.js';
import { SAT_PAINTS, SAT_UNIT, drawSatellite, satState } from '../../../src/gen/shipkit/satellites.js';
import { compact, hegemony } from './theirs.js';
import { bloom } from './bloom.js';
import { UNIT } from './parts.js';

/** Cairn's four levels, the game's own (src/gen/shipkit/satellites.js), whole and broken. */
export const YOURS = [1, 2, 3, 4].flatMap((level) => [false, true].map((broken) => ({ name: `yours${level}${broken ? 'broken' : ''}`, draw: (k) => drawSatellite(k, level, broken), unit: SAT_UNIT[level - 1], palette: SAT_PAINTS, paints: { glass: SAT_PAINTS.glass, heat: SAT_PAINTS.heat }, base: satState() })));
/** The navies' in their cruisers' paints, the Bloom's in its own. */
const PAINTS = {
  hegemony: { body: 0x646b74, accent: 0x9a7040, patch: 0x7a8088, dark: 0x2c3036, metal: 0x80868e, lamp: 0xffb45c, fire: 0xff7a24 },
  compact: { body: 0xe4decd, accent: 0x2b68b0, patch: 0xb4af9f, dark: 0x343a44, metal: 0x8b929b, lamp: 0x9fdcff, fire: 0x58b8ff },
  bloom: { body: 0xa09686, patch: 0x7c6668, dark: 0x291b28, metal: 0x8b816f, accent: 0x6d3b5c, flesh: 0xa4584a, vein: 0xd9786a, lamp: 0xb6f258, fire: 0x86e04a },
};
const theirs = (side, set, palette) => set.map((draw, i) => ({ name: `${side}${i + 1}`, draw, unit: UNIT, palette: { ...palette, ...(side === 'bloom' && { fill: 0.5, finish: 'flesh' }) }, paints: PAINTS[side] }));
export const THEIRS = [...theirs('hegemony', hegemony, DEFENCE_PAINTS.hegemony), ...theirs('compact', compact, DEFENCE_PAINTS.compact), ...theirs('bloom', bloom, DEFENCE_PAINTS.rogue)];
