# Boss odds PR 2: planet flow variants (plan)

Spec: `docs/superpowers/specs/2026-12-07-boss-odds-design.md` §4–§7. Branch `planet-flow`. Tier: full.

## Steps (each test seen failing first)

1. **The draw** (`src/sim/run.js`): `PLANET_STRAIGHT_DOWN = 0.25`, `PLANET_WAVES = { 1: 0.5, 2: 0.3, 3: 0.2 }`.
   `withBossOdds` draws, on each planet card's own `boss odds` stream after its boss draw, straight down and then a
   wave count (both always drawn, so the stream never shifts), capped at `waveCount(level) - 1` (the card's curve
   place). `spaceWaves` on every card (null off a planet). A planet card no longer keeps its boss (PR 1's overrule
   lifted); the streak rule still applies. Ruling: a card whose twist needs a space wave (elite, bounty, ambush) never
   opens straight down (it flies its drawn waves).
   Tests: `tests/planetflow.test.js` (odds, cap, stream, twist rule, overrule lifted), `tests/bossodds.test.js`.
2. **Plumbing**: `waveCount(s, { spaceWaves })`; `planWaves({ spaceWaves })`; `run.spaceWaves` (createRun null,
   advanceRun from the card); `sectorOptions` carries it (`?? 1` on a planet run made without it).
3. **The sim** (`src/sim/world.js`): straight down (`spaceWaves` 0): `phase: 'descend'` from the start, placed at
   enterOrbit's spot facing along the planet's limb. A boss-less planet sector (`sim.endsOnSurface`): on its surface
   the ceiling is a boundary for the player (as the square's edge), no leaving by it; the last ground target down (or
   no targets at all) clears it: `payClear(0, null)`, the supply drop, a gate in the air (`gateRoom`/`findGateSpot`
   learn the surface: inside the square by GATE_EDGE, clear of the ground and under the ceiling by the gate's margin).
   Tests: `tests/planetflow.test.js` (sim), `tests/planetsector.test.js` (a boss-less sector flown leg by leg).
4. **What the player reads**: route card planet line (`· STRAIGHT DOWN`, `· n WAVE(S), THEN DOWN`), boss-less planet
   line `NO BOSS · ENDS ON THE SURFACE` with its own icon; HUD arrival (`CLEAR n WAVES, THEN DESCEND`, `DESCEND`,
   `NO BOSS`), the descent marker's shut label by wave count, the surface phase line (no `CLIMB TO ORBIT`, the ceiling
   warning, `GATE OPEN`). Tests: `tests/routemodel.test.js`, `tests/hud*.test.js`.
5. **Debug L**: keeps the sector's boss (or none): a boss sector climbs to its orbit boss, a boss-less one ends on the
   surface. Help line updated.
6. **Harness**: `sectorWaves` reads `held.spaceWaves`; a curve test: every planet sector's space waves (each count to
   the cap) under the same sector's ordinary waves (boss-less and the boss sector's waves alone), kill time and
   attrition, stock and maxed, reference and the sides. No band touched.
7. Docs: changes fragment, verify-checklist lines, spec Built, roadmap line. Full suite, review (opus), rebase, PR.
