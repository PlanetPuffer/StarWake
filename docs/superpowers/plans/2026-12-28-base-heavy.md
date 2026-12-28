# The shield vehicle at Cairn (base-heavy)

The half of the ground war's row 8 that waited: `docs/superpowers/specs/2026-12-26-ground-war-design.md`, section 7b and "Built".

1. **When it comes** (`baseattack.js` `shieldsAmong`): two of a siege's loads (an assault's too at first: that made it easier), never in the first wave nor where a stalker comes. On a fork of its own, so that every other fight stays the same.
2. **What it displaces**: a shield vehicle rides in the room of its squad's two tanks, before that squad's siege gun or flak tank (the second ruling: with one tank it made an attack easier).
3. **A place in either dropship** (`hold.places.heavy`, `placesIn`), one function for the sim and the drawing.
4. **Its lane** (`basevehicles.js`): 33 aside the way's middle, on the side with the most room, to a stop every tank gets past, clear of your outer guns. What it covers keeps 30 behind it and fires from there; it waits while that does.
5. **Your guns** (`foeOf`): whoever is behind a wall of light counts as three times as far off to one that shoots straight. A hit on the wall is worth to it what one on its vehicle is.
6. **Drawn** by the war's own walls (`render/walls.js`).
7. **Measured** against main on the same seeds: `basefight`, all of `baseband*`, `baseperf`, `gpuframe`; raids, sectors before 6, the strip and fleet battles identical.
