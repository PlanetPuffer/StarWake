# Plan: the Switchblade

Spec: `docs/superpowers/specs/2026-12-23-switchblade-design.md`, both of its PRs. Its shape is
`docs/mockups/switchblade/`; the prototype on `switchblade-sim` is read, not merged.

1. `sim/swing.js`: the rule that opens and folds the wings, and what they make of a number. `progress.js`: the ship, its
   trait's two stances, Hinges, the perks, the price behind the Prism, `shipStats().wings`; the six ships pilots are given
   become a list of their own.
2. `world.js`, the few places the spec names: flight numbers, weapons, damage taken, what a shot meets (`hitRadius`), the
   wings stepped after the player has flown. `flight.js`: a brake of the ship's own. `pivots.js`: a gun rides its wing.
3. The difficulty model: `tests/tools/switchblade.mjs` measures what swinging is worth in scripted hands; `curvekit.js`
   takes the share; hull and shield are tuned until every band and the parity hold, for each side and each perk choice.
4. The look: `gen/shipkit/switchblade.js` from the drawing, its plan in `shipplan.js`; the wings the kit draws stand where
   the sim's do; muzzles, flesh, wreck, far version; the shake and the two sounds.
5. The dock: folded and open side by side on its card, in the shop and the loadout.
6. Docs, the shot scenario, pictures.

Tests: `tests/swing.test.js` (rule, record, sim), `tests/switchbladelook.test.js`, and its rows in `curve`, `shop`,
`dock`, `kitgame` and the rest.
