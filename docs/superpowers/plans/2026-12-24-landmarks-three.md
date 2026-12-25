# Landmarks, third PR: the city and the alien world

Spec: `docs/superpowers/specs/2026-12-24-planet-fights-design.md`, section 4 and step 10. The last four: a great open bowl and a split
tower for the city, an empty shell and a stalk hung with bells for the alien world. Built as the first two PRs were.

1. `src/gen/relicscity.js` and `src/gen/relicsalien.js`: where each stands and what it is solid with. `src/gen/relickit.js` gains what
   the grown ones are made with: a map that bends a part drawn straight onto a line of its own (`bent`).
2. `src/gen/landmarks.js`: three kinds each. The two city ones keep to the streets: the bowl over a crossing, the tower in a block.
3. `src/gen/shipkit/relicscity.js` and `src/gen/shipkit/relicsalien.js` draw them. The city's take their planet's colours and are lit in a few long
   lines, not windows. The alien ones have ribs, bands and lines of growth in place of panels.
4. Tests: the solid tests of `tests/relics.test.js` with the four in them; on the streets; each drawn as often as the others, in a
   city of domes and rails too.
5. `npm run shot -- landmarks`, `gpuframe` scenes, `planetload`, all beside `origin/main`.
