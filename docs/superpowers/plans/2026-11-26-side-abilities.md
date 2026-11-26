# Side abilities Implementation Plan

**Goal:** §5 of the sides design: a side-ability slot on every ship, on key X, holding one of the flown side's
unlocked abilities; six per playable side, one more opened at each standing rank (two at rank 1), each bought once
with credits after its rank and levelled like a module.

**Scope ruling (the brief's fallback):** twelve abilities, each with its runtime, its look, its harness model and its
tests, do not fit one PR at a finished standard. This PR builds the first three of each ladder (ranks 1 to 2):
Compact arc burst (swapped in for shield link: see the spec's Built section), phase blink, beam surge; Hegemony tractor clamp, armour surge, mortar strike. The rest (aegis
bubble, call Needles, barrier; ram prow, call Talons, siege lock) are named in the spec as remaining.

**Architecture:**
- Catalogue: the abilities are `ITEMS` of kind `'ability'`, each with `side` and `rank` (`arsenal.js`), so the
  item machinery (levels, unlock, `quote`'s side and rank refusals, `usable`, `mergeProgress`) serves them unchanged.
  `ABILITY_IDS`, `abilitiesOf(side)`; `SIDE_GEAR` keeps to gear (abilities are not gear).
- Loadout: `abilities: { [side]: item | null }`, one pick per playable side; the flown side's is the one equipped.
  So a pick for one side never overwrites another's, and switching back finds it (`mergeLoadout` keeps only each
  side's own abilities; `armedLoadout` arms only the flown side's, if usable).
- Runtime: `src/sim/abilities.js` (pure: the ability's state is a module's, via `modules.js`; its effects' rules as
  functions), wired into `world.js` at a few local points: arming, a step, the player's damage taken, the primary's
  shot, the shield's regen, and death. `stepModule` gains a `canStart` gate (a clamp with nothing to take).
- Input: `ABILITY_KEY` = KeyX. HUD: the ability's dial at the end of the module row, key X. Dock: a "Side ability"
  row in the loadout, picker from the flown side's usable abilities; Shop: a section per side, "… abilities", cards
  as gear's.
- Harness: `pilot(..., { ability })` and `armedCost` model each ability over its cycle (duration plus cooldown) as
  what it changes: damage taken, threat silenced, damage dealt, shield restored.

## Tasks

1. Catalogue, sale, arming, save (tests: `tests/abilities.test.js`): the six items; refusals; the per-side loadout
   pick and its merge; arming only the flown side's; an older save merges.
2. Runtime (tests: `tests/abilitiessim.test.js`): each ability in a quiet arena; the key; death ends it; refusal.
3. HUD, input, dock and shop (tests in `hud.test.js`, `hangar.test.js`, `dock.test.js`, `input.test.js`).
4. Harness (`tests/curvekit.js`, `tests/curve.test.js`): bands with each fitted, rung parity within 5%.
5. Look and sound (`render/actors.js`, `main.js`), spec Built, CHANGELOG, review, PR, merge.
