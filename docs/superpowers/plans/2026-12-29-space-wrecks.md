# Dead warships and dead satellites, redrawn

The owner's picks: the dead warships "torn open" (A), and all six dead satellites. Only the drawing changes: the balls they are hit by, the seeded
layout and what they do stay as they are.

1. `src/gen/shipkit/deadsatellites.js`: six kit models, where each one's light is, and the pieces it comes apart in. `src/gen/satellites.js` names them;
   the kind is still one draw of the seed.
2. `src/gen/shipkit/deadwarships.js`: a hull that fills its chain of balls, plated in its navy's paint, with wounds down to decks and rooms round
   a dark core; a plainer one for afar, and a stripped one. Drawn in small steps, as a Reaver strips one in a fight.
3. `src/render/satellites.js`, `src/render/wrecks.js`: one instanced mesh a kind, one near and one far mesh a warship. The old drawings go.
4. Tests: every triangle inside the balls, nothing hit far from what is drawn, nothing lit on a dead gun satellite, stripping spread over frames.
