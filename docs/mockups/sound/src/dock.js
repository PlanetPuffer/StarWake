// The dock and the hangar bay: buying, fitting, levelling, ranks and orders. Two takes: `fit`, the thing being bolted on,
// is the game's own (src/audio/dock.js); `chord`, the console answering in notes, was not picked.
import { DOCK_SOUNDS, SCALE, pluck } from '../../../../src/audio/dock.js';
import { opening } from '../../../../src/audio/tunes.js';

const { buy, refused, fit, levelUp, shipBought, rankUp, order, mend, arm } = DOCK_SOUNDS;

export const DOCK = Object.freeze({
  buy: { name: 'Buy', dur: 0.5, fit: buy.play, chord(k, t, out) { pluck(k, t, out, 0, 0.35); pluck(k, t + 0.08, out, 7, 0.45); } },
  refused: { name: 'Cannot afford', dur: 0.3, fit: refused.play, chord(k, t, out) { pluck(k, t, out, 1, 0.2); pluck(k, t + 0.09, out, 0, 0.26); } },
  fit: { name: 'Fit to the ship', dur: 0.5, fit: fit.play, chord(k, t, out) { for (const s of [0, 5]) pluck(k, t, out, s, 0.4, 0.08); } },
  level: { name: 'Level up', dur: 1, fit: levelUp.play, // `level` reached, 2 to 5
    chord(k, t, out, level = 2) { for (let i = 0; i < level; i++) pluck(k, t + i * 0.07, out, SCALE[Math.min(i, 4)] + (i > 4 ? 12 : 0), 0.3 + (i === level - 1 ? 0.4 : 0), 0.09); } },
  ship: { name: 'A ship bought', dur: 2.6, fit: shipBought.play,
    chord(k, t, out) { for (const [i, s] of [0, 7, 12, 16].entries()) pluck(k, t + i * 0.12, out, s, 1.4 - i * 0.1, 0.09); k.tone('sine', 98, 98, t, 1.6, 0.12, out, { a: 0.05 }); } },
  rank: { name: 'A rank gained', dur: 3, fit: rankUp.play, // your side's own tune, its first bar, over a drum: the same plucked in the other take
    chord(k, t, out, side = 'compact') { const notes = opening(side); for (const n of notes) pluck(k, t + n.at * 0.075, out, n.to, n.length * 0.075 + 0.25, 0.11); const last = t + notes.at(-1).at * 0.075; for (const s of [0, 7, 12]) pluck(k, last, out, s, 1.4, 0.05); } },
  order: { name: 'An order from the bay', dur: 0.8, fit: order.play, chord(k, t, out) { pluck(k, t, out, 7, 0.25); pluck(k, t + 0.09, out, 5, 0.3); } },
  mend: { name: 'Repaired in the bay', dur: 1, fit: mend.play, chord(k, t, out) { for (const [i, s] of [0, 3, 7].entries()) pluck(k, t + i * 0.11, out, s, 0.5, 0.08); } },
  arm: { name: 'Rearmed', dur: 0.6, fit: arm.play, chord(k, t, out) { for (const d of [0, 0.1, 0.2]) pluck(k, t + d, out, 0, 0.2, 0.08); } },
});
