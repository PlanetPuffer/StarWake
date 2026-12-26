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

Steps 1 and 2 are built, drawn, tested and measured. A good pilot in a stock ship is back where the old dropship had him (the spec's Built note: the side they came in from). **Open before the PR:**

- **The base alone at sector 8, everything built, destroys 58 of 100 in five minutes; the limit is 55** (96 fights, give or take 1.2; the old dropship 51). The new ones fire about 51 shots where the old fired 72, so the
  tower stands 11 s longer and the base's guns get more of them. The load out at once gives 56; `DROPSHIP_FIRE` 0.7 for 0.6 gives 53, and the stock ships at 5 stay at 90 won, 5 shot down (240 fights). To be ruled on.
- **`tests/baseperf.test.js` fails by its one seed**: that attack now fills at 326 s with seven dropships up, where it filled at 140 s with three. Over eight seeds a step costs 0.31 ms, 0.39 with the old dropship. To be ruled on.
- **Main has "Shoot pieces off gunboats and missile frigates" (#539)**, which meets this branch in `ai.js`, `world.js`, `wreckage.js` and `playership.js`: merge it with care, and keep one way of tearing a piece off, not two.
- `heat` stalled and was not read.

**Then the stalker (step 3)**, and its part of 4 and 5. Measure with many seeds: what comes in an attack is drawn by its seed, so 120 fights over ten ships are four attacks (`npm run remote -- basefight`).
