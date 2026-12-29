# The Storm Fort's new attacks: plan

Design: `docs/superpowers/specs/2026-12-25-storm-fort-design.md`, §8.

1. **Thunderhead**: `src/sim/stormcloud.js` (its clock, the ways it lays, what they strike), begun and rested after by
   `stormfortfight.js`; `src/render/stormcloud.js` (the cloud), its ways and lightning in `stormlight.js`; sounds; a film for the owner.
2. **Chain lightning**: `src/sim/stormchain.js` (what it runs through: ships, small rocks, a big one that earths it), its gas and lightning in
   `stormlight.js`, sounds, comms.
3. **The rounds**: the wall and the surge from stage 1; stage 2 brings the chain and the balls; stage 3 the Thunderhead and the pairs. `ROUNDS`,
   the bar's names, the guide.
4. **Figures**: `tests/tools/stormfight.mjs`, `bossfights.mjs stormfort`; `tests/fightkit.js`'s ace gets off a chain and out of the cloud's ways.
   Every attack seen in a fully upgraded fight at sector 12. No band loosened.
5. Film of all of it, fresh review, `changes/`, `docs/verify/`, the PR.
