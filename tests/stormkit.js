// A Storm Fort set to do one thing next (not a test file itself), for the storm*.test.js.
import { ROUNDS } from '../src/sim/stormfortfight.js';
import { THUNDER, beginThunder } from '../src/sim/stormcloud.js';

/** Puts `boss` at `what` (`many` at once) in the first of phase `phase`'s rounds that has it, due after `wait`; in the last phase its cloud has rolled out already. */
export function due(boss, phase, what, { many, wait = 0 } = {}) {
  const is = (a) => a[1] === what && a[2] === many, round = ROUNDS.findIndex((r, k) => (phase < 3 ? k === phase - 1 : k >= 2) && r.at.some(is));
  boss.phase = phase;
  if (phase === 3) boss.ai.thunder ??= Object.assign(beginThunder(1), { t: 2 * THUNDER.vent });
  Object.assign(boss.ai, { phase, round, next: ROUNDS[round].at.findIndex(is), wait });
}
