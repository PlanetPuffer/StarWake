// What the hangar's Capital tab says of your side's capital ship (docs/superpowers/specs/2026-12-23-capital-tab-design.md,
// §8), and the run-over screen's line of it, apart from the page: its parts whole, broken or improved, the one chosen with
// what a broken one costs you or an improvement does, and the prices of both. Pure; src/ui/dock.js and runover.js draw it, render/capitalview.js
// its ship.
import { RAIDED } from '../sim/capitalraid.js';
import { CAPITAL_PARTS, FIX_PRICE, LEVELS_MOST, nextLevel, shipIn } from '../sim/capitalstate.js';
import { SIDES } from '../sim/sides.js';

/** Each design in a word (its plan's name says what it is besides: `Meridian carrier`). */
const NAMES = Object.freeze({ meridian: 'Meridian', bastion: 'Bastion', hiveark: 'Hive-ark' });

/** Each part's name, what it costs you broken, and what each improvement of it does (capitalstate.js capitalPerks). */
const PARTS = Object.freeze({
  bays: {
    name: 'Bays', broken: 'You can send one order fewer each sector.',
    levels: ['Ships taken aboard are ready in 4 seconds, not 9.', 'A further order costs no more than the first, and a battle takes a fourth.', 'You launch at full speed with a full boost gauge.'],
  },
  defences: {
    name: 'Defences', broken: 'Its shields and guns start your next battle damaged.',
    levels: ['In a battle two shield plates stand out toward the enemy capital and stop its fire until they break.', 'Two gun platforms stand by it and fire on enemies that come near.', 'It throws flares that blow up missiles on their way in, four times a battle.'],
  },
  engines: {
    name: 'Engines', broken: 'It joins you less often.',
    levels: ['Its guns, shields, bays and engines have a tenth more hit points in a battle.', 'It throws decoys that draw bombers off, three times a battle.', 'Small drones mend one broken gun or bay at a time in a battle.'],
  },
  decks: {
    name: 'Decks', broken: 'Repair and rearm aboard cost half as much again.',
    levels: ['Pilots shot down where it flies always live, and miss one run at most.', 'Repair and rearm aboard cost half.', 'A small tug brings wrecks home for credits.'],
  },
});
/** A whole part in a word, by its level. */
const STATES = Object.freeze(['Whole', 'Improved once', 'Improved twice', 'Finished']);

/** `words` as a list in a sentence: `a`, `a and b`, `a, b and c`. */
const listed = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);

/** The run-over screen's line for `capital` (a summary's: `{ design, broken }`), or null: whole. */
export const capitalLine = (capital) => (capital ? `${NAMES[capital.design]}: ${listed(capital.broken)} broken` : null);

/**
 * The tab for `progress` with part `picked` chosen (null, the first broken, or the first): the `design` of your side's
 * ship, its `name`, `sub` (what its crews mend next, or null), its `parts` in order (`{ id, name, broken, state, level,
 * most }`: `level` of the `most` improvements it is sold), the `chosen` one (`{ id, name, line, then, fix, improve }`: its
 * line, a further one or null, and what it asks: `fix` a broken one's `{ price, afford }`, `improve` a whole one's next
 * improvement's with whether it is still `locked`, each null when there is none) and `fixAll`, as `fix` for everything
 * broken once that is more than one part. With no side its `design` is null, and a Bloom pilot's Hive-ark is not hurt: a
 * `note` says so in place of the parts.
 */
export function capitalTab(progress, picked) {
  if (!progress.side) return { design: null, note: 'Choose a side to have a capital ship.' };
  const design = RAIDED[progress.side], name = NAMES[design];
  if (progress.side === 'bloom') return { design, name, note: 'It heals itself: nothing to fix.' };
  const { broken, levels } = shipIn(progress.capitals, progress.side), levelOf = (part) => levels[part] ?? 0;
  const fixing = (n) => ({ price: n * FIX_PRICE, afford: progress.credits >= n * FIX_PRICE });
  const id = picked ?? broken[0] ?? CAPITAL_PARTS[0], down = broken.includes(id);
  const at = levelOf(id), does = PARTS[id].levels, next = nextLevel(progress, id);
  /** The chosen part's line and the further one: broken, on offer, or finished. */
  const told = () => {
    if (down) return { line: PARTS[id].broken, then: at > 0 ? 'What you improved here works again once it is whole.' : null };
    if (next) return { line: does[at], then: next.locked ? `Opens when you win a war for the ${SIDES[progress.side].short}.` : null };
    return { line: does[at - 1], then: does.slice(0, at - 1).join(' ') || null };
  };
  return {
    design, name,
    sub: broken.length > 0 ? `Clear two sectors and crews mend the ${broken[0]}.` : null,
    parts: CAPITAL_PARTS.map((p) => ({ id: p, name: PARTS[p].name, broken: broken.includes(p), state: broken.includes(p) ? 'Broken' : STATES[levelOf(p)], level: levelOf(p), most: LEVELS_MOST[p] })),
    chosen: { id, name: PARTS[id].name, ...told(), fix: down ? fixing(1) : null, improve: next && { price: next.price, afford: progress.credits >= next.price, locked: next.locked } },
    fixAll: broken.length > 1 ? fixing(broken.length) : null,
  };
}
