# The new dropships and the stalkers in the attack

Spec: `../specs/2026-12-25-home-planet-design.md` §4 and its Built notes. Models: `shipkit/dropships.js`, `stalkers.js`, `stalkerleap.js`.

1. **The dropships in the fight.** `planLander` (45 big, foot 17, its own guns' mounts), drawn as raider `lander` (kit scale 4, worn). `sim/lander.js`: how far it
   is open (`act`), its solids flying or open, what is shot off it. `dropships.js` lets a fight's own ship stand open till its load is out. The load is planned
   as it is sent, seen aboard, and drives out by the hold's way to its lane.
2. **What comes off it**: guns, engines or fans, jaws, deck; the deck in flight takes the load.
3. **The stalker**: a load of its own from sector 7, its walk, its leap, what hits it when, what it goes for inside.
4. **Measures**: `basebands*`, base alone, three pilots at 5, 8, 12, 14, `gpuframe`, `heat`, `simtrace`.
5. The film, the documents, the review, the PR.

## Where it stands after the dropships

Steps 1 and 2 are built, drawn, tested and measured (the spec's Built note). `heat` stalled and was not read.

**Then the stalker (step 3)**, and its part of 4 and 5. Measure with many seeds: what comes in an attack is drawn by its seed, so 120 fights over ten ships are four attacks (`npm run remote -- basefight`).
