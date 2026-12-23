# Plan: a squadron duel that lasts (branch `duel-length`)

The owner: a duel ends far too soon, because a few hurt pilots leaving break a side. Spec: the squadron duel design §4.1.

1. `squad.js`: a side carries its rules. A flight keeps `SQUAD` (unchanged to the bit, `simtrace.mjs`); a duel's sides
   take `DUEL_NERVE`: break at the last ship, a first bad hurt is a fall back, leaving costs less than a loss.
2. `rivalsquad.js`, `duelfight.js`, `wing.js`: the one falling back flies behind their own, holding fire, shield returning.
3. Words and bars: `FALLS BACK` in the news, the bars' break mark at each side's own point, the pilot marked on the bar.
4. Tests first for the rules and the flown behaviour; then tune with `duelfight.mjs` against the win rates and durations.
5. Docs, full suite, review.
