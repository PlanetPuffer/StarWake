# The Encounters tab under sides: plan

Spec: `docs/superpowers/specs/2026-11-26-encounters-sides-design.md`. One PR, branch `encounters-sides`. Minor.

## Shape

- **The catalogue keeps its kinds.** `ENCOUNTER_SECTIONS` (Ships, Machines, Creatures, Satellites, Ground, Bosses,
  Capital ships) stays the list of types: the show stages by kind, and parallel builds add their entries there.
- **Pages are a view over it** (`src/sim/encounterpages.js`, UI-only): one page per side in `SIM_SIDES` order
  (Compact, Hegemony, Rogues, the Bloom), each holding every type that side builds, grouped by kind; then one page for
  each kind that no side builds (Satellites, Ground, Bosses, Capital ships). Who builds what is one rule,
  `buildersOf(role)` (sidekits.js): a side-unique role its own side (`OWN_SIDE`, so the skimmer slots in by being
  listed there), a shared role (`SIDE_ROLES`) every raider side, a creature the Bloom.
- **Each side's page opens with the side**: `sideCopy(side)` in sides.js, the playable sides' `SIDES` copy and the
  NPC sides' (`NPC_SIDES`), each with a `counter` line (the counter loop).
- **Pages carry a `kind`** (`'roster'` today); war PR 2's Pilots page is one more page per side, its own kind, after
  that side's roster page.
- **The record by side**: `sideDefeats` (`{ [side]: { [role]: n } }`) beside `defeated`, counted for the shared roles
  only (the types more than one side builds); merged from older saves as empty; carried through world, run, main and
  the dock like `defeated`.
- **Variants by side**: `encounterVariants(id, elites, side)`; a shared role's variants are its side's design (and
  its elites once met). `designLooks(role, side)`, `planRole(rng, role, side)`.
- **The show** stages a variant for its side (`raiders: variant.side`); the stand-in flies unaligned against its own
  side. The escorts (a dart pack, a gunboat) fly for the same side.
- **Deleted**: the shared roles' own designs in `shipplan.js` (dart, strafer, rammer, sniper, minelayer, frigate,
  shield drone, gunboat, pulse drone, scavenger, buzzsaw) and their helpers left unused; world.js's bare-sim path in
  `addEnemy`. Tests that planned them move onto the side looks.

## Steps (test first, each seen failing)

1. sides.js copy (`NPC_SIDES`, `counter`, `SIM_SIDES`, `sideCopy`); test.
2. `buildersOf`, `planRole(rng, role, side)`; tests.
3. `encounterpages.js`; tests (every id on a page, order, side-only roles on their side, the Bloom's creatures).
4. Variants by side; tests moved.
5. The record: world counts `sideDefeats`, run/main/progress carry and merge it; tests.
6. Show by side; tests (every page entry stages and acts).
7. Delete the own designs and the bare path; move the tests (gunboat domes, pivots, thrusters, hardware...).
8. The dock: page bar, side intro, per-side counts; dock DOM tests (keyboard and screen reader).
9. CHANGELOG, spec Built section, backlog, roadmap; browser check on port 5222; review; merge.
