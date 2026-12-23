# Fleet war build 4: an enemy that competes

Spec: `docs/superpowers/specs/2026-12-21-fleet-war-design.md` §7, §8, §10, §11 (build table row 4).

1. `src/sim/enemysquad.js`: the squadron's numbers and pure rules (who, tier, leader, elites, strikers, a striker's
   quarry). Test first: `tests/enemysquad.test.js`.
2. `src/sim/world.js`: arrival at 1:00 with one hail, strikers on your capital's parts, a named pilot's fire breaks
   parts, home when hurt and back in 20 s (the docking your allies use), no nerve and no quarter, downed once.
3. The war counts the battle once: `campaign.js downedByYou`, `pilots.js settlePilots`.
4. Fleet fighters jamming on their capital's hull: one fly-into-bay routine for allies, fighters and rivals.
5. Tune in §8's order with `tests/tools/fleetwar.mjs`, tuned seeds and fresh ones; unaided band beside it.
6. `tests/battlemodel.test.js`: "best play wins by more" becomes a sample of the win-rate bands.
7. Docs, pictures, review, re-measure, PR (not merged).
