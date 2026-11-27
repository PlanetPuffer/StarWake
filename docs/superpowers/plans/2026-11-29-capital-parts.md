# Capital ships PR 2: parts, crippling and the raid sector

Spec: `docs/superpowers/specs/2026-11-26-capital-ships-design.md` §1 (parts, crippled), §2 (the raid sector), §4.
Built test-first, each step's tests seen failing first.

Naming: the rogue raid already owns "raid" in the code (`RAID_FROM`, `e.raid`), so the raid sector is the **capital
raid** there (`CAPITAL_RAID_FROM`, a card's `capital`, the run's `capitalRaids`).

1. **The part mounts** (`src/gen/capitalplan.js`): `MERIDIAN.parts`, each `{ kind, pos, normal, section, ... }`: the 36
   point-defence mounts as `pdturret` (each naming its `mount`), the 8 hangar slots as `bay` (each its `bay` index),
   the 3 nozzles as `engine`, and 6 ring shield `emitter`s (two a ring, on its outer face abeam). Sections fore / mid /
   aft by z. `bossParts` reads a plan's `parts` before its `mounts` (a capital's `mounts` are its guns, drawn).
   New roles in `ai.js` ROLE_STATS, `shipplan.js` designs (reusing the turret, hangar, vent and pylon designs) and
   `world.js` POINTS.
2. **Parts on a capital** (`world.js`): `warpCapital(..., { parts: true })` pins them on (`addPart`, fenced, its side),
   the turrets fire typed by the side (`fireOf`), the ring shield (`hurt`), engines scale its drive (`capital.js`),
   and the crippled rule (`src/sim/capitalraid.js` `crippled`): its guns silent, launching nothing, drifting, rolling.
3. **Fighters** (`capitalraid.js` numbers and the complement plan; `world.js` the flying): an escort warps in with it,
   bays launch groups through the fight under the field cap, a fighter of its below `RETREAT_AT` hull flies back into
   its nearest standing bay, is repaired over `REPAIR_TIME` and relaunched; a destroyed bay launches nothing, recovers
   nothing, and the fighters in it are lost.
4. **The capital raid sector** (`run.js` cards and run, `world.js` director): from `CAPITAL_RAID_FROM`, rival space held
   by a side with a capital (`CAPITALS`), on its own stream, at most `CAPITAL_RAIDS_MOST` a run; no waves, the capital
   warps in as the sector opens; crippling it clears the sector; pay (`bosspay.js` `capitalPay`), mastery and standing.
5. **Landing**: a destroyed bay takes no one in.
6. **The look and the words**: the turrets drawn instanced; a crippled look; HUD readout and messages; the route card;
   the Encounters entry; debug key Shift+Z.
7. **The harness** (`tests/curvekit.js` `raidCost`, `tests/curve.test.js`) and the budget (`tests/capitalperf.test.js`).
8. Docs: the spec's Built section, CHANGELOG, backlog.
