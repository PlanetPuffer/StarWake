# Bloom descent PR 2: a Bloom pilot's own ground

Design: `../specs/2026-12-07-bloom-descent-design.md`, §2. Tier: full.

1. Cards: a Bloom pilot's planet card can be a home sector (`sectormix.js homeMix`, `run.js`), on the card's own
   stream; its planet is the alien world (`territory.js alienWorld`, the one rule every `planSector` caller asks).
2. `src/sim/landingforce.js`: the plan (nests, spitters, landings by sector) and the stepper: dropships glide in, land,
   set down a beachhead and take off to fight; burners' fire spreads over the ground; nests burn and hatch. World hooks:
   build it, step it, tell it who died. Two roles, `dropship` and `burner` (`ai.js`).
3. The ground: `planSites` stands the nests and spitters where it stood hives and flak, on your side.
4. Shipplan designs for both; the burnt ground in the terrain's shader (home ground only); flames; ally marks.
5. HUD goal line, steps, markers, radar, messages, route card, sound, encounter pages, a debug key.
6. Harness: `landingWaves` in `curvekit.js`, held to the bands by every brood and ability.
7. `simtrace` against main, shot scenario, `gpuframe` scene, docs.

Tests first: `tests/bloomground.test.js`.
