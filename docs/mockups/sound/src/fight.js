// The listening page's rows for what the fight does round you: the game's own sounds (src/audio/fight.js), named, and the
// two warnings the design left as they are.
import { FOES as SOUNDED, HITS as LANDED, growl, inbound, stand } from '../../../../src/audio/fight.js';

export { blast, killed } from '../../../../src/audio/fight.js';

const named = (from, names) => Object.freeze(Object.fromEntries(Object.entries(names).map(([id, name]) => [id, { name, ...from[id] }])));

export const FOES = named(SOUNDED, { energy: 'Energy (the Compact)', kinetic: 'Kinetic (the Hegemony, rogues)', explosive: 'Explosive (missiles, mines, shells)', acid: 'Acid (the Bloom)' });
const HIT_NAMES = named(LANDED, { shield: 'A shield', hull: 'A hull', flesh: 'Flesh', strong: 'A strong hit', weak: 'Armour shrugs it off', sealed: 'A sealed boss', you: 'You, on the shield', yourHull: 'You, on the hull' });
/** A strong hit is heard over what it lands on: here a hull. */
export const HITS = Object.freeze({ ...HIT_NAMES, strong: { ...HIT_NAMES.strong, play(k, t, out) { LANDED.hull.play(k, t, out); LANDED.strong.play(k, t, out); } } });

/** The warnings. Each is one shape and used for nothing else. */
export const WARNINGS = Object.freeze({
  /** Your own lock is on: good news, high and clean. */
  lock: { name: 'Your lock lands', dur: 0.35, play(k, t, out) { k.tone('sine', 1760, 1760, t, 0.26, 0.08, out); k.tone('sine', 2637, 2637, t, 0.26, 0.03, out); } },
  /** A missile is on you (as it was: it works). */
  missile: { name: 'A missile on you', dur: 0.09, play(k, t, out) { k.tone('sine', 2400, 1300, t, 0.08, 0.075, out); } },
  tell: { name: "A boss's tell", dur: 1.6, play: growl },
  inbound: { name: 'Boss inbound', sided: true, dur: 3.3, play: inbound },
  stand: { name: 'Last stand', sided: true, dur: 2, play: stand },
});
