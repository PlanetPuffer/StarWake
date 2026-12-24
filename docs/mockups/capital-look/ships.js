import { talon, talonParts, lyre, lyreParts } from './compact.js';
import { anvil, anvilParts, axe, axeParts } from './hegemony.js';
/** The four designs: which plan each stands for, its parts, its drawing, and its side. */
export const PLACES = { talon: { plan: 'meridian', side: 'compact', parts: talonParts, draw: talon }, lyre: { plan: 'meridian', side: 'compact', parts: lyreParts, draw: lyre }, anvil: { plan: 'bastion', side: 'hegemony', parts: anvilParts, draw: anvil }, axe: { plan: 'bastion', side: 'hegemony', parts: axeParts, draw: axe } };
