# The prison barge, part 2: her rocket drums

Spec: `docs/superpowers/specs/2026-12-29-prison-barge-design.md`, sections 3, 4 and 6; order in section 9.

1. `src/sim/bargerockets.js`, stepped from `stepBarge`: whose turn it is, the salvo, the refill, the corkscrew, the rockets in the air
   (steered while they wind, gone where they meet her own hull). `bargefight.js stepDrums` goes. Tests: `tests/bargerockets.test.js`.
2. The world: `bargeIo.send` puts a rocket in the ordnance pool; a missile's own `fuse` counts in what it goes off beside.
3. The drums drawn: the block turns a notch a rocket, a fired tube is empty (the `spent` dial), a filled one is full again. One mesh of
   rockets in flight, the very one that lay in the tube, with fins out; the ribbons of the Arsenal's missiles, wider, for their fire and smoke.
4. The corkscrew's way shown in the barge's own soft lines, before it comes and as it flies. Sounds, comms, wingmen's warnings.
5. Her hull at sector 8 to 60 s or under; `bossframes`, `gpuframe`; the film; the review.
