# Story PR 5: "The split", chapter 3 (plan, paused)

Paused 27 December 2026: the owner is looking again at how each chapter shows itself in the game. The chapter is not out
(`CHAPTERS_OUT` is 2), so nothing of it is met in play yet. Spec: `docs/superpowers/specs/2026-12-23-starwake-story-design.md`.

| Step | What | State |
|---|---|---|
| 1 | The sector in the sim: two couriers parting ahead of you, one clock, one stopped is a win, losing costs nothing (`sim/split.js`, the intercept's director in `world.js`) | flies; no tests of its own yet |
| 2 | Its card's entry (`sim/storycard.js`), from sector 5 | in, never dealt while the chapter is not out |
| 3 | Who can stop both, by stock ship: `tests/tools/couriers.mjs` | measured, below |
| 4 | Its words, the card's picture and lines, the HUD's second mark and the radar's, both navies' call | not begun |
| 5 | A mate sent after one courier keeps to it past their roam | not begun |
| 6 | The two oldest wrecks and their light, the radio's lines, the shipwright's tag | not begun |

Stock ships in open space, a stand-in on target half the time, 12 flights each (6 for a navy, 6 for no side; sectors 5 and 12),
two ways of 1,100 parting 75 degrees to either side, from 550 behind: every ship won 12 of 12 and stopped both 12 of 12; the
second went down at 39 s (Wayfarer), 52 s (Ironclad) and 57 s (Mattock) of 75, the latest at 66 s. On target a quarter of the
time all still won, and both were stopped by the Wayfarer 12, the Ironclad 4 and the Mattock 3 times of 12. The other ships
are not measured with these ways. An intercept's one courier, flown the same: 12 of 12, down at 16 to 20 s.
