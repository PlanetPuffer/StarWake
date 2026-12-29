// What the hangar's Capital tab says of your side's capital ship (docs/superpowers/specs/2026-12-23-capital-tab-design.md,
// §8), and the run-over screen's line of it, apart from the page: its parts whole, broken or improved, the one chosen with
// what a broken one costs you or an improvement does, and the prices of both. Pure; src/ui/dock.js and runover.js draw it, render/capitalview.js
// its ship.
import { RAIDED } from '../sim/capitalraid.js';
import { SHIP_PARTS } from '../sim/capitalparts.js';
import { ARK_RANK, FIX_PRICE, LEVELS_MOST, OWN_PRICE, OWN_UPGRADES, nextLevel, shipIn } from '../sim/capitalstate.js';
import { RANK_TITLES, SIDES, SIDE_IDS } from '../sim/sides.js';

/** Each design in a word (its plan's name says what it is besides: `Meridian carrier`). */
const NAMES = Object.freeze({ meridian: 'Meridian', bastion: 'Bastion', hiveark: 'Hive-ark' });

/** Each part's name, what it costs you broken, and what each improvement of it does (capitalstate.js capitalPerks). */
const PARTS = Object.freeze({
  bays: {
    name: 'Bays', broken: 'You can send one order fewer each sector.',
    levels: ['Ships taken aboard are ready in 4 seconds, not 9.', 'Later orders cost no more than the first, and a battle takes three.', 'You launch at full speed with a full boost gauge.'],
  },
  defences: {
    name: 'Defences', broken: 'Its shields and guns start your next battle damaged.',
    levels: ['Two shield plates stand out beside it and stop enemy fire until they break.', 'Two gun platforms stand by it and fire on enemies that come near.', 'It throws flares that blow up missiles on their way in, four times a battle.'],
  },
  engines: {
    name: 'Engines', broken: 'It joins you less often.',
    levels: ['Its guns, shields, bays and engines have a twentieth more hit points in a battle.', 'It throws decoys that draw bombers off, twice a battle.', 'Small drones mend one small gun or bay in each battle.'],
  },
  decks: {
    name: 'Decks', broken: 'Repair and rearm aboard cost half as much again.',
    levels: ['Pilots shot down where it flies always live, and miss one run at most.', 'Repair and rearm aboard cost half.', 'A small tug brings wrecks home for credits.'],
  },
  sacs: {
    name: 'Sacs', broken: 'You cannot buy Regrow in its maw.',
    levels: ['Creatures taken in are ready in 4 seconds, not 9.', 'Regrow in its maw is free.'],
  },
  bladders: { name: 'Bladders', broken: 'It joins you less often.', levels: ['It joins you in every home defence in space.'] },
  gut: {
    name: 'Gut', broken: 'Repair and rearm aboard cost half as much again.',
    levels: ['A fallen creature is back a sector sooner.', 'Repair and rearm aboard cost half.'],
  },
});
/** The upgrades only one side's ship has (capitalstate.js OWN_UPGRADES): each one's name, and what it does and when. */
const OWN = Object.freeze({
  shelter: { name: 'Shelter', line: 'Near the ship your shield comes back twice as fast.' },
  pullback: { name: 'Pull-back', line: 'Once a sector, as you would be shot down, it pulls you into a working bay with little hull left.' },
  foundry: { name: 'Foundry', line: 'Each landing gives you one free item you have room for, 90 seconds apart, three a sector.' },
  armour: { name: 'Bolt-on armour', line: 'You leave its bay in plates that take the first hits.' },
  veil: { name: 'Veil', line: 'Near the ark, enemy missiles cannot lock on you or your brood.' },
  oldcodes: { name: 'Old codes', line: 'Once a sector, badly hurt or late in the last wave, a false order holds their next group back 20 seconds.' },
});
/** How the tab speaks of a ship that is built, and of the one that lives: its buttons (`fix`, `improve`), a whole part by its level and with no more to come, what is `slept` through while it is broken, and who mends a `part` for free. */
const BUILT = Object.freeze({
  fix: 'Fix', improve: 'Improve', states: ['Whole', 'Improved once', 'Improved twice'], finished: 'Finished',
  slept: 'What you improved here works again once it is whole.', mends: (part) => `Clear two sectors and crews mend the ${part}.`,
});
const GROWN = Object.freeze({
  fix: 'Heal', improve: 'Grow', states: ['Whole', 'Grown once'], finished: 'Fully grown',
  slept: 'What you grew here works again once it is whole.', mends: (part) => `Clear two sectors and its ${part} will heal.`,
});

