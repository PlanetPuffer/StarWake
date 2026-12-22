# Squadron duel (build 3 of the squadron duel design)

1. `squad.js`: split nerve and pulling out (`stepNerve`, `rout`) out of `stepSide`, so your side uses them too.
2. `duel.js`: the numbers and pure rules (who flies, tiers, reserves, the half wave, the time-up judge, two out at most).
3. Route and run: the card (own stream), spacing, no boss/twist/capital, the front's moves, XP, recovery, reserves off the war.
4. World: half wave, 20 s, arrival at 600, break-off hole, the two sides' nerve, the four ends, answering a call.
5. Words, HUD (goal line, nerve bars, names), route card, shot scenario `duel`.
6. Measure with `tests/tools/duelfight.mjs`; hold §4.1 in `tests/duel*.test.js` and §5 in `tests/warpace.test.js`.
