# Plan: ranks, titles and perks (one PR)

Spec: `docs/superpowers/specs/2026-11-26-rank-perks-design.md` (with #165's "Your fleet"). Branch `ranks-titles-perks`.

## Rulings up front

- Thresholds: ranks 1–5 stay 10, 30, 60, 100, 150; ranks 6–10 at 200, 250, 300, 350, 400 (`STANDING_RANKS`).
- One table, `src/sim/ranks.js` `RANKS`: each rank's title and its perk as parts, each part `{ text, needs, effect }`.
  `needs` names the system a part waits on (null: built now). `SYSTEMS` says which are built; `rankPerks(rank)` folds
  the live parts' effects of every rank reached, a later rank's value replacing an earlier one's (Major's 20%
  replacing Sergeant's 10%). Switching a waiting part on is one line in `SYSTEMS` plus reading its effect where it
  applies: that is the seam.
- `shipStats` carries `rank` and `perks` for the side flown (none unaligned), so the sim, the look and the dock read
  them from the ship record; `routeCards(run, perks)` takes them from the caller.
- Built now: rank 1 (ally elite odds), rank 2 and 5's discount (landing factor), rank 6's dress paint and marking
  (`wornPalette`'s dress, `playerLook`), rank 7 (an extra route card in your own territory, its own stream).
- Waiting: rank 3, 4, 8, 9, 10 (squadron, pilots, capital fighters, bombers, rivals), rank 5's no flat fee (landing
  PR 2's ship change: not on main), rank 6's squads a tier better.

## Steps (test first each)

1. `ranks.js`: table, titles, thresholds, `rankPerks`, `standingText` ("Captain · 104 standing · Major at 150").
2. `shipStats` rank and perks; save test (old standing reads its rank, nothing to migrate).
3. Rank 1: `planWing` takes the perk's lift; harness models the elite share of a front line's wing (measured).
4. Rank 2/5: landing prices.
5. Rank 6: dress palette and marking part.
6. Rank 7: route card.
7. UI: dock foot title, side-choice screen, Shop Side section ladder, run summary promotion.
8. Harness bands at every rank, both sides. CHANGELOG, spec Built section, review, merge.
