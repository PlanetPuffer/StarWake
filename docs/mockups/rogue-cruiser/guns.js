// The fourth round's two as the studio takes them (sheet-4.js): each at four heats, 0 cold to 3 white hot.
import { UNIT } from './parts.js';
import { HEATS, WORN } from './hot.js';
import { sheath } from './guns-sheath.js';
import { arm } from './guns-arm.js';

/** The sheath's fins are its red skin until they heat. */
const COLD = { lamp: 0xc42a1c, vein: 0xce2d1e, fibre: 0xd8301f };
const TWO = [['sheath', sheath, 16], ['arm', arm, 17]].map(([name, draw, flame]) => ({ unit: UNIT, palette: WORN, paints: HEATS[2], origin: true, name, draw, flame, travel: { act: [0, 1] }, poses: { shut: {}, open: { act: 1 } } }));
export const HOT = TWO.flatMap((m) => HEATS.map((heat, i) => [{ ...heat, skin: heat.skin.clone().multiplyScalar(i ? 0.6 : 1) }, i]).map(([paints, i]) => ({ ...m, name: `${m.name} ${i}`, paints: !i && m.name === 'sheath' ? { ...paints, ...COLD } : paints })));
export const MODELS = TWO;
