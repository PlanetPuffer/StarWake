# The Arsenal: its hull in the game, and the rules of its doors

PRs 3 and part of 4 of `docs/superpowers/specs/2026-12-24-arsenal-boss-design.md` (§13), on the Dreadnought's means (`gen/warships`, `render/warshipview.js`,
`sim/breakup.js`).

1. **The rules**, `src/sim/launchdoors.js`, pure: which frame opens and when, its missiles out one by one, the cap of 24, the jammed doors, the reload hatch,
   what a blown frame tears, and when the deck guns fire singly or together. Tests: `launchdoors`.
2. **The hull the sim flies**: `arsenalPlan()` beside the drawing (solids, mounts one to a fitting, a mouth for every missile, where it breaks); a break drawn
   where it is cut; it is drawn a section at a time. Parts `frame`, `hatch`, `rockets` in `gen/warships/parts.js`; a twin gun sized by its mount. Tests: `arsenalhull`.
3. **The boss**: its role, phases, course, pay, weight 0, first sector, name, colour, points; a shut frame is hull (`boss.js` `isShut`). Tests: `arsenalboss`, and the
   older ones that count the bosses.
4. **The view**: `warshipview.js` shows its doors by `ai.doors`, wears its own scars, breaks in two.
5. **To meet it**: a debug key, two shot scenarios.
6. **Words**: its parts' names, and where the odd bosses are found.
7. Not here: `world.js`'s part of PR 4 (launching, the tear), as three open branches change that file.
8. Measure, pictures, review, PR.
