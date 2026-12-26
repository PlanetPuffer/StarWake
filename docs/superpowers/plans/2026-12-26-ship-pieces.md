# Pieces that come off the gunboat and the missile frigate

Spec: `docs/superpowers/specs/2026-12-23-enemy-looks-design.md` ("Pieces that come off", build step 3).

1. `tests/pieces.test.js` first, each rule seen failing: the hull takes the same; the rear quarter finds the near engine, ahead
   the hull; the turn, the drift; a silent gun and rack; who has none; the same seed, the same fight; every piece is drawn.
2. `src/sim/pieces.js`; in `world.js` the ship made, `hurt`, the two shots; the flight figures in `ai.js` `flightOf`; the
   tendril's `gunOn`. The event `pieceOff`.
3. The look: the part goes from both versions, a chunk cut from what was drawn, the stump's sparks and smoke, the lean. The sound,
   the field guide's lines.
4. Measured (`tests/tools/pieces.mjs`, `killtime`, `bossfights`, the bands, `fleetwar`), long sets by `npm run remote`; `simtrace` without either ship.
5. The review, the film, the PR.
