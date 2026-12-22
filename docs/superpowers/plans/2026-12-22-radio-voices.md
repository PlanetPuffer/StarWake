# Voices for the squad (radio voices spec, PR 1)

1. `src/sim/voices/lines.js`: the approved squad lines by call and voice (any, habit, temper, background), each with
   the facts it needs; `calls.js`-style numbers stay in `radio.js`. The lines of PRs 2 to 5 stay in the appendix.
2. `src/sim/voices/facts.js`: one predicate a fact, read from the sim, the speaker and the call, asked only as a line
   is about to be spoken. `background.js`: a background from the pilot's seed.
3. `src/sim/voices/heard.js`: the memory string (`progress.heard`), four characters a line, `|` between runs.
4. `src/sim/radio.js`: the selection (§2.3): turns, not twice in a run, unheard first, small talk quiet, the caps.
5. `run.js` carries what was heard across sectors, legs and the bank; `pilots.js` keeps `last`; `squadron.js` passes a
   mate's seed, kills, runs with you and `last` into the sim.
6. `world.js`, small: one arrival a wing, a wave, you down the one on a mate, your third in 15 s, your hull under a
   third, a boss in and down.
7. `tests/tools/radiorepeat.mjs` with its recordings, and `tests/tools/radiorun.mjs`, which flies whole runs and prints
   what was said. The held test: no repeat inside a run, at most 60 in ten ordinary runs.
8. Look at the log (shot scenario `radio`), read three runs, review, full suite.
