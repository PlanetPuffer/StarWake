# Side abilities, the rest of each ladder: implementation plan

**Goal:** finish §5 of the sides design: the remaining three abilities of each side's ladder, at standing ranks 3, 4
and 5, on the pattern #155 set (an `ITEMS` entry of kind `'ability'`, its runtime in `abilities.js` and `world.js`
`stepAbility`, its look and sound, its harness model, its tests).

- Compact: aegis bubble (rank 3), call Needles (rank 4), barrier (rank 5).
- Hegemony: ram prow (rank 3), call Talons (rank 4), siege lock (rank 5).

**Rulings up front:**
- No swap. The two calls are side-built fighters with a set job, unlike the Wing beacon's wingmen (who fight on their
  own judgement): the Needles are a point-defence screen in close formation, the Talons strike only what you target.
- Prices continue #155's ladder: rank 3 at 900, rank 4 at 1,100, rank 5 at 1,300.
- The gunned floor binds the Compact (0.913× with no ability, floor 0.9×): each Compact ability is tuned to about
  1.3% on the pilot, and its weight goes where the harness does not count it (the wing, the freighter). The
  Hegemony's are tuned to about 3.5%, as its first three. Rung parity within 5%, as #155 measured it.

**Architecture:**
- Catalogue: six items in `arsenal.js`; prices in `progress.js`.
- Rules (pure) in `abilities.js`: the aegis's soak, the barrier's crossing test, the ram's hold rule (a new
  `holdRefusal`, which `clampRefusal` now calls; its own shape unchanged), siege lock's gun boost and its end on a
  fresh thrust.
- World (`world.js`): `stepAbility` dispatches each start; a few local hooks: the bubble in `hurt` and `drain`, the
  wall after the shots move, the ram in a step after contact, the anchor after the player flies, the gun boost in
  `primaryBoost`.
- Fighters: wingmen with a `job` (`'screen'` or `'strike'`) and a `gun`; `wing.js` gains the job's mind (a few lines
  in `think`), `world.js` builds them in their side's kit (`planSideShip`) and paint, from their own stream, and warps
  them out when the ability ends; `run.js` `foldLeg` carries the job across legs.
- Harness: `curvekit.js` `abilityEffect` models each; `curve.test.js`'s ability bands and rung parity run over the
  whole ladders unchanged.

## Tasks

1. Catalogue and sale (`tests/abilities.test.js`): six rungs per side, ranks 1, 1, 2, 3, 4, 5; prices.
2. Runtime, one ability at a time, test first (`tests/abilitiessim.test.js`, a new `tests/abilitiessim2.test.js`).
3. HUD icons, refusals, loadout rows, sounds, looks (`tests/abilityui.test.js`, `tests/lines.test.js`).
4. Harness model and tuning (`tests/curvekit.js`, `tests/curve.test.js`).
5. Spec Built section, CHANGELOG, backlog; review; PR; merge.
