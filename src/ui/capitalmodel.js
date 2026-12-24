// What the hangar's Capital tab says of your side's capital ship (docs/superpowers/specs/2026-12-23-capital-tab-design.md,
// §8), and the run-over screen's line of it, apart from the page: its parts whole or broken, the one chosen with what a
// broken one costs you, and the prices of fixing it. Pure; src/ui/dock.js and runover.js draw it, render/capitalview.js
// its ship.
import { RAIDED } from '../sim/capitalraid.js';
import { CAPITAL_PARTS, FIX_PRICE, brokenOf } from '../sim/capitalstate.js';

/** Each design in a word (its plan's name says what it is besides: `Meridian carrier`). */
const NAMES = Object.freeze({ meridian: 'Meridian', bastion: 'Bastion', hiveark: 'Hive-ark' });

/** Each part's name, and what it costs you broken. */
const PARTS = Object.freeze({
  bays: { name: 'Bays', broken: 'You can send one order fewer each sector.' },
  defences: { name: 'Defences', broken: 'Its shields and guns start your next battle damaged.' },
  engines: { name: 'Engines', broken: 'It joins you less often.' },
  decks: { name: 'Decks', broken: 'Repair and rearm aboard cost half as much again.' },
});

/** `words` as a list in a sentence: `a`, `a and b`, `a, b and c`. */
const listed = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);

/** The run-over screen's line for `capital` (a summary's: `{ design, broken }`), or null: whole. */
export const capitalLine = (capital) => (capital ? `${NAMES[capital.design]}: ${listed(capital.broken)} broken` : null);

/**
 * The tab for `progress` with part `picked` chosen (null, the first broken, or the first): the `design` of your side's
 * ship, its `name`, `sub` (what its crews mend next, or null), its `parts` in order (`{ id, name, broken, state }`), the
 * `chosen` one (`{ id, name, line, fix }`: `fix` its `{ price, afford }`, null for a whole one) and `fixAll`, the same
 * for everything broken once that is more than one part. With no side its `design` is null, and a Bloom pilot's Hive-ark
 * is not hurt: a `note` says so in place of the parts.
 */
export function capitalTab(progress, picked) {
  if (!progress.side) return { design: null, note: 'Choose a side to have a capital ship.' };
  const design = RAIDED[progress.side], name = NAMES[design];
  if (progress.side === 'bloom') return { design, name, note: 'It heals itself: nothing to fix.' };
  const broken = brokenOf(progress.capitals, progress.side);
  const fixing = (n) => ({ price: n * FIX_PRICE, afford: progress.credits >= n * FIX_PRICE });
  const id = picked ?? broken[0] ?? CAPITAL_PARTS[0], down = broken.includes(id);
  return {
    design, name,
    sub: broken.length > 0 ? `Clear two sectors and crews mend the ${broken[0]}.` : null,
    parts: CAPITAL_PARTS.map((p) => ({ id: p, name: PARTS[p].name, broken: broken.includes(p), state: broken.includes(p) ? 'Broken' : 'Whole' })),
    chosen: { id, name: PARTS[id].name, line: down ? PARTS[id].broken : 'Nothing to fix.', fix: down ? fixing(1) : null },
    fixAll: broken.length > 1 ? fixing(broken.length) : null,
  };
}
