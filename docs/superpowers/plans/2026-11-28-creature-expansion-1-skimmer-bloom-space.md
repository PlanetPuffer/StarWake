# Creature expansion, PR 1: the skimmer and Bloom space (§3, §4)

> **Superseded in part.** The owner moved fusions into this PR, the skimmer's debug key is Shift+F (Shift+' is the
> Reaver's, Shift+U the Tether's), a border's Bloom groups are skimmer shoals or fusions, and Bloom space is off the route. The spec's
> "Built: PR 1" section records what was built.

Spec: `docs/superpowers/specs/2026-11-26-creature-expansion-design.md`, built on sides PR 3 (territory) and creature
PRs 7 and 8 (the creatures hunt).

## Steps (each test-first)

1. **The skimmer** (`ai.js`): `ROLE_STATS.skimmer` (creature class, soft, fast, a bolt gun), in `PREY_ROLES`, flying
   the dart's behaviour from its own flight numbers (the dart's code reads its role's flight). Its fire is the
   Bloom's, acid (`fireKind`). `POINTS`, a manta design (`shipplan.js`) with aqua veins (a `vein` material in
   `render/ships.js`), type colour red (it shoots bolts). It arrives in shoals: `spawnGroup` packs a skimmer group by
   its count as it packs darts (`packOf` in `run.js`: darts DART_PACK, skimmers SKIMMER_SHOAL).
2. **Encounters**: the Creatures section lists it, its facts and tip, found in Bloom space; every creature's places
   gain Bloom space. Debug key Shift+' spawns a shoal.
3. **Bloom territory** (`territory.js`): for a pilot of a side, rival 2 is the Bloom from `BLOOM_FROM` (3); before it
   the slot is open space as now. A border is rival 1 and the Bloom. Unaligned is unchanged. `bloomHeld`, `BLOOM_FIELD`
   room, and `raiderSide` (who builds raider roles: the Bloom builds none until fusions, so the rogues).
4. **Bloom waves** (`run.js` `planWaves`): in Bloom-held space the mix is the Bloom's (`bloomMix`: skimmers, the
   fusions' slot left for PR 2, and all seven creatures whatever the field, each from its sector, the mix shift growing
   the creatures out of the skimmers), waves `BLOOM_BODIES` times as large by weight, split unevenly over the sector
   (`BLOOM_SWING`), skimmer shoals of uneven size, groups marked `clump` to arrive together (the director's
   `CLUMP_GAP`). On a border with the Bloom, a group drawn for the Bloom is a Bloom group of the same weight. The ace's
   role comes from the raiders' mix.
5. **The alien world** (`scene.js`): `planSector`'s `alien` option makes the descent planet alien; `ALIEN_ODDS` and
   `ALIEN_FROM` go. The route card, the run's surface and the sim pass it from the territory. The surface's fliers in
   Bloom space are the Bloom's mix.
6. **UI**: route card "BLOOM SPACE · SOLO", "BORDER · HEGEMONY AND BLOOM"; the HUD's territory wording.
7. **Harness** (`tests/curvekit.js`, `tests/curve.test.js`): the skimmer's threat, bolts; every territory a pilot meets
   includes Bloom space and the Bloom border. Re-measure: refit parity over the map, the gunned floors, the mix band,
   `PREY_YOU`. Measure `onYou` in the sim if it fits.
8. Spec Built section, CHANGELOG, README debug keys, backlog; review; merge.
