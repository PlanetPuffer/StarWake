# The dropships' shields at Cairn: plan

Spec: `docs/superpowers/specs/2026-12-25-home-planet-design.md`, §4 and §13 "The dropships' shields, and a base that holds by itself".

1. `basefight.mjs` tells how many dropships land, and who shot down the rest and how far down; `--wing`. The figures before.
2. `sim/lander.js`: a shield that never recharges and fails for good, shot through or as the hold opens; its event. Tests: `landers.test.js`.
3. `render/shieldshell.js` out of `stormbubble.js`, `render/landershield.js`; its sound; a frame's cost.
4. Numbers, swept on GitHub (`npm run remote -- basefight --set`): shield, count, vehicles, the base's guns. Wanted: landed, usual base, average pilot half to
   two thirds; the free guns the weakest by far; each step of the base worth its price; everything built without ships wins half alone; the usual base's limits as they were.
5. What moves with it: `forceAt`, who of two vehicles goes first, the limits' tests the owner changed.
6. Film, spec, changelog, checklist, review, PR.
