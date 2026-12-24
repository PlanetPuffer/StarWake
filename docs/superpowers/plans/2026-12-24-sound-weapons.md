# Plan: weapons and hits (sound design PR 2)

Spec: `docs/superpowers/specs/2026-12-23-sound-design.md` §4, §7, §8.

1. `world.js` tells the events more, and nothing else: `shot.kind`, `hit.cls`, `missile.weapon`, the caller's `side` on
   `bossWarning` and `lastStand`; the event list gains what it missed. Proof: `simtrace.mjs` against the base.
2. The page's recipes move to the game, one file a subject: `weapons.js` (your weapons and powers), `fight.js`, `silent.js`,
   `dock.js` (only `refused`), `tunes.js`; `tells.js` reads each tell's length from the sim's numbers. The page imports them.
3. `sheet.js` numbers by level and by argument; `audio.js` holds the lance's charge and the carbine's hum.
4. `main.js` routes every event to its sound; what stays silent has its reason in `silent.js` `QUIET`.
Tests: `tests/soundevents.test.js` (new), `audio.test.js`, `mix.test.js`.
