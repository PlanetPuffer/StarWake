# A wing that helps: plan

Spec: `docs/superpowers/specs/2026-12-21-squadron-duel-design.md` §2, §7 (mates dodging) and §8 (the wing's terms).
One PR, test-first, each step its own commit.

1. **The hands.** `tests/handskit.js`: §1's average and good pilots, one who does nothing and one who fires at nothing,
   flying a squadron sector with four mates; calibrated on today's sim to §1's table. `tests/tools/wingshare.mjs` prints
   the table (kills, time) for any checkout's `src`.
2. **The lead and the pairs.** `src/sim/pairs.js`, pure: when you last shot at something, whose turn it is to hunt.
   `wing.js` `think` reads it in a squadron sector for the squadron's wing alone (no beacon's, no called fighter).
3. **Turns with secondaries.** One gap the wing shares, by side, in a squadron sector.
4. **Mates dodge** in a squadron sector: `dodgeControls` from whoever lines them up.
5. **The harness's term**: what the wing lands now, measured in the sim as `WING_FIRE` was; the objective sectors keep
   today's.
6. **The waves**: a base of their own for squadron sectors, then the mates' room, until every band holds; also with
   `origin/boss-staying` merged into a throwaway copy. No band moves.
7. **§8's terms** in `tests/winghelps.test.js`: the wing alone never clears; the shares of the kills over 12 seeds.
8. `GOING IN` on the roster; same-seed check of every other kind of sector against `main`; docs, review, the full suite,
   the PR.
