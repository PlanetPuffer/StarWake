# The Crescent fights back: plan

The owner: "Crescent is good as it is, but it can't really defend itself right? Should we add some defenses to it." How it looks, how it
hauls and what comes out of its stern stay. Design: `docs/superpowers/specs/2026-12-24-cruisers-design.md`, build 5.

1. **Spitters:** four more, one on each flank of each horn between its two winches, beside the two at the stern. All six turn on whoever they
   are on, in the picture too, and fire only where their own hull leaves them a line. Tests: what bears where, a side opened by shooting two off.
2. **Thorns:** nine on the inner edge of each horn. The edge lights from root to tip, holds, and throws them in a flat row that closes on
   whom it went for; a horn with both winches off is silent. `sim/crescentthorns.js`. Tests: warning and shot name the same target, out of its
   plane is safe, a dead horn is silent, no spot near it safe for a minute.
3. **Seen and heard:** the thorns in the model (they light, go and grow back), the light along the edge, two sounds, the guide's page.
4. **Balance:** `crescentfight` before and after (60 fights a cell, both navies, every ship once), the model's row for it in `tests/curvekit.js`.
   What it adds comes out of its wave or its raiders.
5. `modelcheck`, `thrusters`, the timing tests, `gpuframe`, the review, film and sheet, the PR.