/** `words` as a list in a sentence: `a`, `a and b`, `a, b and c`. */
const listed = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);

/**
 * What the side screen says of the ship you would leave by flying for another side (null: you fly for none yet): as it is left,
 * and that you will meet it, if it is a navy's and the new side `meets` it in battle.
 */
export function leftLine(progress, meets) {
  const parts = SHIP_PARTS[progress.side];
  if (!parts) return null;
  const { broken } = shipIn(progress.capitals, progress.side), n = broken.length;
  const as = n === 0 ? 'whole' : `${n === parts.length ? 'every part' : ['one part', 'two parts', 'three parts'][n - 1]} broken`;
  return `Your ${NAMES[RAIDED[progress.side]]} waits as you left it, ${as}.${meets && SIDE_IDS.includes(progress.side) ? ' You will meet it in battle at ordinary strength.' : ''}`;
}

/** The run-over screen's line for `capital` (a summary's: `{ design, broken }`), or null: whole. */
export const capitalLine = (capital) => (capital ? `${NAMES[capital.design]}: ${listed(capital.broken)} broken` : null);

/**
 * The tab for `progress` with part `picked` chosen (null, the first broken, or the first): the `design` of your side's
 * ship, its `name`, its `words` (`{ fix, improve }`: what its buttons say), `sub` (what is mended next for free, or null), its `parts` in order (`{ id, name, broken, state, level,
 * most }`: `level` of the `most` improvements it is sold), the `chosen` one (`{ id, name, line, then, fix, improve }`: its
 * line, a further one or null, and what it asks: `fix` a broken one's `{ price, afford }`, `improve` a whole one's next
 * improvement's with whether it is still `locked`, each null when there is none), `fixAll`, as `fix` for everything
 * broken once that is more than one part, and `own`, the upgrades only this ship has (`{ id, name, line, buy }`: `buy` as
 * `fix`, null once bought). With no side its `design` is null, and a
 * `note` says so.
 */
export function capitalTab(progress, picked) {
  if (!progress.side) return { design: null, note: 'Choose a side to have a capital ship.' };
  const design = RAIDED[progress.side], name = NAMES[design], ids = SHIP_PARTS[progress.side], words = progress.side === 'bloom' ? GROWN : BUILT;
  const { broken, levels, own: bought } = shipIn(progress.capitals, progress.side), levelOf = (part) => levels[part] ?? 0;
  const asking = (price) => ({ price, afford: progress.credits >= price }), fixing = (n) => asking(n * FIX_PRICE);
  const own = OWN_UPGRADES[progress.side].map((up) => ({ id: up, ...OWN[up], buy: bought.includes(up) ? null : asking(OWN_PRICE) }));
  const id = ids.includes(picked) ? picked : broken[0] ?? ids[0], down = broken.includes(id);
  const at = levelOf(id), does = PARTS[id].levels, next = nextLevel(progress, id);
  const opens = progress.side === 'bloom' ? `Opens at ${RANK_TITLES[ARK_RANK]} of the ${SIDES.bloom.short}.` : `Opens when you win a war for the ${SIDES[progress.side].short}.`;
  /** The chosen part's line and the further one: broken, on offer, or finished. */
  const told = () => {
    if (down) return { line: PARTS[id].broken, then: at > 0 ? words.slept : null };
    if (next) return { line: does[at], then: next.locked ? opens : null };
    return { line: does[at - 1], then: does.slice(0, at - 1).join(' ') || null };
  };
  return {
    design, name, words: { fix: words.fix, improve: words.improve },
    sub: broken.length > 0 ? words.mends(broken[0]) : null,
    parts: ids.map((p) => ({ id: p, name: PARTS[p].name, broken: broken.includes(p), state: broken.includes(p) ? 'Broken' : levelOf(p) === LEVELS_MOST[p] ? words.finished : words.states[levelOf(p)], level: levelOf(p), most: LEVELS_MOST[p] })),
    chosen: { id, name: PARTS[id].name, ...told(), fix: down ? fixing(1) : null, improve: next && { ...asking(next.price), locked: next.locked } },
    fixAll: broken.length > 1 ? fixing(broken.length) : null,
    own,
  };
}
