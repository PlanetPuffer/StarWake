// The rival's capital as one you improved and left (sim/oldship.js), for the tools and tests that fly against it.
import { OWN_UPGRADES } from '../src/sim/capitalstate.js';

/** What was bought for it: nothing (yet it knows you), about half its price, or all of it. */
const BOUGHT = Object.freeze({
  none: () => ({ levels: {}, own: [] }),
  half: (side) => ({ levels: { bays: 2, defences: 2, engines: 2, decks: 1 }, own: OWN_UPGRADES[side].slice(0, 1) }),
  all: (side) => ({ levels: { bays: 3, defences: 3, engines: 3, decks: 3 }, own: [...OWN_UPGRADES[side]] }),
});
/**
 * What a sector knows of the ship of navy `side` (capitalstate.js foesOf) with `how` bought for it: one of BOUGHT, or a part of it by
 * name (`bays:3`, `armour`), joined by `+`; null for `how` null.
 */
export function foesWith(side, how) {
  if (!how) return null;
  const ship = BOUGHT[how]?.(side) ?? { levels: Object.fromEntries(how.split('+').filter((x) => x.includes(':')).map((x) => x.split(':')).map(([id, n]) => [id, Number(n)])), own: how.split('+').filter((x) => !x.includes(':')) };
  return { ships: { [side]: ship }, scars: null };
}
