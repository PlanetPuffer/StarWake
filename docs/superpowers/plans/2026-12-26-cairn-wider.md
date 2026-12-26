# Cairn's top wider: more room for the ground battle

The owner, 26 December, after a film round Cairn: "A little small on the ground battle area." Full tier, branch `cairn-wider`.

1. **The land** (`gen/baseplan.js`): the brink goes out on the three sides an enemy lands on, 508 to about 650 from the tower. On the strip's
   side it stays, and with it the strip, the take-off, the landing and the view down the drop. The lower table and the hills near by go out with it.
   What stands inside the wall, the wall, the marked spots and the strip do not move. Tests first (`baseplan.test.js`): the share of the
   top outside the wall, how far each landing ground lies from the wall, each way open for a vehicle's width, no hill in the lower table.
2. **The landing grounds** go out to about 540, their ways laid again from there; no tree stands on a way.
3. **The fight**: the vehicles' speed first, then the dropships' timing. The same seeds beside `vehicles` with `tests/tools/basefight.mjs`.
4. **The drawing**: the ground's picture, the shadow's frame and the plants reach the new brink with no more drawn; `gpuframe` before and after.
5. **The build map** shows all of it. View city, the take-off and the way in looked at.
6. Changelog, the spec's numbers and Built note, `docs/verify/cairn-wider.md`, a fresh review, the PR.
