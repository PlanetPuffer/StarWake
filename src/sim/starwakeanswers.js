// What the Starwake answers in the last duel with your own abilities (the boss design, "Its answers"): each to one thing you
// do, each with its own countdown, and one gap for all. An answer is a row here: `sees(it)` whether you have done it, by what
// a pilot could see; `does(it)` what it does then, false if it cannot; `after` till it may again; `under`, not before its hull is down to so much.
export const GAP = 6;

export const ANSWERS = Object.freeze([
  Object.freeze({ id: 'cloak', after: 40, under: 0.75, sees: (it) => it.lost() >= CLOAKS.at, does: (it) => it.cloak() }),
  Object.freeze({ id: 'phaseblink', after: 36, under: 1, sees: (it) => it.volley(), does: (it) => it.blink() }),
  Object.freeze({ id: 'flares', after: 20, under: 1, sees: (it) => it.hunted(), does: (it) => it.flares() }),
]);
/** Its cloak: at so much of its hull lost within `within` seconds, for `lasts`. */
export const CLOAKS = Object.freeze({ at: 0.04, within: 3, lasts: 3.5 });
/** Its blink: a volley of `harm` at the least, `soon` seconds from it. It lands so far `aside` of you and `ahead`, on your flank and still in your sight, and jumps no further than `most`. */
export const BLINKS = Object.freeze({ soon: 0.3, harm: 30, aside: 80, ahead: 80, most: 250 });

export const createAnswers = () => ({ gap: 0, waits: Object.fromEntries(ANSWERS.map((a) => [a.id, 0])), used: Object.fromEntries(ANSWERS.map((a) => [a.id, 0])) });

/** `s` a step on; `it` has its senses and its abilities, `left` is its share of hull and `held` whether it may answer nothing now; `only`, if given, the ids it may use. The id of what it answered with, or null. */
export function stepAnswers(s, it, left, held, dt, only = null) {
  s.gap = Math.max(0, s.gap - dt);
  for (const a of ANSWERS) s.waits[a.id] = Math.max(0, s.waits[a.id] - dt);
  if (held || s.gap > 0) return null;
  for (const a of ANSWERS) {
    if (s.waits[a.id] > 0 || only?.includes(a.id) === false || left > a.under || !a.sees(it) || !a.does(it)) continue;
    s.gap = GAP;
    s.waits[a.id] = a.after;
    s.used[a.id]++;
    return a.id;
  }
  return null;
}
