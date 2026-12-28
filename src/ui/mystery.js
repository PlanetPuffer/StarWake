// The ship nobody has a name for (docs/superpowers/specs/2026-12-28-starwake-own-ability-design.md): what the dock says
// of the ship the story gives, until it is won and has been unveiled. Its name is never said here, nor in any id: the
// Shop's row, the Loadout's and its sheet read ???, with a line for each chapter done. The picture is
// render/mysteryship.js's.
import { GIVEN_SHIP, ownsShip } from '../sim/progress.js';

/** What the dock calls it, in its rows and ids. */
export const UNKNOWN = 'unknown';
export const MARKS = '???';

/** A line for each chapter finished, in order. */
export const MYSTERY_LINES = Object.freeze([
  'Something is still flying out there.',
  'It was torn open once. By morning it had closed.',
  'Two sides want it. Neither can say what it is.',
  'Someone took it out into the dark, and put out the lights behind it.',
  'It has turned round. It is coming this way.',
]);

/** Whether the ship is still a mystery in `progress`: not won, or won and not yet unveiled. */
export const veiled = (progress) => !(ownsShip(progress, GIVEN_SHIP) && progress.voyage.seen === true);
/** Whether it has been won and waits to be unveiled. */
export const toUnveil = (progress) => ownsShip(progress, GIVEN_SHIP) && veiled(progress);
/** `progress` with it unveiled. */
export const unveiled = (progress) => ({ ...progress, voyage: { ...progress.voyage, seen: true } });

/** How far the story has brought it out of the black: the chapters done (0 to 5; all of them once it is won). */
export const stageOf = (progress) => (ownsShip(progress, GIVEN_SHIP) ? MYSTERY_LINES.length : progress.voyage?.done ?? 0);
/** What is known of it, a line a chapter done. */
export const linesOf = (progress) => MYSTERY_LINES.slice(0, stageOf(progress));

/** Its row in the Shop: the last line, no price and no button (no `label`); `lines` are all of them, for the pane. */
export const mysteryCard = (progress, viewed) => ({
  key: `ship:${UNKNOWN}`, name: MARKS, blurb: linesOf(progress).at(-1) ?? '', lines: linesOf(progress), level: null, maxLevel: null, owned: false, chosen: false, viewed: viewed === UNKNOWN,
  purchase: null, price: null, affordable: false, action: null, label: null,
});

/** Its sheet (see dockmodel.js shipSheet) for the numbers `stats` (`{ stat, label }`): every one of them unknown. */
export const mysterySheet = (stats) => ({
  id: UNKNOWN, name: MARKS, role: '', layout: '', carry: null, traits: [{ name: 'Ability', rule: MARKS }], stances: null, signature: null,
  rows: stats.map(({ stat, label }) => ({ stat, label, base: 0, now: 0, most: 0, next: {}, scale: 1, mean: 0, above: false, value: MARKS })),
});
