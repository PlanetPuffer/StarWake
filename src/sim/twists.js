// Sector twists: what makes a sector on the route different, shown on its card so you can take it or avoid it, and
// what each pays. The sim plays them out (world.js); the run banks what they pay (run.js).

export const TWIST_IDS = Object.freeze(['ion', 'elite', 'bounty', 'salvage', 'ambush', 'patrol']);

/**
 * Each twist's name and reward: the share of the sector's credits it adds when the sector is cleared, in whole
 * percents, so what it pays is whole arithmetic. A bounty pays for its ace instead (bountyFor), and a salvage
 * field's help is its reward. An Allied patrol's reward is a cut: its help costs a share of the credits.
 */
export const TWISTS = Object.freeze({
  ion: { name: 'ION STORM', reward: 40 },         // shields recharge at half their rate
  elite: { name: 'ELITE WAVE', reward: 35 },      // the last wave is fewer, tougher enemies
  bounty: { name: 'BOUNTY', reward: 0 },          // a named ace joins a wave
  salvage: { name: 'SALVAGE FIELD', reward: 0 },  // more drops, and salvage drifting in
  ambush: { name: 'AMBUSH', reward: 25 },         // the first wave is already there, on both sides
  patrol: { name: 'ALLIED PATROL', reward: -30 }, // two wingmen fly the sector with you, down to its surface too
});

/** The credits a bounty on sector `n`'s ace pays: about what a sector earns. */
export const bountyFor = (n) => 100 + 100 * n;

/**
 * What `twist` (an id, or null for none) adds to a cleared sector that earned `credits`, rounded toward zero (a cut
 * under a credit is a plain 0, not −0).
 */
export const twistReward = (twist, credits) => (twist ? Math.trunc((TWISTS[twist].reward * credits) / 100) + 0 : 0);
