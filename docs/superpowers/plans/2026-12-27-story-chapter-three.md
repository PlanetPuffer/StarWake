# Chapter 3, the standoff: the plan

The design is `docs/superpowers/specs/2026-12-27-standoff-design.md`.

1. **The sector** (step 1): `sim/standoff.js` (how it lies, the strikes, anger, won and lost), its few lines in `world.js`, its card
   (`storycard.js`), the heat in the guns (`render/gunheat.js`), the comms, the status line and the edge arrow. Tests in
   `tests/standoff.test.js`; how hard in `tests/tools/standofffight.mjs`, for weak 7 to 10 of 20, average 14 to 17, good nearly always.
2. **What it leaves** (step 2): the two guns, the radio's lines in ordinary runs, the film, the changelog, the review and the PR. The chapter
   is switched on (`CHAPTERS_OUT`) once chapter 2 is in.
