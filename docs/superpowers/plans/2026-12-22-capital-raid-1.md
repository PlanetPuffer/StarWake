# Capital raid PR 1: parts, sections, steps

Spec: `../specs/2026-12-21-capital-raid-design.md` §9 PR 1 (with §2, the parts of §6 and §7 it names). Tier: full.

1. `tests/tools/raid.mjs` (§1's script) and `tests/tools/coverlanded.mjs`, run on the old `src` first for the "before".
2. Plans (`gen/capitalplan.js`): 18 / 12 small guns with a 15 degree dead cone, 4 batteries of two doors, nodes,
   coolant lines, sections, twins, each plan's own fire intervals. Roles, radii, designs, pay weights, facts.
3. Rules (`sim/capitalraid.js`, pure): sections and steps, `crippled`, `settle`, `open`, the engaged section's job.
4. Sim: twins burn, a node silences, a fallen section slows and rolls the ship, shells burst, pay split, bombers.
5. `raidLine` tells the job. `targetable` asks `open`.
6. Bands: curve model of the raid, `COVER_LANDED` (tune `COVER_EVERY`), battle model, fleet perf.
