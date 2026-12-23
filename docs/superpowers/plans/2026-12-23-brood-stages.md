# Brood stages that count

The fault: the waves were sized by the number of creatures flying alone (`BROOD_WAVE`), so one size had to suit
hatchlings and elders, and `STAGE_FIRE` was flattened to 0.86 / 0.9 / 0.94 to fit inside the bands.

1. `broodWave(stages)` in `src/sim/brood.js`: the number's size, plus what the stages are worth. `world.js` and the
   model (`tests/curvekit.js`, whose creature fire now follows `STAGE_FIRE`) both use it.
2. `STAGE_FIRE` 0.86 / 1 / 1.22: hatchlings as they were.
3. Wave sizes by stage from the bands' margins (`tests/tools/broodmargins.mjs`).
4. Feeding measured flight by flight, before and after (`tests/tools/broodfeed.mjs`).
