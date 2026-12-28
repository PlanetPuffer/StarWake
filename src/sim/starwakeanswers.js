// What the Starwake answers in the last duel with your own abilities (the boss design, "Its answers"): each to one thing you
// do, each with its own countdown, and one gap for all. An answer is a row here: `sees(it)` whether you have done it, by what
// a pilot could see; `does(it)` what it does then, false if it cannot; `after` till it may again; `under`, not
// before its hull is down to so much (the cloak alone: this duel has no jump for the others to wait for).
export const GAP = 6;

export const ANSWERS = Object.freeze([
  Object.freeze({ id: 'cloak', after: 25, under: 0.75, sees: (it) => it.lost() >= CLOAKS.at, does: (it) => it.cloak() }),
  Object.freeze({ id: 'phaseblink', after: 16, under: 1, sees: (it) => it.volley(), does: (it) => it.blink() }),
  Object.freeze({ id: 'flares', after: 14, under: 1, sees: (it) => it.hunted(), does: (it) => it.flares() }),
  Object.freeze({ id: 'arcburst', after: 18, under: 1, sees: (it) => it.near() < ARC.near, does: (it) => it.arc() }),
  Object.freeze({ id: 'tractorclamp', after: 20, under: 1, sees: (it) => it.fled >= CLAMP.fled, does: (it) => it.clamp() }),
  Object.freeze({ id: 'mortarstrike', after: 20, under: 1, sees: (it) => it.straight >= STRIKE.straight, does: (it) => it.strike() }),
  Object.freeze({ id: 'overdrive', after: 25, under: 1, sees: (it) => it.sat >= DRIVES.sat, does: (it) => it.drive() }),
  Object.freeze({ id: 'beamsurge', after: 25, under: 1, sees: (it) => it.faced >= SURGE.faced, does: (it) => it.surge() }),
]);
/** Its cloak: at so much of its hull lost within `within` seconds, for `lasts`. */
export const CLOAKS = Object.freeze({ at: 0.035, within: 3, lasts: 3.5 });
/** Its blink: a volley of `harm` at the least, `soon` seconds from it, or fire that has not let it go for `under` s, no more than `lull` between two hits (an arc or a beam is there as it is fired: nobody sees one coming). It leaps so far `aside`, across your nose, toward the flank of yours it is nearer. */
export const BLINKS = Object.freeze({ soon: 0.3, harm: 30, under: 0.7, lull: 0.3, aside: 85 });

/** Its arc burst: you within `near`; a ring as wide as `radius` closes in for `warns` s, and strikes whoever is in it then: `harm` of a stock hull at its heart. */
export const ARC = Object.freeze({ near: 40, radius: 75, warns: 0.6, harm: 22 });
/** Its tractor clamp: you far off or running for `fled` s. Its light takes `warns` s to reach you, no further than `reach`; it draws you in, `pulls` units a second, for `holds` s or to `to` off. Boosting as it reaches you, or for `strain` s in it, frees you. */
export const CLAMP = Object.freeze({ fled: 0.7, warns: 0.6, reach: 650, holds: 1.5, pulls: 130, to: 130, strain: 0.4 });
/** Its mortar strike: you fly straight, or hang still, for `straight` s. `shells` fall round where you are headed, the first after `flies` s and `gap` between them, as `radius` wide as all their rings together; each `harm` within `blast`. */
export const STRIKE = Object.freeze({ straight: 3, shells: 4, flies: 1.6, gap: 0.15, radius: 60, blast: 38, harm: 12 });
/** Its overdrive: you on its tail for `sat` s in all, of late; its guns are `rate` times as fast for `lasts` s. */
export const DRIVES = Object.freeze({ sat: 4, lasts: 5, rate: 1.5 });
/** Its beam surge: you before its nose for `faced` s; for `lasts` s its shots go through whatever is between you. */
export const SURGE = Object.freeze({ faced: 2, lasts: 2 });

export const createAnswers = () => ({ gap: 0, from: 0, waits: Object.fromEntries(ANSWERS.map((a) => [a.id, 0])), used: Object.fromEntries(ANSWERS.map((a) => [a.id, 0])) });

/** `s` a step on; `it` has its senses and its abilities, `left` is its share of hull and `held` whether it may answer nothing now; `only`, if given, the ids it may use. The id of what it answered with, or null. */
export function stepAnswers(s, it, left, held, dt, only = null) {
  s.gap = Math.max(0, s.gap - dt);
  for (const a of ANSWERS) s.waits[a.id] = Math.max(0, s.waits[a.id] - dt);
  if (held || s.gap > 0) return null;
  for (let i = 0; i < ANSWERS.length; i++) {
    const k = (s.from + i) % ANSWERS.length, a = ANSWERS[k];
    if (s.waits[a.id] > 0 || only?.includes(a.id) === false || left > a.under || !a.sees(it) || !a.does(it)) continue;
    s.gap = GAP;
    s.from = k + 1; // when you do more than one of these at once, each has its turn
    s.waits[a.id] = a.after;
    s.used[a.id]++;
    return a.id;
  }
  return null;
}
