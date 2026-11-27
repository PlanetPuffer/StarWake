// Sector twists: what makes a sector on the route different, shown on its card so you can take it or avoid it, and
// what each pays. The sim plays them out (world.js); the run banks what they pay (run.js).

export const TWIST_IDS = Object.freeze(['ion', 'elite', 'bounty', 'salvage', 'ambush']);

/**
 * Each twist's name and reward: the share of the sector's credits it adds when the sector is cleared, in whole
 * percents, so what it pays is whole arithmetic. A bounty pays for its ace instead (bountyFor), and a salvage
 * field's help is its reward.
 */
export const TWISTS = Object.freeze({
  ion: { name: 'ION STORM', reward: 40 },         // shields recharge at half their rate
  elite: { name: 'ELITE WAVE', reward: 35 },      // the last wave is fewer, tougher enemies
  bounty: { name: 'BOUNTY', reward: 0 },          // a named ace, a rogue, joins a wave
  salvage: { name: 'SALVAGE FIELD', reward: 0 },  // more drops, and salvage drifting in
  ambush: { name: 'AMBUSH', reward: 25 },         // the first wave is already there, on both sides
});

/** The credits a bounty on sector `n`'s ace pays: about what a sector earns. */
export const bountyFor = (n) => 100 + 100 * n;

/** What `twist` (an id, or null for none) adds to a cleared sector that earned `credits`, rounded down. */
export const twistReward = (twist, credits) => (twist ? Math.floor((TWISTS[twist].reward * credits) / 100) : 0);
