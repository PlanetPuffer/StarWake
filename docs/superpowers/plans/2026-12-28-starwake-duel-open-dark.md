# The Starwake's duel in open dark: the plan (step 1, first half)

Spec: `../specs/2026-12-27-starwake-boss-design.md`, "The Starwake, one on one". Behind a debug key; nothing of it is in any run.

1. `src/sim/starwakeguns.js`: the eighteen guns with an enemy's harm and pace, and which pair comes next. The guns themselves are the player's (`guns.js`, `weapons.js`, the world's `fireKit` and `fireSecondary`).
2. `src/sim/starwakeboost.js`: the reasons to boost, and the store. 3. `src/sim/starwakeanswers.js`: a list of answers, each with its own countdown, one gap for all.
4. `src/sim/starwakefight.js`: its mind and helm, the change of guns, the wake, the end for now. `world.js` only calls it.
5. The sector (`mix.kind` `starwake`), its key, HUD, comms and sound; the wake and the bare mounts drawn.
6. `tests/starwakekit.js` and `tests/tools/starwakefight.mjs`; `tests/starwakefight.test.js`, a test a rule.

Next PR: the ghost, the dash, the last pass, the ending, the other answers.
