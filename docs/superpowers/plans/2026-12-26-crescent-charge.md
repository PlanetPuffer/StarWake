# Plan: the Crescent's own brood, and its charge

The owner: "Add another thing to the Crescent. If no wrecks are nearby, make it so it creates the bloom creatures straight from its back - pack of 3
at a time. Also make it have this sequence where it turns to face us, both peaks shoot a beam together and it goes for us."

1. **The brood** (`sim/crescentbrood.js`): a wreck in reach always comes first; with none for a few seconds the gate opens and three small creatures
   come out one behind another. A rest between packs, few alive at once, little pay and then none. Tests: when, how many, in the gate, the gate gone.
2. **The charge** (`sim/crescentcharge.js`): it turns on its mark, winds up, runs behind two beams that meet ahead of it, and lies spent. Beams fixed to
   the ship. Tests: what burns and what does not, who breaks aside in time, a peak off, an engine off, bodies in its way, squadmates.
3. **Peaks and engines as parts** that are shot off, in the model, the plan and the fight.
4. **Seen and heard:** `render/crescentbeams.js`, the light along the horns, the gate, the lids; six sounds; one warning in the middle.
5. **Balance:** `crescentfight` before and after (60 fights a cell, every ship), `incursion`, the curve files. What it adds comes out of its fire and
   its wave, never out of a band.
6. `modelcheck`, `gpuframe`, the timing tests, the review, film and sheet, the PR.
