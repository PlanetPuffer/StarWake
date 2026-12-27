# Plan: a battle capital's damaged parts heal

Spec: `docs/superpowers/specs/2026-12-21-fleet-war-design.md` ("Built: the parts heal"). Tier: full.

1. **The smallest version**, one share a second and one wait, both capitals (`src/sim/partsheal.js`, a call in `world.js` `stepBattle`); a part
   never heals past what it came with, nor from destroyed. `fleetwar --healed` counts the hull healed, by part.
2. **Measure** weak, average and strong hands, both sides, sector 8, on GitHub: off, slow, twice and four times as fast.
3. **The dials**, if the weak and average stay in their bands; then again on fresh seeds.
4. Tests first for the rule: waits, stops on a hit, never past full, never from destroyed, both ships, repairs as they were, not in raids.
5. **Shown**: the part's bar rises by itself; a few sparks (`render/capitalcrew.js`); one line in the comms, once a battle.
6. The fleet bands, `improvedwins`, `capitalperf`, `battleperf`, `simtrace` outside battles; the review; the docs.
