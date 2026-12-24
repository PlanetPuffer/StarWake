import { harp, harpParts, lyre, lyreParts } from './compact.js';
import { anvil, anvilParts, ram, ramParts } from './hegemony.js';
/** The four designs: which plan each stands for, its parts, its drawing, and its side. */
export const PLACES = { harp: { plan: 'meridian', side: 'compact', parts: harpParts, draw: harp }, lyre: { plan: 'meridian', side: 'compact', parts: lyreParts, draw: lyre }, anvil: { plan: 'bastion', side: 'hegemony', parts: anvilParts, draw: anvil }, ram: { plan: 'bastion', side: 'hegemony', parts: ramParts, draw: ram } };
