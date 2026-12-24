# Sound PR 5: boss and battle music

Spec: `docs/superpowers/specs/2026-12-23-sound-design.md` §3, "Decided", row 5 of §8. Tier: full. Stacked on `sound-four`.

- [ ] `src/audio/score.js`: the scenes as rows of data (the sector's own band, the three boss bands, the march) and
  `scoreAt`, `partOf`, `endingFor`. `music.js` keeps the keys and the sector's plan; its layers, notes and scheduler go.
- [ ] `src/audio/band.js`: the players, and what waits for the bar or the beat: a scene, a fill, an ending; your heart.
- [ ] `src/audio/conductor.js`: from the sim to the scene, once a frame: a boss's side and phase, a battle's act and who is
  winning, how it ended, your hull. No event of the sim's changes.
- [ ] `audio.js`: the old band out, `setScene`, `setHurt`, `endMusic`, `drumFill` in; an ending heard out over the summary.
- [ ] `main.js`: one line in `frame`, one in `finishRun`.
- [ ] The page plays the game's band and score; its own keep only what PR 6 brings and the take not chosen.
- [ ] Catalogue names, `soundcheck` rows, the reasons in `silent.js`, spec, changelog, checklist.
- [ ] Measure: loudness beside the page's samples, every hand-over for gaps and clicks, the budget, `--live`, heat.
- [ ] Two films; review; the suite on GitHub.
