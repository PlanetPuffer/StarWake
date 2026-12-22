# Read the fight (fleet war build 1)

Spec: `docs/superpowers/specs/2026-12-21-fleet-war-design.md` §2. No balance change: nothing in `src/sim` that the
battle reads changes.

1. `src/sim/battlenext.js` (pure): which enemy part is `NEXT`, held steady. Test `tests/battlenext.test.js`.
2. `src/ui/hud.js`: the `NEXT` mark (the raid's marks), goal line and steps, `BROADSIDE ×n` on the bars, the closed words.
3. `src/ui/messages.js`: the three centre lines, the fight's news.
4. `world.js`: one line in `battleStatus` (each capital's gun scale and parts standing).
5. `tests/tools/readfight.mjs` (whole battles: how long `NEXT` stays, lines a minute, centre cards), a shot scenario.
