# The bounty ace buffed: plan

Spec: `docs/superpowers/specs/2026-12-21-bounty-ace-design.md`. One PR, test-first, each step its own commit.

1. **The ace's duel.** `makeAce` split out of the world's `spawnPlanned` (as `makeElite` is), so the harness and the
   tests make an ace as the director does. `tests/rivalkit.js` `duel` flies an ace as it flies a rival (`aceOf`): one
   harness. Today's ace measured with it, against the spec's §1 table.
2. **The flying record.** `ship.flying` (`wing.js` `createFlying`: traits, habit, map, dodge, `hitAt`, `hurtBy`), moved
   off `ship.pilot`, carried by rivals, mates and aces; every reader moved with it. `ship.pilot` keeps who a named pilot
   is and their nerve (`broke`, `breakT`).
3. **The ace's skill.** `ACE_TRAIT` 0.8 and the `hunter` habit; `dodgeControls` over its controls inside `aiControls`,
   before a surface's pull-up and never while stunned.
4. **The truce.** No quarry pick (`pickQuarry`, `foeOf`) takes an ace, and no hostile NPC side's fire meets it
   (`enemyFoe`).
5. **Toughness, fire, kit.** `ACE_HULL` by role, `ACE_FIRE` in `kitGun`, `kits.js` `ACE_KIT` by the curve's sector, the
   second secondary drawn last.
6. **The bounty** `50 + 150 × sector`; `rescueFor` its own `50 + 50 × sector`.
7. **What the player sees.** `aceArrive` and its text, the opening note, Encounters, how-to-play, a shot scenario.
8. **The terms.** `ACE_FLOOR`, `ACE_CEILING`, `ACE_THREAT` in `curvekit.js`, held in `tests/aces.test.js`; tuned to about
   22 s at sector 4 rising to 34 at 12. `tests/tools/aceduel.mjs` prints the table and a bounty sector's cost.
9. Docs, the full suite, a fresh review, the PR.
