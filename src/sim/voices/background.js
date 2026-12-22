// Where a pilot comes from (docs/superpowers/specs/2026-12-21-radio-voices-design.md §2.1): one of their side's
// backgrounds, a layer of how they talk (lines.js) beside their habit and their temper. Drawn from the pilot's own seed
// on a fork of its own, so nothing is saved, and a pilot keeps it whichever side of you they fly on.
import { createRng } from '../../core/rng.js';

/** The Compact's: raised in a choir, among charts, at cards, in an orbital garden, on the stage. The Hegemony's: from the yard, a galley, a mine, the ledger, or a writer of letters home. */
export const BACKGROUNDS = Object.freeze({
  compact: Object.freeze(['choir', 'charts', 'cards', 'garden', 'stage']),
  hegemony: Object.freeze(['yard', 'galley', 'mine', 'ledger', 'letters']),
});

/** The background of the pilot of `side` drawn from `seed`. */
export const backgroundOf = (seed, side) => createRng(seed).fork('background').pick(BACKGROUNDS[side]);
