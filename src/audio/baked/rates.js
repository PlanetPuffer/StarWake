// Samples a second of a take, and of a tail, which is dark and needs half.
export const RATE = 48000;
export const TAIL_RATE = RATE / 2;
/** When the ratchet clicks that lays a rogue cruiser's great gun, slower and slower till it locks `laid` seconds on: its clicks (rogueguns.js) and the strain that lets go at each (recipes.js). */
export const ratchet = (laid) => Array.from({ length: 10 }, (_, i) => laid * (i / 10) ** 1.5);
