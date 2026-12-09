# Rival flights, PR 1: a flight of one

Spec: `docs/superpowers/specs/2026-12-08-rival-flights-design.md` §10 item 1 (§1, §2 the chance only, §3 one pilot,
§4, §8 terms/floor/rarity/war's pace, §9). Rulings go in the spec's Built section.

1. **Data** (test first, `tests/rivals.test.js`):
   - `kits.js`: `TIER_RANK` exported; a `rival` kit row (`RIVAL_KIT`: the ally kit less the lance and the penetrator),
     drawn by `planKit(rng, 'rival', …)` as a wingman's is.
   - `pilots.js`: `TIER_LEVEL` (rookie 1, regular 3, veteran 5; squadron.js `MATE_LEVEL` is it), `rivalKit(seed, tier)`
     on its own fork (`rival kit <tier>`), `rivalToughness(shipId, kit, tuning)` (the player's formula: SHIPS hull ×
     the Hull track at the tier's level, the kit's shield × SHIPS shield × Plating where the ship carries it),
     `rivalFlying(traits)` (a trait of 0.5 flies as a plain elite). `PILOT_HULL` and `kitFor` go (`kitOf` is the rival kit now) (MATE_HULL keeps
     its numbers in squadron.js).
   - `campaign.js castFor`: each pilot with `ship` (`mateShip`), `look`, the rival kit.
2. **The flight** (`seating.js` rewritten; `tests/flights.test.js`): `flightChance(s)`, `drawFlight(rng, s, pilots,
   waves)`: draws two numbers on the `flight` fork for every eligible sector; forced from ELITE_FROM once a run while a
   rival with a score is due; joins one pilot at the head of an ordinary group of their side, middle wave out.
   Rarity test over many seeds. `run.js`: `war.forced` once the forced flight has flown; `pilotsFor` passes it.
3. **The sim** (`tests/pilotsim.test.js` rewritten): `rival` role (`ROLE_STATS`, `POINTS`, `QUARRY_ROLES`), one
   shared builder for a named pilot's player ship (`addWingman` and the rival use it), the rival spawned with its
   group, its mind (`wing.js rivalThink`, the turned mind made to serve an enemy, on its own flying map), its fire
   (`RIVAL_FIRE`). The field's room +1 for a flight. Old seating paths deleted (`seatPilot`, ai.js `pilotControls`
   and the traits in the role behaviours, the tests built on them).
4. **Harness**: `curvekit.js` loses `cast`, `PILOT_THREAT`, the pilot ranks; gains the rival's toughness and threat by
   ship and tier and the floor (`tests/rivals.test.js`, measured in the sim, `tests/rivalkit.js` its duel). `curve.test.js` roster cases go.
   `warpace.test.js` re-measured with flights; retune `PILOT_PUSH` / `RECKONING` only if it fails (it did: the owner ruled a rival shot down counts for more, `MOVES.rivalDowned`).
   Dodging (the owner, 2026-12-08): `wing.js dodgeControls`, rivals only; toughness by tier `RIVAL_TOUGH`.
5. Perf tests, full suite, fresh Opus review, Built section, roadmap row, verify-checklist, `changes/rival-flights-1.md`.
